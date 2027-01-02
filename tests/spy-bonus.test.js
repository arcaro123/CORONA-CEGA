const test=require("node:test");
const assert=require("node:assert/strict");
const engine=require("../engine.js");
function position(E,t=2){
 const g=E.fresh();
 const add=(i,s,t)=>{g.board[i]=E.piece(s,t,`${s}-${i}`)};
 add(56,0,3);add(59,1,t);add(58,0,5); // set the Assassin aside so the inspection line stays clear
 g.board[67]=g.board[58];g.board[58]=null;
 add(33,0,1);add(100,0,1);add(10,1,1);
 g.pool[0][2]=1;
 return g;
}
const inspect={kind:"inspect",i:56,j:59};
test("un Cavaller nou deixa moure l’Espia o qualsevol fitxa pròpia",()=>{
 const E=engine(),g=position(E);
 const initial=structuredClone(g);
 assert.ok(E.play(g,inspect));
 assert.equal(g.reveal.bonusMove,true);assert.equal(g.turn,0);assert.equal(g.quiet,0);
 assert.equal(g.round-g.spyBonuses,0);
 assert.ok(E.actions(g).some(a=>a.i===56)&&E.actions(g).some(a=>a.i===67));
 assert.ok(E.actions(g).every(a=>a.kind==="move"));
 for(const action of [inspect,{kind:"crown",i:33},{kind:"convert",i:100,t:2}]){
  const before=structuredClone(g);assert.equal(E.play(g,action),false);assert.deepEqual(g,before);
 }
 assert.equal(E.view(g,0).bonusMove,true);
 const saved=JSON.parse(JSON.stringify(g));
 const move={kind:"move",i:67,j:68};
 assert.ok(E.play(saved,move));assert.equal(saved.turn,1);assert.equal(saved.bonusMove,false);
 assert.equal(saved.quiet,1);assert.equal(saved.round-saved.spyBonuses,1);
 for(const a of [inspect,move])assert.ok(E.play(initial,a));
 assert.deepEqual(initial,saved);
});
test("no regala torns si la identitat ja és coneguda, si no és Cavaller o amb regles antigues",()=>{
 for(const [rules,t,known] of [[5,2,true],[5,4,false],[4,2,false],[3,2,false]]){
  const E=engine(rules),g=position(E,t);
  if(known)g.board[59].possible=[2];
  assert.ok(E.play(g,inspect));assert.equal(g.turn,1);assert.equal(g.quiet,1);
  assert.notEqual(g.reveal.bonusMove,true);
 }
});
test("tornar a inspeccionar el mateix Cavaller no repeteix el premi",()=>{
 const E=engine(),g=position(E);assert.ok(E.play(g,inspect));
 assert.ok(E.play(g,{kind:"move",i:100,j:101}));
 assert.ok(E.play(g,{kind:"move",i:10,j:11}));
 assert.ok(E.play(g,inspect));assert.equal(g.turn,1);assert.equal(g.spyBonuses,1);
});
test("la captura addicional evita l’empat i es compta com un sol torn",()=>{
 const E=engine(),g=position(E);g.quiet=59;
 g.board[50]=E.piece(0,5,"capturer");
 assert.ok(E.play(g,inspect));assert.equal(g.quiet,59);assert.equal(g.winner,null);
 assert.ok(E.play(g,{kind:"move",i:50,j:59}));assert.equal(g.quiet,0);assert.equal(g.dead[1][2],1);assert.equal(g.winner,null);
});
test("els bots trien un moviment legal durant el bonus a les quatre dificultats",()=>{
 const E=engine(),g=position(E);assert.ok(E.play(g,inspect));
 for(const difficulty of ["easy","normal","hard","master"]){
  const a=E.choose(E.view(g,0),0,difficulty,"defensive");
  assert.equal(a.kind,"move");
  const trial=structuredClone(g);
  assert.ok(E.play(trial,a));assert.equal(trial.turn,1);assert.equal(trial.bonusMove,false);
 }
});
