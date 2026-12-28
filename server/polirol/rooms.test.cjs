'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {createServer}=require('node:http');
const {makeRooms,ENDPOINT}=require('./rooms.cjs');
const engines=['bang','carcassonne','risk'].map(id=>require('./'+id+'/engine.cjs'));

function setups(api,e){
 const who=Array.from({length:e.min},(_,i)=>'Jugador '+(i+1));
 const owner=api.dispatch({op:'create',game:e.id,name:who[0]},'test');
 const players=[owner,...who.slice(1).map(name=>api.dispatch({op:'join',game:e.id,name,code:owner.code},'test'))];
 const send=(i,m)=>api.dispatch({...m,code:owner.code,ticket:players[i].ticket},'test');
 for(const i of players.keys())send(i,{op:'ready',ready:true});
 return {owner,players,send};
}
for(const e of engines)test(e.id+': starts privately, resumes each seat and validates bounds',()=>{
 const api=makeRooms(engines);const {owner,players,send}=setups(api,e);
 assert.throws(()=>send(1,{op:'start'}),/Només/);
 const first=send(0,{op:'start'});assert.equal(first.revision,1);assert.equal(first.seat,0);assert.ok(!Array.isArray(first.view.deck));
 for(const i of players.keys()){
  assert.equal(send(i,{op:'state'}).seat,i);
  assert.equal(send(i,{op:'state',since:1}).view,undefined);
 }
 assert.throws(()=>send(0,{op:'act',revision:0,action:{type:'bad'}}),/canviat/);
 assert.throws(()=>send(0,{op:'act',revision:1,action:{type:'bad'}}));
 assert.equal(send(0,{op:'state'}).revision,1);
 assert.throws(()=>api.dispatch({op:'state',code:owner.code,ticket:'A'.repeat(32)},'other'),/plaça/);
 assert.throws(()=>api.dispatch({op:'join',code:owner.code,game:e.id,name:'Intrús'},'other'),/començat/);
});

test('Carcassonne: move revision, duplicate rejection and second player advances',()=>{
 const e=engines[1],api=makeRooms(engines),{send}=setups(api,e);const first=send(0,{op:'start'});
 const {x,y,rotations}=first.view.options[0],action={type:'place',x,y,r:rotations[0]};
 assert.throws(()=>send(1,{op:'act',revision:1,action}),/torn/);
 const placed=send(0,{op:'act',revision:1,action});
 assert.equal(placed.view.phase,'meeple');assert.equal(placed.revision,2);
 assert.throws(()=>send(0,{op:'act',revision:1,action}),/canviat/);
 send(0,{op:'act',revision:2,action:{type:'claim',feature:null}});
 const second=send(1,{op:'state',since:2});
 assert.equal(second.view.turn,1);assert.equal(second.revision,3);assert.equal(second.view.board.length,2);
});

test('lobby ownership transfers only before game, capacity/ready and expiry enforced',()=>{
 let time=0;const api=makeRooms(engines,{now:()=>time,maxRooms:2});const {owner,players,send}=setups(api,engines[1]);
 assert.throws(()=>api.dispatch({op:'join',game:'risk',code:owner.code,name:'ABC'},'test'),/altre joc/);
 assert.throws(()=>api.dispatch({op:'join',game:'carcassonne',code:owner.code,name:'jugador 1'},'test'),/ocupat/);
 send(1,{op:'away'});
 assert.throws(()=>send(0,{op:'start'}),/connectats/);
 send(0,{op:'leave'});
 assert.equal(send(1,{op:'state'}).seat,0);assert.equal(send(1,{op:'state'}).host,true);
 time=76*60*1000;
 assert.throws(()=>api.dispatch({op:'state',code:owner.code,ticket:players[1].ticket},'test'),/caducat/);
});

test('HTTP handler: CORS, availability, JSON, body bounds, and no caching',async()=>{
 const api=makeRooms(engines);
 const http=createServer((req,res)=>{if(!api.handle(req,res,new URL(req.url,'http://local').pathname))res.writeHead(404).end()});
 await new Promise(r=>http.listen(0,'127.0.0.1',r));
 try{
  const url='http://127.0.0.1:'+http.address().port+ENDPOINT,origin='https://arcaro123.github.io';
  const ok=await fetch(url,{headers:{origin}});
  assert.equal(ok.status,200);assert.equal(ok.headers.get('access-control-allow-origin'),origin);assert.equal(ok.headers.get('cache-control'),'no-store');
  assert.equal((await ok.json()).games.length,3);
  assert.equal((await fetch(url,{headers:{origin:'https://example.test'}})).status,403);
  const post=body=>fetch(url,{method:'POST',headers:{origin,'content-type':'application/json'},body});
  assert.equal((await post('{oops')).status,400);
  assert.equal((await post(JSON.stringify({s:'a'.repeat(5000)}))).status,413);
  const creation=await post(JSON.stringify({op:'create',game:'bang',name:'Prova'}));assert.equal(creation.status,200);
  const created=await creation.json();assert.match(created.code,/^[A-F0-9]{10}$/);assert.match(created.ticket,/^[A-Za-z0-9_-]{32}$/);
  assert.equal((await fetch(url,{method:'OPTIONS',headers:{origin}})).status,204);
 } finally {await new Promise(r=>http.close(r))}
});

test('BANG metadata, authenticated lobby picks and random fallback; other games have no new field',()=>{
 const api=makeRooms(engines),{owner,players,send}=setups(api,engines[0]);
 assert.deepEqual(api.metadata().games.map(x=>x.characterSelection),[true,undefined,undefined]);
 assert.ok(players.every(room=>room.players.every(p=>p.character===null)));
 const reserve=(i,character)=>send(i,{op:'character',character});
 assert.throws(()=>api.dispatch({op:'character',code:owner.code,ticket:'A'.repeat(32),character:'paul'},'other'),{status:401,code:'ticket'});
 for(const key of [undefined,{},[],false,0,'constructor','Paul Regret','paul '])assert.throws(()=>reserve(0,key),{status:400,code:'character'});
 assert.equal(reserve(0,'paul').players[0].character,'paul');
 assert.equal(reserve(0,'paul').revision,0);
 assert.throws(()=>reserve(1,'paul'),{status:409,code:'character-taken'});
 assert.equal(reserve(0,null).players[0].character,null);
 reserve(1,'paul');reserve(0,'gringo');
 const r=send(0,{op:'state'});assert.deepEqual(r.players.map(p=>p.character),['gringo','paul',null,null]);
 assert.equal(r.view,undefined);
 const live=send(0,{op:'start'});
 assert.equal(live.view.p[0].character,'El Gringo');assert.equal(live.view.p[1].character,'Paul Regret');
 assert.equal(new Set(live.view.p.map(p=>p.character)).size,4);
 assert.throws(()=>reserve(0,null),{status:409,code:'started'});
 const other=setups(api,engines[1]);
 assert.ok(other.send(0,{op:'state'}).players.every(p=>!Object.hasOwn(p,'character')));
 assert.throws(()=>other.send(0,{op:'character',character:null}),{status:400,code:'game'});
});
