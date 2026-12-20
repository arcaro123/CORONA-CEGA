'use strict';
const id='carcassonne',title='Carcassonne',min=2,max=5;
const D=[[0,-1],[1,0],[0,1],[-1,0]],names={c:'Ciutat',r:'Camí',f:'Camp',m:'Monestir'};
const key=(x,y)=>x+','+y, rot=(i,n)=>((i%n)+n)%n;
const fail=msg=>{throw new Error(msg)};
/* Edge order N E S W. Separate road/city groups are separate features. */
const library=[
 ['FFFF',4,[],[],true],['FFRF',2,[],[[2]],true],['CCCC',1,[[0,1,2,3]],[],false,[0]],
 ['CRFR',4,[[0]],[[1,3]]],['CFCF',3,[[0,2]],[]],['CFCF',1,[[0,2]],[],false,[0]],
 ['CCFF',4,[[0,1]],[]],['CCFF',2,[[0,1]],[],false,[0]],['CCRR',3,[[0,1]],[[2,3]]],['CCRR',2,[[0,1]],[[2,3]],false,[0]],
 ['CCCF',3,[[0,1,2]],[]],['CCCF',1,[[0,1,2]],[],false,[0]],['CCCR',1,[[0,1,2]],[[3]]],['CCCR',2,[[0,1,2]],[[3]],false,[0]],
 ['CFFF',5,[[0]],[]],['CFFR',3,[[0]],[[3]]],['CRFF',3,[[0]],[[1]]],
 ['CRRR',3,[[0]],[[1],[2],[3]]],['CFCF',2,[[0],[2]],[]],['CCFF',2,[[0],[1]],[]],
 ['RFRF',8,[],[[0,2]]],['RRFF',8,[],[[0,1]]],['RRRF',4,[],[[0],[1],[2]]],['RRRR',1,[],[[0],[1],[2],[3]]]
];
// 72 pieces total; one copy of CRFR is the starting piece.
const T=library.map(([edges,count,cities,roads,monastery=false,shields=[]],i)=>{
 const fs=[...cities.map((p,j)=>({k:'c',p,shield:shields.includes(j)})),...roads.map(p=>({k:'r',p}))];
 if(monastery)fs.push({k:'m',p:[]});
 const ports=Array.from({length:8},(_,p)=>p).filter(p=>edges[p>>1]!=='C'), left=new Set(ports);
 // A city confined to a contiguous rim leaves a passage around its inner wall;
 // a city spanning opposite rims or reached by a terminating road separates them.
 const around=[];
 if(!(roads.length===1&&roads[0].length===1&&!monastery)){
  for(const city of cities){
   const start=city.find(d=>!city.includes(rot(d-1,4)));
   if(start===undefined)continue;
   let end=start;
   while(city.includes(rot(end+1,4)))end=rot(end+1,4);
   if(rot(end-start,4)+1!==city.length)continue;
   const a=rot(2*start-1,8),b=rot(2*end+2,8);
   if(ports.includes(a)&&ports.includes(b))around.push([a,b]);
  }
 }
 while(left.size){
  const first=left.values().next().value, queue=[first],group=[];left.delete(first);
  for(let j=0;j<queue.length;j++){
   const p=queue[j],adj=[p%2?rot(p+1,8):rot(p-1,8)];
   if(edges[p>>1]==='F'||monastery)adj.push(p^1);
   for(const [a,b] of around){if(p===a)adj.push(b);else if(p===b)adj.push(a)}
   group.push(p);for(const q of adj)if(left.delete(q))queue.push(q);
  }
  const adjacent=cities.flatMap((city,j)=>city.some(edge=>group.includes(rot(edge*2-1,8))||group.includes(rot(edge*2+2,8)))?[j]:[]);
  fs.push({k:'f',p:group,adjacent});
 }
 return {id:i,edges,count,fs};
});
function options(s,t){
 const cand=new Set();
 for(const a of Object.values(s.board))for(const [dx,dy] of D)cand.add(key(a.x+dx,a.y+dy));
 const result=[];
 for(const raw of cand){
  if(s.board[raw])continue;
  const [x,y]=raw.split(',').map(Number), fits=[];
  for(let r=0;r<4;r++)if(canPlace(s,t,x,y,r))fits.push(r);
  if(fits.length)result.push({x,y,rotations:fits});
 }
 return result;
}
const edges=(p,d)=>T[p.t].edges[rot(d-p.r,4)];
function canPlace(s,t,x,y,r){
 if(!T[t]||![x,y,r].every(Number.isInteger)||r<0||r>3||Math.abs(x)>100||Math.abs(y)>100||s.board[key(x,y)])return false;
 let adjacent=false;
 for(let d=0;d<4;d++){
  const [dx,dy]=D[d],n=s.board[key(x+dx,y+dy)];
  if(n){adjacent=true;if(T[t].edges[rot(d-r,4)]!==edges(n,(d+2)%4))return false}
 }
 return adjacent;
}
function walk(s,tile,index){
 const k=T[tile.t].fs[index].k,queue=[[tile,index]], seen=new Set(),parts=[], followers=[],tiles=new Set();
 let open=0,shield=0;
 for(let j=0;j<queue.length;j++){
  const [p,i]=queue[j],u=key(p.x,p.y)+'/'+i;
  if(seen.has(u))continue;seen.add(u);parts.push([p,i]);tiles.add(key(p.x,p.y));const f=T[p.t].fs[i];if(f.shield)shield++;
  if(p.m?.i===i)followers.push(p);
  for(const port of f.p){
   const q=rot(port+p.r*(k==='f'?2:1),k==='f'?8:4), d=k==='f'?q>>1:q;
   const [dx,dy]=D[d],n=s.board[key(p.x+dx,p.y+dy)];
   if(!n){open++;continue}
   const incoming=k==='f'?rot(((d+2)%4)*2+1-(q%2)-2*n.r,8):rot(d+2-n.r,4);
   const other=T[n.t].fs.findIndex(g=>g.k===k&&g.p.includes(incoming));if(other>=0)queue.push([n,other]);
  }
 }
 if(k==='m'){
  open=8;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if((dx||dy)&&s.board[key(tile.x+dx,tile.y+dy)])open--;
 }
 return {k,open,shield,parts,followers,tiles,canonical:[...seen].sort()[0]};
}
function value(s,g,final){
 if(g.k==='m')return 9-g.open;
 if(g.k==='r')return g.tiles.size;
 if(g.k==='c')return (g.tiles.size+g.shield)*(g.open?1:2);
 if(!final)return 0;
 const completed=new Set();
 for(const [p,i] of g.parts)for(const city of T[p.t].fs[i].adjacent??[]){
  const c=walk(s,p,city);if(!c.open)completed.add(c.canonical);
 }
 return completed.size*3;
}
function score(s,final){
 const seen=new Set();
 for(const p of Object.values(s.board)){
  if(!p.m)continue;
  const g=walk(s,p,p.m.i);
  if(seen.has(g.canonical))continue;seen.add(g.canonical);
  if(!final&&(g.open||g.k==='f'))continue;
  const gained=value(s,g,final),n=s.players.map((_,seat)=>g.followers.filter(q=>q.m?.seat===seat).length),best=Math.max(...n);
  for(let j=0;j<n.length;j++)if(n[j]===best){s.scores[j]+=gained;if(gained)s.events.push(s.players[j]+' · '+names[g.k]+' +'+gained)}
  for(const q of g.followers){s.stock[q.m.seat]++;delete q.m}
 }
 s.events=s.events.slice(-10);
}
function advance(s){
 while(s.deck.length){
  s.tile=s.deck.pop();
  if(options(s,s.tile).length){s.phase='place';return}
  s.discarded++;
 }
 s.tile=null;s.phase='finished';score(s,true);
 const high=Math.max(...s.scores);
 s.winners=s.scores.flatMap((v,i)=>v===high?[i]:[]);
 s.winner=s.winners[0];
 s.events.push('Partida acabada · '+s.winners.map(i=>s.players[i]).join(' i '));
}
function create(players,opts={}){
 if(!Array.isArray(players)||players.length<min||players.length>max)fail('Calen de 2 a 5 jugadors.');
 const deck=T.flatMap(t=>Array(t.count-(t.id===3?1:0)).fill(t.id));
 for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 const s={players:[...players],scores:players.map(()=>0),stock:players.map(()=>7),board:{'0,0':{x:0,y:0,t:3,r:0}},deck,tile:null,turn:0,round:1,
 phase:'place',last:null,winner:null,winners:[],discarded:0,events:[],farmers:opts?.farmers!==false};
 advance(s);return s;
}
function legalMeeples(s){
 const tile=s.last&&s.board[key(s.last.x,s.last.y)];
 if(!tile||s.phase!=='meeple'||!s.stock[s.turn])return [];
 return T[tile.t].fs.flatMap((f,i)=>(s.farmers||f.k!=='f')&&!walk(s,tile,i).followers.length?[i]:[]);
}
function act(old,seat,a){
 if(!old||old.phase==='finished')fail('Aquesta partida ja ha acabat.');
 if(seat!==old.turn)fail('Encara no és el teu torn.');
 if(!a||typeof a!=='object')fail('Jugada no vàlida.');
 const s=structuredClone(old);
 if(s.phase==='place'&&a.type==='place'){
  const {x,y,r}=a;
  if(!canPlace(s,s.tile,x,y,r))fail('La fitxa ha de tocar el tauler i encaixar per tots els costats.');
  s.board[key(x,y)]={x,y,t:s.tile,r};s.last={x,y};s.phase='meeple';return s;
 }
 if(s.phase==='meeple'&&a.type==='claim'){
  if(a.feature!==null){
   if(!legalMeeples(s).includes(a.feature))fail('No pots col·locar-hi un meeple.');
   s.board[key(s.last.x,s.last.y)].m={i:a.feature,seat};s.stock[seat]--;
  }
  score(s,false);s.turn=(s.turn+1)%s.players.length;s.round++;advance(s);return s;
 }
 fail('Aquesta acció no correspon a la fase actual.');
}
function view(s,seat){
 if(!s)return null;
 const own=seat===s.turn;
 return {players:[...s.players],scores:[...s.scores],stock:[...s.stock],board:Object.values(s.board).map(x=>({...x})),tile:s.tile,tiles:T.map(({edges,fs})=>({edges,fs})),
 phase:s.phase,turn:s.turn,round:s.round,last:s.last,winner:s.winner,winners:[...s.winners],discarded:s.discarded,farmers:s.farmers,
 events:[...s.events],remaining:s.deck.length,options:own&&s.phase==='place'?options(s,s.tile):[],claims:own?legalMeeples(s):[]};
}
module.exports={id,title,min,max,create,act,view};
