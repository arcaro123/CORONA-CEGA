'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const e=require('./engine.cjs');
const names=['Ada','Bilal','Cesc'];
const fixture=(rng=()=>0)=>e.build(rng);
const setupToEnd=(engine,initial)=>{
 let s=initial;
 let turns=0;
 while(s.phase==='setup'&&turns++<200){const to=Object.keys(s.board).find(id=>s.board[id].owner===s.turn);s=engine.act(s,s.turn,{type:'setup',to})}
 assert.equal(s.phase,'reinforce');
 return s;
};

test('classic board has 42 territories in six connected continents',()=>{
 const ids=Object.keys(e.territories);
 assert.equal(ids.length,42);
 assert.deepEqual(e.continents.map(c=>ids.filter(t=>e.territories[t].continent===c.id).length),[9,4,7,6,12,4]);
 for(const id of ids)for(const peer of e.territories[id].neighbors){assert.ok(e.territories[peer].neighbors.includes(id));assert.notEqual(peer,id)}
 const checked=new Set(['ak']);
 for(const id of checked)for(const neighbor of e.territories[id].neighbors)checked.add(neighbor);
 assert.equal(checked.size,42);
 assert.ok(e.territories.ak.neighbors.includes('kk'));assert.ok(e.territories.br.neighbors.includes('naf'));
});
test('setup respects turns and reaches the legal army allotments for 3–6 players',()=>{
 for(let n=3;n<=6;n++){
  const engine=fixture(),players=Array.from({length:n},(_,i)=>'Jugador '+i);
  const initial=engine.create(players),wrong=(initial.turn+1)%n;
  assert.throws(()=>engine.act(initial,wrong,{type:'setup',to:'ak'}),/torn/);
  const s=setupToEnd(engine,initial);
  for(const p of engine.view(s,0).players)assert.equal(p.troops,[0,0,0,35,30,25,20][n]);
  assert.ok(initial.setup.every(x=>x>0));assert.equal(s.setup.reduce((x,y)=>x+y),0);
 }
});
test('dice ties go to the defender and choices are validated before any roll',()=>{
 assert.deepEqual(e.resolveDice([6,3,2],[6,2]),{attacker:1,defender:1});
 assert.deepEqual(e.resolveDice([4],[5,6]),{attacker:1,defender:0});
 const engine=fixture();let s=setupToEnd(engine,engine.create(names));s.phase='attack';s.turn=0;
 s.board.ak={owner:0,troops:4};s.board.al={owner:1,troops:3};
 assert.throws(()=>engine.act(s,0,{type:'attack',from:'ak',to:'br',dice:3}),/adjacent/);
 const waiting=engine.act(s,0,{type:'attack',from:'ak',to:'al',dice:3});
 assert.throws(()=>engine.act(waiting,0,{type:'defend',dice:2}),/defensa/);
 assert.throws(()=>engine.act(waiting,1,{type:'defend',dice:3}),/incorrecte/);
 const resolved=engine.act(waiting,1,{type:'defend',dice:2});
 assert.equal(resolved.board.ak.troops,2);assert.equal(resolved.board.al.troops,3);
 assert.deepEqual(waiting.board.ak,s.board.ak);
});
test('conquest transfers troops and cards, mandatory trading resumes attack',()=>{
 let active=false,i=0;
 const engine=fixture(n=>active?([5,5,5,0][i++]??0)%n:0);
 let s=setupToEnd(engine,engine.create(names));s.phase='attack';s.turn=0;s.reinforce=0;active=true;
 for(const t of Object.values(s.board))if(t.owner===1)t.owner=2;
 s.board.ak={owner:0,troops:5};s.board.al={owner:1,troops:1};
 s.hands=[[0,1,2], [3,4,5],[]];
 s=engine.act(s,0,{type:'attack',from:'ak',to:'al',dice:3});
 s=engine.act(s,1,{type:'defend',dice:1});
 assert.equal(s.board.al.owner,0);assert.equal(s.board.al.troops,3);assert.equal(s.board.ak.troops,2);assert.equal(s.hands[0].length,6);
 assert.equal(engine.view(s,2).hand.length,0);
 assert.throws(()=>engine.act(s,0,{type:'occupy',count:2}),/no vàlid/);
 s=engine.act(s,0,{type:'occupy',count:1});
 assert.equal(s.phase,'trade');
 s=engine.act(s,0,{type:'trade',cards:[0,1,2],bonus:'ak'});
 assert.equal(s.board.ak.troops,3);assert.equal(s.reinforce,4);assert.equal(s.phase,'reinforce');
 s=engine.act(s,0,{type:'place',to:'al',count:4});
 s=engine.act(s,0,{type:'attackPhase'});assert.equal(s.phase,'attack');
});
test('exactly one conquest card; turns skip eliminated seats; fortification leaves one troop',()=>{
 const engine=fixture();let s=engine.create(names);
 s.phase='fortify';s.turn=0;s.captured=true;s.round=1;
 for(const t of Object.values(s.board))if(t.owner===1)t.owner=2;
 s.board.ak={owner:0,troops:5};s.board.al={owner:0,troops:3};
 assert.throws(()=>engine.act(s,0,{type:'fortify',from:'ak',to:'al',count:5}),/deixa/);
 const count=s.deck.length;
 const next=engine.act(s,0,{type:'fortify',from:'ak',to:'al',count:4});
 assert.equal(next.board.ak.troops,1);assert.equal(next.board.al.troops,7);assert.equal(next.turn,2);
 assert.equal(next.hands[0].length,1);assert.equal(next.deck.length,count-1);assert.equal(next.captured,false);
});
test('full world wins, and views do not expose hidden cards or draw order',()=>{
 let active=false,i=0;const engine=fixture(n=>active?([5,0][i++]??0)%n:0);
 let s=engine.create(names);active=true;s.phase='attack';s.turn=0;
 for(const t of Object.values(s.board)){t.owner=0;t.troops=1}
 s.board.ak={owner:0,troops:2};s.board.al.owner=1;s.hands[1]=[0,42];
 const publicView=engine.view(s,0);
 assert.equal(publicView.players[1].cards,2);assert.equal(publicView.hand.length,0);
 assert.ok(!('deck' in publicView)&&!('discard' in publicView)&&!('hands' in publicView));
 s=engine.act(s,0,{type:'attack',from:'ak',to:'al',dice:1});
 s=engine.act(s,1,{type:'defend',dice:1});assert.equal(s.winner,0);assert.equal(s.phase,'finished');
 assert.equal(engine.view(s,0).players[0].count,42);assert.throws(()=>engine.act(s,0,{type:'end'}),/acabat/);
});
test('continent bonus and card-set shapes',()=>{
 const s=e.create(names);Object.values(s.board).forEach(t=>{t.owner=0});
 assert.equal(e.reinforcements(s,0),14+5+2+5+3+7+2);
 assert.equal(e.isSet([0,1,2]),true);assert.equal(e.isSet([0,3,6]),true);
 assert.equal(e.isSet([0,42,1]),true);assert.equal(e.isSet([0,0,1]),false);assert.equal(e.isSet([0,3,1]),false);
});
test('full three-player match from legal setup to victory with no illegal occupancy',()=>{
 let active=false,defending=false;
 const engine=fixture(n=>active&&n===6?(defending?0:5):0);
 const start=engine.create(names);
 let s=setupToEnd(engine,start);
 const original=structuredClone(s);
 // Seat 0 makes the legal productive choices; other seats fortify without attacking.
 // Scripted 6 vs 1 outcomes exercise the edges through an entire game.
 const advance=(seat,a)=>{
  if(s.phase==='defend')defending=false;
  s=engine.act(s,seat,a);
  for(const t of Object.values(s.board))assert.ok(Number.isInteger(t.troops)&&t.troops>=1);
 };
 const check=(()=>{
  // Make dice generation deterministic without modifying the server's RNG path.
  let dieIndex=0;
  const alt=fixture(n=>{
   if(n!==6||!active)return 0;
   return dieIndex++===0?5:0;
  });
  return {alt,reset(){dieIndex=0}};
 })();
 active=true;
 for(let step=0;step<900&&s.winner===null;step++){
  const p=s.turn;
  const owned=Object.keys(s.board).filter(t=>s.board[t].owner===p);
  const borders=owned.filter(id=>e.territories[id].neighbors.some(n=>s.board[n].owner!==p));
  switch(s.phase){
   case 'reinforce':
   case 'trade': {
    if(s.hands[p].length>=5&&!s.tradeClosed){
     const hand=s.hands[p];let c;
     outer:for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++)for(let k=j+1;k<hand.length;k++){
      const group=[hand[i],hand[j],hand[k]];
      if(e.isSet(group)){c=group;break outer}
     }
     assert.ok(c);
     const bonus=engine.view(s,p).hand.find(x=>c.includes(x.id)&&s.board[x.territory]?.owner===p)?.territory??null;
     advance(p,{type:'trade',cards:c,bonus});
    }else if(s.reinforce)advance(p,{type:'place',to:borders[0]??owned[0],count:s.reinforce});
    else advance(p,{type:'attackPhase'});
    break;
   }
   case 'attack': {
    const from=borders.find(id=>s.board[id].troops>=2),to=from&&e.territories[from].neighbors.find(id=>s.board[id].owner!==p);
    if(p===0&&to)advance(p,{type:'attack',from,to,dice:1});
    else advance(p,{type:'fortifyPhase'});
    break;
   }
   case 'defend': {
    check.reset();s=check.alt.act(s,s.pending.defender,{type:'defend',dice:1});
    break;
   }
   case 'occupy':
    advance(p,{type:'occupy',count:s.board[s.pending.from].troops-1});break;
   case 'fortify':
    advance(p,{type:'end'});break;
   default: assert.fail(s.phase);
  }
 }
 assert.equal(s.winner,0);
 assert.equal(engine.view(s,0).players[0].count,42);
 assert.equal(original.winner,null);
});
