/* 100 real Master vs Hard matches, deterministic seeds, four balanced combinations. */
const fs=require("node:fs");
const E=require("../engine.js")();
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function run(id){
 const master=id%2,first=Math.floor(id/2)%2,previous=Math.random;
 Math.random=rng(0x9e3779b9+Math.imul(id+1,2654435761));
 try{
  let g=E.fresh();E.setup(g,0,E.formation(0,"hard"));E.setup(g,1,E.formation(1,"hard"));g.turn=first;
  const elapsed=[0,0],moves=[0,0],maxTurns=1000;
  while(g.winner===null&&g.round<maxTurns){
   const s=g.turn,started=Date.now(),a=E.choose(g,s,s===master?"master":"hard");
   elapsed[s]+=Date.now()-started;moves[s]++;
   if(!a||!E.play(g,a))throw Error("Illegal action in match "+id+" at "+g.round);
  }
  return {id,masterSide:master,first,winner:g.winner,reason:g.reason,turns:g.round,result:g.winner===null?"incomplete":g.winner===-1?"draw":g.winner===master?"master":"hard",masterMs:Math.round(elapsed[master]/Math.max(1,moves[master])),hardMs:Math.round(elapsed[1-master]/Math.max(1,moves[1-master]))};
 }finally{Math.random=previous}
}
function summarize(rows){let counts={master:0,hard:0,draw:0,incomplete:0};for(let row of rows)counts[row.result]++;return {games:rows.length,...counts,meanTurns:rows.reduce((n,r)=>n+r.turns,0)/rows.length,masterMeanDecisionMs:rows.reduce((n,r)=>n+r.masterMs,0)/rows.length,hardMeanDecisionMs:rows.reduce((n,r)=>n+r.hardMs,0)/rows.length}}
if(require.main===module){
 let start=Number(process.argv[2]??0),count=Number(process.argv[3]??100),out=process.argv[4]||"tests/master-vs-hard-results.json";
 if(!Number.isInteger(start)||!Number.isInteger(count)||start<0||count<1||start+count>100)throw Error("Range 0–99");
 const rows=[];for(let i=start;i<start+count;i++){let result=run(i);rows.push(result);console.log(JSON.stringify(result));fs.writeFileSync(out,JSON.stringify({summary:summarize(rows),matches:rows},null,2))}
}
module.exports={run,summarize};
