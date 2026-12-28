'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {makeGroups,CATALOG}=require('./groups.cjs');
const {makeRooms}=require('./rooms.cjs');
const engines=['bang','carcassonne','risk'].map(id=>require('./'+id+'/engine.cjs'));

function fixture(n,options={}){
 let time=100;
 const rooms=makeRooms(engines,{now:()=>time,...options}),groups=makeGroups(rooms,{now:()=>time});
 const a=groups.dispatch({op:'create',name:'Ada'},'test');
 const players=[a,...Array.from({length:n-1},(_,i)=>groups.dispatch({op:'join',code:a.code,name:'Prova '+(i+2)},'test'))];
 const send=(i,op,extra={})=>groups.dispatch({op,code:a.code,ticket:players[i].ticket,...extra},'test');
 return {rooms,groups,send,a,players,set time(v){time=v}};
}
test('group stays open across an authoritative idle termination and allows a different game',()=>{
 const f=fixture(3);
 assert.throws(()=>f.send(1,'launch',{game:'carcassonne'}),/porta la sala/);
 assert.throws(()=>f.send(0,'launch',{game:'kronos'}),/entre 2 i 2/);
 assert.throws(()=>f.send(0,'launch',{game:'bang'}),/entre 4 i 7/);
 const launch=f.send(0,'launch',{game:'carcassonne',seats:[0,1]});
 const match=launch.match;assert.ok(match.roomTicket);assert.equal(f.send(2,'state').match.roomTicket,null);
 assert.notEqual(f.send(1,'state').match.roomTicket.ticket,match.roomTicket.ticket);
 const r=(i,op,extra={})=>f.rooms.dispatch({op,...f.send(i,'state').match.roomTicket,...extra},'fixture');
 const first=r(0,'state');assert.equal(first.started,false);
 assert.equal(r(1,'state').started,true);
 const ready=r(0,'state');assert.equal(ready.view.turn,0);
 assert.equal(f.send(1,'finish',{matchId:match.id}).match.status,'playing');
 const saved=f.send(1,'state').match.roomTicket;
 f.time=90100;assert.deepEqual(r(1,'state').idle,{seat:0,name:'Ada',seconds:30});
 f.time=120100;
 const stopped=f.rooms.dispatch({op:'state',...saved},'fixture');
 assert.equal(stopped.termination.seat,0);assert.equal(stopped.termination.type,'idle');
 const final=f.send(1,'state');assert.equal(final.code,f.a.code);assert.equal(final.match.status,'ended');
 assert.match(final.match.message,/Ada/);assert.equal(final.players.length,3);
 f.send(0,'state');f.send(2,'state');
 const next=f.send(0,'launch',{game:'risk'});
 assert.equal(next.code,f.a.code);assert.equal(next.match.game,'risk');assert.notEqual(next.match.id,match.id);
});

test('four legacy games use the selected launcher and publish code only to the same cohort',()=>{
 for(const g of CATALOG.filter(x=>!x.managed)){
  const f=fixture(g.min+1), chosen=Array.from({length:g.min},(_,i)=>i);
  const a=f.send(0,'launch',{game:g.id,seats:chosen}); const id=a.match.id;
  assert.equal(a.match.launcher,true);assert.equal(a.match.nativeCode,null);
  assert.throws(()=>f.send(1,'publish',{matchId:id,nativeCode:'ABCD1234'}),/compartir/);
  f.send(0,'publish',{matchId:id,nativeCode:'ABCD1234'});
  assert.equal(f.send(1,'state').match.nativeCode,'ABCD1234');
  assert.equal(f.send(g.min,'state').match.nativeCode,null);
  assert.throws(()=>f.send(g.min,'finish',{matchId:id}),/plaça/);
  assert.equal(f.send(1,'finish',{matchId:id}).match.status,'ended');
  assert.equal(f.send(0,'state').players.length,g.min+1);
 }
});
test('group memberships survive game launch and only host can cancel',()=>{
 const f=fixture(4);const a=f.send(0,'launch',{game:'bang'});const copy=f.send(0,'state').match.roomTicket;
 assert.throws(()=>f.send(2,'cancel',{matchId:a.match.id}),/porta la sala/);
 assert.equal(f.send(0,'cancel',{matchId:a.match.id}).match.status,'ended');
 assert.equal(f.rooms.dispatch({op:'state',...copy},'fixture').termination.type,'closed');
 assert.equal(f.send(0,'state').players.length,4);
});

test('grouped BANG reserves picks before auto-ready; old state-only clients still launch',()=>{
 const f=fixture(4,{randomCharacterIndex:()=>0});
 f.send(0,'launch',{game:'bang'});
 const r=(i,op,extra={})=>f.rooms.dispatch({op,...f.send(i,'state').match.roomTicket,...extra},'fixture');
 const first=r(0,'character-options');assert.equal(first.players[0].ready,false);
 assert.deepEqual(first.characterOptions,['bart','jack','janet']);
 const a=r(0,'character',{character:first.characterOptions[0]});assert.equal(a.grouped,true);assert.equal(a.started,false);
 assert.equal(a.players[0].ready,false);assert.equal(a.players[0].character,'bart');
 assert.throws(()=>r(1,'character',{character:'bart'}),{status:409,code:'character-taken'});
 const b=r(1,'character-options');assert.equal(b.players[1].ready,false);
 assert.deepEqual(b.characterOptions,['jack','janet','gringo']);
 r(1,'character',{character:b.characterOptions[0]});
 assert.equal(r(2,'state').started,false);
 assert.equal(r(3,'state').started,false);
 assert.equal(r(0,'state').started,false);
 const last=r(1,'state');assert.equal(last.started,true);
 assert.deepEqual(last.players.map(p=>p.character),['bart','jack',null,null]);
 assert.deepEqual(last.view.p.slice(0,2).map(p=>p.character),['Bart Cassidy','Black Jack']);
 assert.equal(last.view.p.filter(p=>p.role!==null).length,last.view.p[1].role==='Xèrif'?1:2);
 assert.throws(()=>r(1,'character',{character:null}),{status:409,code:'started'});
});
