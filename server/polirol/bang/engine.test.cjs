'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),engine=require('./engine.cjs');
function run(assert,test,get){
 const fixture=(api,count=4)=>api.create(Array.from({length:count},(_,i)=>'J'+i));
 function pickCard(s,k){
  for(const a of [s.deck,s.trash,...s.p.flatMap(p=>[p.hand,p.table]),...(s.q?.offer?[s.q.offer]:[]),...(s.q?.choices?[s.q.choices]:[])]){
   const i=a.findIndex(c=>c.k===k);if(i>=0)return a.splice(i,1)[0];
  }
  throw Error('Una carta que falta: '+k);
 }
 function inventory(s){
  const cards=[...s.deck,...s.trash,...s.p.flatMap(p=>[...p.hand,...p.table]),...(s.q?.offer??[]),...(s.q?.choices??[])];
  assert.equal(cards.length,80);assert.equal(new Set(cards.map(c=>c.id)).size,80);
 }
 function normalize(s,turn=0){
  if(s.q?.choices)s.deck.push(...s.q.choices);s.q=null;s.turn=turn;s.phase='play';s.p.forEach(p=>{p.char='rose';p.shot=false});return s;
 }
 test('4–7 participants, sheriff starts, one role visible and no hands/deck/indices leaked',()=>{
  const api=get();
  for(let n=4;n<=7;n++){
   const s=fixture(api,n);inventory(s);assert.equal(s.p[s.turn].role,'sheriff');
   assert.equal(s.p.filter(p=>p.role==='outlaw').length,n>=6?3:2);
   assert.equal(s.p.filter(p=>p.role==='deputy').length,n===7?2:n>=5?1:0);
   for(let seat=0;seat<n;seat++){
    const v=api.view(s,seat);assert.equal(typeof v.deck,'number');assert.ok(v.goal);assert.equal(v.hand.length,s.p[seat].hand.length);
    assert.ok(v.p.every((p,i)=>!('hand' in p)&&((i===seat||p.seat===s.turn)?p.role!==null:p.role===null)));
    assert.ok(!('continuation' in (v.waiting??{})));
   }
   assert.deepEqual(api.view(s,null).hand,[]);
   assert.equal(api.view(s,null).p.filter(p=>p.role!==null).length,1);
  }
  assert.throws(()=>fixture(api,3),/quatre/);assert.throws(()=>fixture(api,8),/quatre/);
 });
 test('invalid moves are atomic; Slab needs two defenses, including a Barrel test; attack does not leak hand',()=>{
  const api=get(),s=normalize(fixture(api));
  s.p[0].char='slab';s.p[1].char='jour';
  const bang=pickCard(s,'bang'),miss=pickCard(s,'miss'),red=pickCard(s,'beer');
  s.p[0].hand.push(bang);s.p[1].hand.push(miss);s.deck.push(red);
  assert.throws(()=>api.act(s,1,{type:'play',id:miss.id}),/torn/);
  const old=JSON.stringify(s);
  assert.throws(()=>api.act(s,0,{type:'play',id:bang.id,target:2}),/vàlid/);assert.equal(JSON.stringify(s),old);
  const q=api.act(s,0,{type:'play',id:bang.id,target:1});assert.equal(q.q.needed,2);assert.equal(api.view(q,0).p[1].role,s.p[1].role==='sheriff'?'Xèrif':null);
  const a=api.act(q,1,{type:'barrel'});assert.equal(a.q.needed,1);
  const b=api.act(a,1,{type:'defend',id:miss.id});assert.equal(b.q,null);assert.equal(b.p[1].hp,s.p[1].hp);inventory(b);
 });
 test('a duel that eliminates the current player advances to a live turn',()=>{
  const api=get(),s=normalize(fixture(api));
  [s.p[0].role,s.p[1].role,s.p[2].role,s.p[3].role]=['outlaw','sheriff','outlaw','renegade'];
  s.p[0].hp=1;
  s.q={kind:'duel',to:0,from:1};
  s.trash.push(...s.p[0].hand);s.p[0].hand=[];
  const a=api.act(s,0,{type:'pass'});
  assert.equal(a.p[0].dead,true);assert.equal(a.turn,1);assert.equal(a.winner,null);inventory(a);
 });
 test('Kit preview is private; the chosen card goes back to top',()=>{
  const api=get(),s=normalize(fixture(api));
  const take=s.deck.splice(-3);s.q={kind:'kit',to:0,choices:take};
  assert.equal(api.view(s,1).waiting.choices,undefined);
  assert.deepEqual(api.view(s,0).waiting.choices.map(c=>c.id),take.map(c=>c.id));
  const old=s.p[0].hand.length;
  const a=api.act(s,0,{type:'kit',id:take[1].id});
  assert.equal(a.deck.at(-1).id,take[1].id);assert.equal(a.p[0].hand.length,old+2);inventory(a);
 });
 test('Gatling processes every rival and advances correctly after a rescue',()=>{
  const api=get(),s=normalize(fixture(api));
  const g=pickCard(s,'gatling'),b=pickCard(s,'beer');s.p[0].hand.push(g);s.p[1].hp=1;s.p[1].hand.push(b);
  let a=api.act(s,0,{type:'play',id:g.id});assert.equal(a.q.to,1);
  a=api.act(a,1,{type:'pass'});assert.equal(a.q.kind,'dying');
  a=api.act(a,1,{type:'rescue',id:b.id});assert.equal(a.p[1].hp,1);assert.equal(a.q.to,2);
  a=api.act(a,2,{type:'pass'});assert.equal(a.q.to,3);
  a=api.act(a,3,{type:'pass'});assert.equal(a.q,null);inventory(a);
 });
 function lethalFixture(api){
  const s=normalize(fixture(api));
  [s.p[0].role,s.p[1].role,s.p[2].role,s.p[3].role]=['outlaw','sheriff','outlaw','renegade'];
  return s;
 }
 function emptyHand(s,seat){s.deck.push(...s.p[seat].hand);s.p[seat].hand=[]}
 const fire=(api,s,from,to)=>{
  const c=pickCard(s,'bang');s.p[from].hand.push(c);
  return api.act(s,from,{type:'play',id:c.id,target:to});
 };
 test('FAQ Q17: Bart Cassidy cannot rescue himself with beer drawn from the lethal hit',()=>{
  const api=get(),s=lethalFixture(api);
  s.p[3].char='bart';s.p[3].hp=1;emptyHand(s,3);
  const beer=pickCard(s,'beer');s.deck.push(beer);
  const before=fire(api,s,0,3);
  const after=api.act(before,3,{type:'pass'});
  assert.equal(after.p[3].dead,true);
  assert.equal(after.q,null);
  assert.equal(after.deck.at(-1).id,beer.id);
  inventory(after);
 });
 test('FAQ Q17: El Gringo cannot use beer stolen as a result of a lethal hit',()=>{
  const api=get(),s=lethalFixture(api);
  s.p[3].char='gringo';s.p[3].hp=1;emptyHand(s,3);emptyHand(s,0);
  const beer=pickCard(s,'beer');s.p[0].hand=[beer];
  const before=fire(api,s,0,3);
  const after=api.act(before,3,{type:'pass'});
  assert.equal(after.p[3].dead,true);
  assert.equal(after.q,null);
  assert.equal(after.p[0].hand[0].id,beer.id);
  inventory(after);
 });
 test('FAQ Q17: surviving with beer already held still triggers Bart and El Gringo loss abilities',()=>{
  const api=get();
  for(const char of ['bart','gringo']){
   const s=lethalFixture(api);s.p[3].char=char;s.p[3].hp=1;emptyHand(s,3);emptyHand(s,0);
   const beer=pickCard(s,'beer'),reward=pickCard(s,'miss');
   s.p[3].hand.push(beer);
   if(char==='bart')s.deck.push(reward);else s.p[0].hand.push(reward);
   const before=api.act(fire(api,s,0,3),3,{type:'pass'});
   assert.equal(before.q.kind,'dying');assert.deepEqual(before.p[3].hand.map(c=>c.id),[beer.id]);
   const after=api.act(before,3,{type:'rescue',id:beer.id});
   assert.equal(after.p[3].hp,1);assert.equal(after.p[3].dead,false);
   assert.deepEqual(after.p[3].hand.map(c=>c.id),[reward.id]);
   inventory(after);
  }
 });
 test('FAQ Q23: defeating an outlaw who initiated the Duel does not pay a reward',()=>{
  const api=get(),s=lethalFixture(api);
  s.p[0].hp=1;emptyHand(s,0);
  const duel=pickCard(s,'duel'),bang=pickCard(s,'bang');
  s.p[0].hand.push(duel);s.p[1].hand.push(bang);
  let next=api.act(s,0,{type:'play',id:duel.id,target:1});
  next=api.act(next,1,{type:'defend',id:bang.id});
  const handSize=next.p[1].hand.length;
  next=api.act(next,0,{type:'pass'});
  assert.equal(next.p[0].dead,true);
  assert.equal(next.turn,1);
  assert.equal(next.p[1].hand.length,handSize+2);
  assert.ok(!next.log.some(line=>line.includes('roba tres cartes per haver eliminat')));
  inventory(next);
 });
 test('FAQ Q21: El Gringo cannot steal when he initiated the Duel and loses',()=>{
  const api=get(),s=lethalFixture(api);
  s.p[0].char='gringo';s.p[0].hp=2;emptyHand(s,0);
  const duel=pickCard(s,'duel'),bang=pickCard(s,'bang');
  s.p[0].hand.push(duel);s.p[1].hand.push(bang);
  let next=api.act(s,0,{type:'play',id:duel.id,target:1});
  assert.ok(!('origin' in api.view(next,2).waiting));
  next=api.act(next,1,{type:'defend',id:bang.id});
  const handSize=next.p[1].hand.length;
  next=api.act(next,0,{type:'pass'});
  assert.equal(next.p[0].hp,1);assert.equal(next.p[0].hand.length,0);
  assert.equal(next.p[1].hand.length,handSize);
  inventory(next);
 });
 test('Duel starter still gains elimination reward when the target loses',()=>{
  const api=get(),s=lethalFixture(api);
  s.p[2].hp=1;emptyHand(s,2);
  const duel=pickCard(s,'duel');s.p[0].hand.push(duel);
  const uh=api.act(s,0,{type:'play',id:duel.id,target:2}),before=uh.p[0].hand.length;
  const after=api.act(uh,2,{type:'pass'});
  assert.equal(after.p[2].dead,true);
  assert.equal(after.p[0].hand.length,before+3);
  inventory(after);
 });
 test('simulate complete matches with authoritative projection / card conservation after every move',()=>{
  let completed=0,stepsTotal=0;
  for(let n=4;n<=7;n++)for(let seed=1;seed<=9;seed++){
   let x=seed+123456*n;const api=get(()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296));
   let s=fixture(api,n),steps=0;
   while(!s.winner&&steps++<1100){
    const who=s.q?.to??s.turn,v=api.view(s,who),q=v.waiting;let a;
    if(q){
     if(q.kind==='kit')a={type:'kit',id:q.choices[0].id};
     else if(q.kind==='jesse'||q.kind==='pedro')a={type:'draw'};
     else if(q.kind==='store')a={type:'choose',id:q.offer[0].id};
     else{
      const respond=v.hand.find(c=>c.canRespond);
      if(q.barrels)a={type:'barrel'};
      else if(respond)a={type:q.kind==='dying'?'rescue':'defend',id:respond.id};
      else a={type:'pass'};
     }
    }else{
     assert.ok(v.inTurn,'no unresolved dead turn');
     const priority=['bang','duel','gatling','indians','beer','coach','wells','saloon','dynamite','volcanic','schofield','jail','store','barrel','mustang','scope'];
     const c=[...v.hand].filter(c=>c.canPlay&&priority.includes(c.mode)).sort((a,b)=>priority.indexOf(a.mode)-priority.indexOf(b.mode))[0];
     if(c)a={type:'play',id:c.id,target:c.targets[0]};
     else if(v.canEnd)a={type:'end'};
     else a={type:'discard',id:v.hand[0].id};
    }
    s=api.act(s,who,a);inventory(s);
   }
   completed+=Number(Boolean(s.winner));stepsTotal+=steps;
  }
  assert.ok(completed>=35,'completed '+completed+' of 36; '+stepsTotal+' actions');
 });
}
run(assert,test,(random=Math.random)=>engine.createEngine(random));

