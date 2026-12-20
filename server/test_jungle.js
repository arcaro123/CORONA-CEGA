const assert=require('node:assert/strict');
const J=require('./jungle_engine.js'),make=require('./jungle.js');
let serial=0;const service=make(J,()=> (++serial).toString(16).padStart(8,'0')+'a'.repeat(24));
const client=()=>({messages:[],send(m){this.messages.push(JSON.parse(JSON.stringify(m)))}});
const a=client(),b=client(),c=client(),send=(p,kind,fields={})=>service.receive(p,{kind:'jungle_'+kind,...fields}),last=(p,kind)=>p.messages.filter(m=>m.kind==='jungle_'+kind).at(-1);
const action=(p,m)=>send(p,'action',{version:last(p,'state').version,match:last(p,'state').match,...m});
const visible=new Set(['start','explore','good','draw','danger','threat','slide','win','loss']);
const ack=p=>{const v=last(p,'state');for(const e of [...v.state.log].reverse().filter(e=>visible.has(e.type)&&e.seq>v.ack))send(p,'ack',{seq:e.seq,match:v.match})};
send(a,'create',{count:2,difficulty:0,name:'Alzina'});const code=last(a,'joined').code;
send(b,'join',{code,name:'Lianes'});send(a,'role',{role:0});send(b,'role',{role:0});assert.ok(last(b,'error'));send(b,'role',{role:2});
send(a,'ready',{ready:true});send(b,'ready',{ready:true});send(b,'start');assert.equal(last(b,'state').state,null);send(a,'start');
let s=last(a,'state');assert.equal(s.state.tiles.length,24);assert.equal(s.waiting.length,2);assert.ok(!('deck' in s.state)&&!('rng' in s.state)&&s.state.gearDeck.every(x=>x===null));
action(a,{action:'end'});assert.equal(last(a,'error').code,'paused');ack(a);assert.equal(last(a,'state').waiting.length,1);ack(b);assert.equal(last(a,'state').waiting.length,0);
action(b,{action:'end'});assert.equal(last(b,'error').msg,'Acció no permesa.');s=last(a,'state');const target=J.targets(s.state,'move')[0];action(a,{action:'move',id:target});assert.equal(last(b,'state').state.players[0].tile,target);assert.equal(last(b,'state').state.actions,3);
send(a,'action',{version:s.version,match:s.match,action:'end'});assert.equal(last(a,'error').code,'stale');const token=last(b,'joined').token;service.disconnect(b);assert.ok(last(a,'state').paused);send(c,'resume',{code,token});assert.ok(!last(a,'state').paused);assert.equal(last(c,'state').seat,1);
send(a,'chat',{text:'Hola equip'});assert.equal(last(c,'state').chat.at(-1).text,'Hola equip');action(a,{action:'end'});ack(a);ack(c);assert.equal(last(a,'state').waiting.length,0);
for(const count of [3,4,5]){const players=Array.from({length:count},client);send(players[0],'create',{count,difficulty:1,name:'J0'});const k=last(players[0],'joined').code;players.forEach((p,i)=>{if(i)send(p,'join',{code:k,name:'J'+i});send(p,'role',{role:i});send(p,'ready',{ready:true})});send(players[0],'start');assert.equal(last(players[0],'state').state.players.length,count);players.forEach(ack);assert.equal(last(players[0],'state').waiting.length,0)}
// Inicial/Normal at 3–5 seats start gently; every other threat curve is unchanged.
const previous=(n,threat)=>Math.min(5,1+Math.floor(threat/2)+(n===2?0:1));
for(const n of [2,3,4,5])for(const difficulty of [0,1,2,3]){
 const state=J.create(Array.from({length:n},(_,i)=>i),difficulty,()=>0.5);
 assert.equal(state.threat,difficulty);
 for(let threat=difficulty;threat<=8;threat++){
  state.threat=threat;
  const expected=n>=3&&threat<2?1:previous(n,threat);
  assert.equal(J.threatCount(state),expected,`seats=${n}, difficulty=${difficulty}, threat=${threat}`);
 }
}
console.log('PASS: private rooms, 2–5 players, turn validation, ack barrier, reconnect, chat and shared state');
