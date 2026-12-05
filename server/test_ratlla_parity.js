const assert=require("node:assert/strict"),fs=require("node:fs"),rules=require("./ratlla_rules");
const games=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
let count=0,rejected=0,legalSets=0;
const sort=m=>m.map(x=>JSON.stringify(x)).sort();
for(const [idx,game] of games.entries()){
 const g=rules.initial(game.kind);
 for(const [ply,step] of game.steps.entries()){
  const label=game.kind+" game "+idx+" ply "+ply;
  for(const bad of step.invalid){
   const before=JSON.stringify(g);
   assert.equal(rules.move(g,bad),false,label+" accepted illegal "+JSON.stringify(bad));
   assert.equal(JSON.stringify(g),before,label+" mutated on rejected move");rejected++;
  }
  if(step.legal){
   const actual=game.kind==="chess"?rules.chessLegal(g):rules.shLegal(g);
   assert.deepEqual(sort(actual),sort(step.legal),label+" legal move set differs");legalSets++;
  }
  assert(rules.move(g,step.move),label+" rejected legal "+JSON.stringify(step.move));
  assert.deepEqual(g.b,step.state.board,label+" board differs");
  assert.equal(g.winner,step.state.winner,label+" winner differs");
  assert.equal(g.draw,step.state.draw,label+" draw differs");
  if(!step.state.terminal)assert.equal(g.side,step.state.side,label+" turn differs");
  count++;
 }
}
console.log("Parity passed: "+games.length+" games, "+count+" legal moves, "+rejected+" rejected moves, "+legalSets+" exact legal move sets.");
