const test=require("node:test");
const assert=require("node:assert/strict");
const engine=require("../engine.js");
const [king,heir,knight,spy,farmer,assassin]=[0,1,2,3,4,5];

function duel(E,a,b,i=57,j=58){
 const g=E.fresh();
 g.board[i]=E.piece(0,a,"attacker");g.board[j]=E.piece(1,b,"defender");
 g.board[100]=E.piece(0,heir,"blue-heir");g.board[10]=E.piece(1,heir,"red-heir");
 if(a===king)g.crowned[0]=true;if(b===king)g.crowned[1]=true;
 return g;
}
test("exactament tres caselles de la matriu canvien; les repeticions velles no canvien",()=>{
 const prev=engine(2),next=engine();
 const diffs=prev.matrix.flatMap((row,a)=>row.flatMap((v,b)=>v!==next.matrix[a][b]?[[a,b,next.matrix[a][b]]]:[]));
 assert.deepEqual(diffs,[[king,king,1],[spy,farmer,0],[farmer,spy,1]]);
 for(const [rules,capture] of [[1,true],[2,true],[3,false]]){
  const E=engine(rules),g=duel(E,spy,farmer);
  assert.equal(g.rules,rules);
  assert.equal(E.play(g,{kind:"move",i:57,j:58}),true);
  assert.equal(g.board[58].id,capture?"attacker":"defender");
 }
});
test("les repeticions de la revisió 3 permeten obrir una porta ocupada per un Espia",()=>{
 const E=engine(3),g=duel(E,farmer,spy,55,54);
 g.board[56]=E.piece(0,king,"blue-king");g.crowned[0]=true;
 assert.equal(E.play(g,{kind:"move",i:55,j:54}),true);
 assert.equal(g.board[54].id,"attacker");assert.equal(g.dead[1][spy],1);
 assert.equal(g.winner,null);
 assert.equal(E.play(g,{kind:"move",i:10,j:11}),true);
 assert.equal(E.play(g,{kind:"move",i:54,j:55}),true);
 assert.equal(g.board[54],null);
});
test("l'Espia no captura el Camperol i conserva inspecció i mobilitat",()=>{
 const E=engine(),g=duel(E,spy,farmer);
 assert.ok(E.actions(g).some(a=>a.kind==="inspect"&&a.i===57&&a.j===58));
 assert.equal(E.play(g,{kind:"move",i:57,j:58}),true);
 assert.equal(g.board[57].id,"attacker");assert.equal(g.board[58].id,"defender");
 assert.equal(g.round,1);assert.equal(g.turn,1);assert.equal(g.dead[0][spy]+g.dead[1][farmer],0);
 assert.equal(E.play(g,{kind:"move",i:58,j:57}),true);
 assert.equal(g.dead[0][spy],1);
});
test("el Camperol encara captura l'Hereu i l'Assassí; el Cavaller continua igual",()=>{
 const E=engine();
 for(const target of [heir,assassin]){
  const g=duel(E,farmer,target);
  assert.equal(E.play(g,{kind:"move",i:57,j:58}),true);
  assert.equal(g.dead[1][target],1);
 }
 assert.equal(E.matrix[knight][spy],1);assert.equal(E.matrix[knight][farmer],1);
});
test("el Rei pot guanyar capturant el Rei rival",()=>{
 for(const s of [0,1]){
  const E=engine(),g=duel(E,king,king);
  if(s===1){g.turn=1;assert.equal(E.play(g,{kind:"move",i:58,j:57}),true);}
  else assert.equal(E.play(g,{kind:"move",i:57,j:58}),true);
  assert.equal(g.winner,s);assert.equal(g.dead[1-s][king],1);
  assert.match(g.reason,/Rei rival/);
 }
});
