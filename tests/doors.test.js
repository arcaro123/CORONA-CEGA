const test=require("node:test");
const assert=require("node:assert/strict");
const engine=require("../engine.js");

function board(E,t,i){
 const g=E.fresh();
 g.board[i]=E.piece(0,t,"moving");
 g.board[100]=E.piece(0,1,"blue-heir");
 g.board[10]=E.piece(1,1,"red-heir");
 if(t===0){g.crowned[0]=true;g.board[i].possible=[0,1]}
 return g;
}

test("les dues portes admeten exclusivament el Rei i donen la victòria",()=>{
 const E=engine(),legacy=engine(3);
 assert.equal(E.fresh().rules,4);
 for(const door of E.doors){
  for(let t=0;t<6;t++){
   // Exercise every geometrically valid approach, including a long Spy move.
   const approaches=Array.from({length:E.W*E.H},(_,i)=>i)
    .filter(i=>!E.walls.has(i)&&legacy.destinations([],i,t).includes(door));
   for(const i of approaches){
    const g=board(E,t,i),a={kind:"move",i,j:door};
    for(const occupied of [null,E.piece(1,0,"red-king")]){
     const state=structuredClone(g);state.board[door]=occupied;
     assert.equal(E.destinations(state.board,i,t).includes(door),t===0);
     assert.equal(E.actions(state).some(m=>m.kind==="move"&&m.i===i&&m.j===door),t===0);
     assert.equal(E.play(state,a),t===0);
     if(t===0){assert.equal(state.winner,0);assert.equal(state.board[door].id,"moving")}
     else {assert.equal(state.round,0);assert.equal(state.board[i].id,"moving")}
    }
   }
  }
 }
});

test("l'Espia pot inspeccionar sense entrar i els bots no proposen la porta",()=>{
 const E=engine(),g=board(E,3,56);
 g.board[54]=E.piece(1,0,"red-king");g.crowned[1]=true;
 assert.ok(E.actions(g).some(a=>a.kind==="inspect"&&a.i===56&&a.j===54));
 for(const difficulty of ["easy","normal","hard","master"]){
  const a=E.choose(g,0,difficulty,"defensive");
  assert.ok(a);
  assert.ok(a.kind!=="move"||!E.doors.includes(a.j));
 }
 assert.ok(E.play(g,{kind:"inspect",i:56,j:54}));
 assert.equal(g.board[56].id,"moving");
});

test("les repeticions amb versions 1, 2 i 3 accepten el moviment històric",()=>{
 for(const version of [1,2,3]){
  const E=engine(version),g=board(E,4,55);
  assert.ok(E.play(g,{kind:"move",i:55,j:54}));
  assert.equal(g.board[54].id,"moving");
  assert.equal(g.winner,null);
 }
});
