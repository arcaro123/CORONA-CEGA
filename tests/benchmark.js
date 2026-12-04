const E=require("../engine.js")();
function benchmark(from,to,level){
 let results=[];const saved=Math.random;try{for(let n=from;n<=to;n++){let seed=(178321+Math.imul(n,2654435761))>>>0;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};let g=E.fresh();E.setup(g,0,E.formation(0,level));E.setup(g,1,E.formation(1,level));const start=(n-1)%2;g.turn=start;let c={move:0,crown:0,convert:0,inspect:0,capture:0,failed:0},types=Array(6).fill(0),repeat=new Map(),firstCrown=null;
 while(g.winner===null&&g.round<500){let a=E.choose(g,g.turn,level);if(!a)throw Error("no action "+n);let p=g.board[a.i],q=g.board[a.j],before=g.dead.flat().reduce((z,x)=>z+x,0);types[p.t]++;if(!E.play(g,a))throw Error("illegal "+n);c[a.kind]++;if(a.kind==="move"&&q)c[g.dead.flat().reduce((z,x)=>z+x,0)>before?"capture":"failed"]++;if(a.kind==="crown"&&firstCrown===null)firstCrown=g.round;let key=g.turn+"|"+g.board.map(p=>p?p.s+":"+p.t:"_").join(",");repeat.set(key,(repeat.get(key)||0)+1)}
 results.push({n,level,start,winner:g.winner,reason:g.reason||"límit de seguretat",turns:g.round,...c,types,dead:g.dead,firstCrown,maxRepeat:Math.max(...repeat.values())});
 }}finally{Math.random=saved}return results
}
module.exports=benchmark;

if(require.main===module){const from=Number(process.argv[2]||1),to=Number(process.argv[3]||100),level=process.argv[4]||"normal";console.log(JSON.stringify(benchmark(from,to,level),null,2))}