test('character reservations precede random draws; former three-life characters start at four plus sheriff bonus',()=>{
 const names=['A','B','C','D','E','F','G'], selected=[null,null,'gringo','paul',null,'rose',null];
 const sheriffs=new Set();
 for(let seed=0;seed<70;seed++){
  let x=seed*1376312589|0;
  const api=engine.createEngine(()=>((x=Math.imul(x,1664525)+1013904223|0)>>>0)/4294967296);
  const state=api.create(names,{characters:selected});
  assert.equal(new Set(state.p.map(p=>p.char)).size,names.length);
  for(const [i,p] of state.p.entries()){
   if(selected[i])assert.equal(p.char,selected[i]);
   assert.equal(p.max,4+Number(p.role==='sheriff'));assert.equal(p.hp,p.max);
   if(p.role==='sheriff')sheriffs.add(i);
  }
  assert.match(api.view(state,2).p[2].ability,/Roba una carta/);
  assert.match(api.view(state,2).p[3].ability,/posició més lluny/);
 }
 assert.equal(sheriffs.size,7);
 assert.throws(()=>engine.create(names,{characters:[null]}),/tria de personatge/);
 assert.throws(()=>engine.create(names,{characters:[null,'paul','paul',null,null,null,null]}),/reservat/);
 assert.throws(()=>engine.create(names,{characters:['constructor',null,null,null,null,null,null]}),/vàlid/);
});
