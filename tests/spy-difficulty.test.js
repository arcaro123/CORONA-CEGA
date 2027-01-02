const test=require("node:test");
const assert=require("node:assert/strict");
const E=require("../engine.js")();
function position(){
 const g=E.fresh();
 const add=(i,s,t)=>{g.board[i]=E.piece(s,t,`${s}-${i}`)};
 add(56,0,3);add(59,1,2);add(50,0,5);add(100,0,1);add(10,1,1);
 g.board[10].possible=[1];g.board[59].possible=[2,4];
 // All rival Farmers have already fallen, but this piece has not been identified directly.
 g.dead[1]=[0,3,2,2,4,1];
 return g;
}
function hasInspection(rows){return rows.some(({a})=>a.kind==="inspect"&&a.i===56&&a.j===59)}
function seeded(fn){const random=Math.random;let seed=19181;try{
 Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 return fn();
}finally{Math.random=random}}
test("Fàcil no inspecciona ni quan pot obtenir el moviment addicional; el jugador sí que pot",()=>{
 const g=position();
 assert.ok(E.actions(g).some(a=>a.kind==="inspect"&&a.j===59));
 for(const profile of ["balanced","aggressive","defensive","rush","unpredictable"]){
  const rank=seeded(()=>E.rank(g,0,"easy",profile));
  assert.ok(rank.length);
  assert.ok(rank.every(r=>r.a.kind!=="inspect"));
  assert.notEqual(seeded(()=>E.choose(g,0,"easy",profile)).kind,"inspect");
 }
});
test("Normal accepta una deducció forta sense llegir la identitat oculta",()=>{
 const g=position();
 assert.equal(E.view(g,0).board[59].t,null);
 assert.ok(hasInspection(seeded(()=>E.rank(g,0,"normal"))));
 const hidden=structuredClone(g);hidden.board[59].t=4;
 const rank=b=>seeded(()=>E.rank(b,0,"normal")).map(r=>[r.a,r.n]);
 assert.deepEqual(rank(g),rank(hidden));
});
test("Normal no inspecciona fitxes identificades i deixa 22 accions de marge",()=>{
 const g=position();
 g.board[59].possible=[2];
 assert.equal(hasInspection(seeded(()=>E.rank(g,0,"normal"))),false);
 assert.equal(hasInspection(seeded(()=>E.rank(g,0,"hard"))),true);
 g.board[59].possible=[2,4];
 g.log=[...Array(21).fill("Granat: C7 → D7"),"Blau: inspecció a E7."];
 assert.equal(hasInspection(seeded(()=>E.rank(g,0,"normal"))),false);
 g.log.unshift("Granat: C7 → D7");
 assert.equal(hasInspection(seeded(()=>E.rank(g,0,"normal"))),true);
});
