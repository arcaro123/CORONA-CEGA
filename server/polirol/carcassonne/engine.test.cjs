'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('./engine.cjs');
const fresh=()=>E.create(['Granat','Blau']);
function act(s,action){return E.act(s,s.turn,action)}
test('72 tiles, hidden draw order, and rotation hints by seat',()=>{
 const s=fresh(),v=E.view(s,0),b=E.view(s,1);
 assert.equal(v.remaining+v.board.length+1,72);
 assert.ok(v.options.length);assert.equal(b.options.length,0);
 assert.ok(!Object.hasOwn(v,'deck'));assert.ok(!Object.hasOwn(b,'deck'));
 assert.equal(s.stock[0],7);
});
test('validates turns, phases, tile coordinates and adjacent edge matching',()=>{
 const s=fresh(),p=E.view(s,0).options[0];
 assert.throws(()=>E.act(s,1,{type:'place',x:p.x,y:p.y,r:p.rotations[0]}),/torn/);
 assert.throws(()=>act(s,{type:'place',x:10,y:10,r:0}),/encaixar/);
 assert.throws(()=>act(s,{type:'place',x:p.x,y:p.y,r:null}),/encaixar/);
 assert.throws(()=>act(s,{type:'claim',feature:null}),/fase/);
 const n=act(s,{type:'place',x:p.x,y:p.y,r:p.rotations[0]});
 assert.equal(n.phase,'meeple');assert.equal(Object.keys(s.board).length,1);assert.equal(Object.keys(n.board).length,2);
 assert.throws(()=>act(n,{type:'claim',feature:-1}),/meeple/);
 const z=act(n,{type:'claim',feature:null});assert.equal(z.turn,1);assert.equal(z.round,2);
});
test('closing a city scores both connected tiles and returns meeple',()=>{
 const s=fresh();s.tile=14;s.board['0,0'].m={seat:1,i:0};s.stock[1]=6;
 const n=act(s,{type:'place',x:0,y:-1,r:2});
 assert.ok(!E.view(n,0).claims.includes(0),'cannot claim an occupied connected city');
 const z=act(n,{type:'claim',feature:null});
 assert.deepEqual(z.scores,[0,4]);assert.deepEqual(z.stock,[7,7]);
});
test('zero reserves prevent new claims',()=>{
 const s=fresh();s.tile=14;s.stock[0]=0;
 const n=act(s,{type:'place',x:0,y:-1,r:2});
 assert.deepEqual(E.view(n,0).claims,[]);
 assert.throws(()=>act(n,{type:'claim',feature:0}),/meeple/);
});
test('final scoring and tied winners remain stable',()=>{
 const s=fresh();s.deck.length=0;s.tile=14;s.board['0,0'].m={seat:1,i:0};s.stock[1]=6;s.scores[0]=4;
 const z=act(act(s,{type:'place',x:0,y:-1,r:2}),{type:'claim',feature:null});
 assert.deepEqual(z.winners,[0,1]);assert.equal(z.phase,'finished');
 assert.throws(()=>act(z,{type:'claim',feature:null}),/acabat/);
});
for (const n of [2,3,5]) test('full legal game for '+n+' players',()=>{
 let s=E.create(Array.from({length:n},(_,i)=>'Jugador '+(i+1))),guard=0;
 while(s.phase!=='finished'&&guard++<150){
  const v=E.view(s,s.turn);
  if(s.phase==='place'){const p=v.options[Math.floor(v.options.length/2)];assert.ok(p);s=act(s,{type:'place',x:p.x,y:p.y,r:p.rotations[0]})}
  else s=act(s,{type:'claim',feature:v.claims[0]??null});
  assert.equal(Object.keys(s.board).length+s.deck.length+s.discarded+(s.phase==='place'?1:0),72);
  for(const [seat,stock] of s.stock.entries())assert.equal(stock+Object.values(s.board).filter(t=>t.m?.seat===seat).length,7);
 }
 assert.equal(s.phase,'finished');assert.ok(s.winners.length>0);
});
test('farm topology respects cities, roads and caps and final farmers score completed cities',()=>{
 const s=fresh();
 const defs=E.view(s,0).tiles;
 assert.equal(defs[3].fs.filter(f=>f.k==='f').length,2,'straight road splits both sides; a city cap alone does not split a side');
 assert.equal(defs[4].fs.filter(f=>f.k==='f').length,2,'a single city joining opposite edges divides a field');
 assert.equal(defs[18].fs.filter(f=>f.k==='f').length,1,'separate city caps can be circled');
 const farm=defs[3].fs.findIndex(f=>f.k==='f'&&f.adjacent.includes(0));
 assert.ok(farm>=0);
 s.tile=14;s.deck.length=0;s.board['0,0'].m={seat:0,i:farm};s.stock[0]=6;
 const z=act(act(s,{type:'place',x:0,y:-1,r:2}),{type:'claim',feature:null});
 assert.deepEqual(z.scores,[3,0]);assert.equal(z.stock[0],7);
});
