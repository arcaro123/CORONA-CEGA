'use strict';
const assert=require('node:assert/strict');
const entries=[['island',require('./island_engine.js'),require('./island.js')],['jungle',require('./jungle_engine.js'),require('./jungle.js')]];
const visible=new Set(['start','explore','good','draw','danger','threat','slide','win','loss']);
for(const [id,engine,service] of entries){
 function fixture(grouped){
  let time=0,serial=0;
  const api=service(engine,()=> (++serial).toString(16).padStart(8,'0')+'a'.repeat(24),()=>time);
  const clients=Array.from({length:3},()=>({messages:[],send:m=>{}}));
  clients.forEach(c=>c.send=m=>c.messages.push(structuredClone(m)));
  const last=(i,type='state')=>clients[i].messages.findLast(m=>m.kind===id+'_'+type);
  const send=(i,kind,fields={})=>api.receive(clients[i],{kind:id+'_'+kind,...fields});
  send(0,'create',{count:3,difficulty:0,name:'A',...(grouped?{grouped:true}:{})});
  const code=last(0,'joined').code;
  for(let i=1;i<3;i++)send(i,'join',{code,name:String.fromCharCode(65+i)});
  for(let i=0;i<3;i++){send(i,'role',{role:i});send(i,'ready',{ready:true})}
  send(0,'start');
  assert.equal(last(0).state.status,'playing');
  if(id==='jungle')for(let i=0;i<3;i++){
   const snap=last(i);for(const e of [...snap.state.log].reverse().filter(e=>visible.has(e.type)&&e.seq>snap.ack))send(i,'ack',{seq:e.seq,match:snap.match})
  }
  return {last,send,tick:n=>{time=n;api.tick()},disconnect:i=>api.disconnect(clients[i])};
 }
 const a=fixture(true);
 assert.equal(a.last(0).idle.seat,0);
 a.tick(89999);
 assert.equal(a.last(0).idle.warning,false);
 a.tick(90000);
 assert.equal(a.last(0).idle.warning,true);
 assert.equal(a.last(0).idle.remaining,30000);
 assert.equal(a.last(1).idle.yours,false);
 const started=a.last(0), target=(id==='island'?engine.moveTargets(started.state):engine.targets(started.state,'move'))[0];
 assert.notEqual(target,undefined);
 a.send(1,'action',{action:'move',id:target,version:started.version,match:started.match});
 assert.ok(a.last(1,'error'));
 a.send(0,'action',{action:'move',id:target,version:started.version,match:started.match});
 assert.equal(a.last(0).idle.warning,false);
 assert.equal(a.last(0).idle.remaining,120000);
 a.tick(160000);
 a.send(0,'chat',{text:'Això no allarga el rellotge'});
 a.tick(179999);
 assert.equal(a.last(0).state.status,'playing');
 a.tick(180000);
 assert.equal(a.last(0).idle.warning,true);
 a.tick(210000);
 assert.equal(a.last(0).state.status,'lost');
 assert.match(a.last(0).state.reason,/inactivitat/);

 const b=fixture(true);b.tick(58000);b.disconnect(2);
 assert.equal(b.last(0).idle.seat,2);
 assert.equal(b.last(0).idle.connected,false);
 b.tick(148000);assert.equal(b.last(0).idle.warning,true);
 b.tick(178000);assert.equal(b.last(0).state.status,'lost');
 assert.match(b.last(0).state.reason,/no s’ha reconnectat/);

 const d=fixture(true);d.tick(58000);d.disconnect(0);
 assert.equal(d.last(1).idle.seat,0);
 assert.equal(d.last(1).idle.remaining,62000);
 d.tick(120000);assert.equal(d.last(1).state.status,'lost');
 const c=fixture(false);
 c.tick(500000);
 assert.equal(c.last(0).idle,null);
 assert.equal(c.last(0).state.status,'playing');
 console.log('PASS:',id,'grouped warning, only legal activity extends the clock, chat does not extend clock, disconnected wait, result, direct unchanged');
}
