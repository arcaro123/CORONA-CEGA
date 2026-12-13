function island(seed=Math.random,playerCount=4,mode='classic'){
 const maritime=mode==='seafarers',scenario=maritime?'seafarers':'classic',goal=maritime?13:10;
 const N=[4,5,6].includes(playerCount)?playerCount:4,wide=N>4,ids=Array.from({length:N},(_,i)=>i),empty=()=>ids.map(()=>null);
 const R=["fusta","argila","llana","blat","mineral"],names=["Blau","Granat","Verd","Ocre","Violeta","Blanc"].slice(0,N),colors=["#4b91ce","#c55752","#66a16c","#d7a747","#aa83cf","#e0ded1"].slice(0,N),costs={road:[1,1,0,0,0],town:[1,1,1,1,0],city:[0,0,0,2,3],card:[0,0,1,1,1],...(maritime?{ship:[1,0,1,0,0]}:{})};
 const cleanName=v=>typeof v==="string"?v.normalize("NFC").trim().replace(/\s+/g," ").replace(/[^\p{L}\p{N} _-]/gu,"").slice(0,18).trim():"";
 const playerName=(g,p)=>cleanName(g.names?.[p])||names[p];
 const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(seed()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const tiles=[],vertices=[],edges=[],vm=new Map(),em=new Map(),size=54,origin=[310,270];
 const key=(x,y)=>Math.round(x*1000)+","+Math.round(y*1000);
 let coords=[];if(wide){for(let r=-3;r<=3;r++){let len=6-Math.abs(r),start=-Math.floor((len-1+r)/2);for(let q=start;q<start+len;q++)coords.push([q,r])}}else for(let q=-2;q<=2;q++)for(let r=-2;r<=2;r++)if(Math.abs(q+r)<=2)coords.push([q,r]);
 const landMap=new Map(coords.map(([q,r])=>[q+":"+r,0])),dirs=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
 if(maritime){let row=coords.filter(c=>c[1]===0).map(c=>c[0]),east=Math.max(...row)+2,west=Math.min(...row)-2;
 for(let [q,r,id] of [[east,0,1],[east+1,0,1],[east,1,1],[west,0,2],[west-1,0,2],[west,-1,2]]){landMap.set(q+":"+r,id);coords.push([q,r])}
 let seen=new Set(coords.map(([q,r])=>q+":"+r));for(let [q,r] of coords.slice())for(let [dq,dr] of dirs){let a=q+dq,b=r+dr,k=a+":"+b;if(!seen.has(k)){seen.add(k);coords.push([a,b])}}
 }
 for(let [q,r] of coords){
  let x=origin[0]+size*Math.sqrt(3)*(q+r/2-(wide?.5:0)),y=origin[1]+size*1.5*r,vs=[];
  for(let k=0;k<6;k++){let a=Math.PI/180*(60*k-30),vx=x+size*Math.cos(a),vy=y+size*Math.sin(a),id=key(vx,vy);if(!vm.has(id)){vm.set(id,vertices.length);vertices.push({x:vx,y:vy,tiles:[],edges:[]})}vs.push(vm.get(id))}
  let t={x,y,q,r,vs,island:landMap.get(q+":"+r)??-1};let ti=tiles.length;tiles.push(t);for(let v of vs)vertices[v].tiles.push(ti);
  for(let k=0;k<6;k++){let a=vs[k],b=vs[(k+1)%6],id=[a,b].sort((a,b)=>a-b).join(":");if(!em.has(id)){em.set(id,edges.length);vertices[a].edges.push(edges.length);vertices[b].edges.push(edges.length);edges.push({a,b,tiles:[]})}edges[em.get(id)].tiles.push(ti)}
 }
 const landVertex=v=>vertices[v]?.tiles.some(i=>tiles[i].island>=0),landEdge=e=>edges[e]?.tiles.some(i=>tiles[i].island>=0),waterEdge=e=>maritime&&edges[e]?.tiles.some(i=>tiles[i].island<0),mainVertex=v=>vertices[v]?.tiles.some(i=>tiles[i].island===0);
 const coast=edges.map((e,i)=>({e,i})).filter(o=>maritime?o.e.tiles.some(i=>tiles[i].island===0)&&o.e.tiles.some(i=>tiles[i].island<0):o.e.tiles.length===1).sort((a,b)=>{const angle=e=>Math.atan2((vertices[e.a].y+vertices[e.b].y)/2-origin[1],(vertices[e.a].x+vertices[e.b].x)/2-origin[0]);return angle(a.e)-angle(b.e)});
 const portTypes=wide?[-1,0,-1,1,2,-1,3,-1,4,2,-1]:[-1,0,-1,1,2,-1,3,-1,4];const ports=(wide?portTypes.map((_,i)=>coast[Math.floor(i*coast.length/portTypes.length)]):coast.filter((o,i)=>[0,3,7,10,13,17,20,23,27].includes(i))).map((o,i)=>({edge:o.i,type:portTypes[i]}));
 const difficulty=d=>["easy","normal","hard"].includes(d)?d:"normal";
 function fresh(level="normal"){
  let land=shuffle([0,0,0,0,1,1,1,2,2,2,2,3,3,3,3,4,4,4,-1,...(wide?[0,0,1,1,2,2,3,3,4,4,-1]:[])]),outer=shuffle([0,1,2,3,4,4]),terrain=tiles.map(t=>t.island<0?-2:t.island===0?land.pop():outer.pop()),tokens;
  for(let attempt=0;attempt<200;attempt++){let nums=shuffle([2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12,...(wide?[2,3,4,5,6,8,9,10,11,12]:[]),...(maritime?[3,4,5,9,10,11]:[])]);tokens=terrain.map(t=>t<0?0:nums.pop());if(!edges.some(e=>e.tiles.length===2&&e.tiles.every(i=>[6,8].includes(tokens[i]))))break}
  return {version:1,playerCount:N,mode:scenario,goal,names:names.slice(),level:difficulty(level),notices:[],noticeSeq:0,intents:empty(),terrain,tokens,robber:terrain.indexOf(-1),players:names.map(()=>({res:[0,0,0,0,0],vp:0,knights:0,dev:[],newDev:[],played:false})),bank:Array(5).fill(wide?24:19),deck:shuffle([...Array(wide?20:14).fill("knight"),...Array(5).fill("vp"),...Array(wide?3:2).fill("plenty"),...Array(wide?3:2).fill("monopoly"),...Array(wide?3:2).fill("roads")]),towns:Array(vertices.length).fill(null),roads:Array(edges.length).fill(null),...(maritime?{ships:Array(edges.length).fill(null),pirate:tiles.findIndex(t=>t.island<0&&t.q===0),colonies:ids.map(()=>[]),shipMoved:false,newShips:[]}:{}),order:[...ids,...ids.slice().reverse()],setup:0,anchor:null,turn:0,phase:"openingRoll",dice:[0,0],round:1,winner:null,opening:{groups:[ids.slice()],pending:ids.slice(),results:empty(),history:[],round:1,rank:null,choice:null,last:null},log:["Tira dos daus per decidir l’ordre inicial."]};
 }
 const other=(e,v)=>edges[e].a===v?edges[e].b:edges[e].a;
 const count=(g,p,kind)=>kind==="road"?g.roads.filter(x=>x===p).length:g.towns.filter(x=>x&&x.p===p&&x.kind===kind).length;
 const ownRoute=(g,p,e)=>g.roads[e]===p||g.ships?.[e]===p;
 function canTown(g,p,v,setup=false){return Number.isInteger(v)&&vertices[v]&&landVertex(v)&&(!setup||!maritime||mainVertex(v))&&!g.towns[v]&&vertices[v].edges.every(e=>!g.towns[other(e,v)])&&count(g,p,"town")<5&&(setup||vertices[v].edges.some(e=>ownRoute(g,p,e)))}
 function canRoad(g,p,e,setup=false){if(!Number.isInteger(e)||!edges[e]||!landEdge(e)||g.roads[e]!==null||g.ships?.[e]!=null||count(g,p,"road")>=15)return false;return [edges[e].a,edges[e].b].some(v=>setup?v===g.anchor:g.towns[v]?g.towns[v].p===p:vertices[v].edges.some(i=>g.roads[i]===p))}
 function pirateBlocks(g,e){return maritime&&edges[e]?.tiles.includes(g.pirate)}
 function canShip(g,p,e,setup=false){if(!maritime||!Number.isInteger(e)||!waterEdge(e)||g.roads[e]!==null||g.ships[e]!==null||pirateBlocks(g,e)||g.ships.filter(x=>x===p).length>=15)return false;
 return [edges[e].a,edges[e].b].some(v=>setup?v===g.anchor:g.towns[v]?g.towns[v].p===p:vertices[v].edges.some(i=>g.ships[i]===p))}
 function canLiftShip(g,p,e){return maritime&&g.phase==="action"&&g.ships[e]===p&&!g.shipMoved&&!g.newShips?.includes(e)&&!pirateBlocks(g,e)&&[edges[e].a,edges[e].b].some(v=>!g.towns[v]&&vertices[v].edges.every(i=>i===e||g.ships[i]!==p))}
 function canMoveShip(g,p,from,to){if(!canLiftShip(g,p,from)||from===to)return false;g.ships[from]=null;let ok=canShip(g,p,to);g.ships[from]=p;return ok}
 function moveShip(g,from,to){let p=g.turn;if(!canMoveShip(g,p,from,to))return false;g.ships[from]=null;g.ships[to]=p;g.shipMoved=true;note(g,playerName(g,p)+" trasllada un vaixell.");check(g);return true}
 function canCity(g,p,v){return g.towns[v]?.p===p&&g.towns[v].kind==="town"&&count(g,p,"city")<4}
 const affordable=(g,p,k)=>costs[k].every((n,r)=>g.players[p].res[r]>=n);
 function pay(g,p,k){costs[k].forEach((n,r)=>{g.players[p].res[r]-=n;g.bank[r]+=n})}
 function receive(g,p,r,n){let m=Math.min(n,g.bank[r]);g.bank[r]-=m;g.players[p].res[r]+=m}
 function note(g,s){g.log??=[];g.log.unshift(s);g.log=g.log.slice(0,100);g.noticeSeq=(g.noticeSeq||0)+1;g.notices=[...(g.notices||[]),{id:g.noticeSeq,text:s}].slice(-24)}
 function roadLength(g,p){function walk(v,used){if(used.size&&g.towns[v]&&g.towns[v].p!==p)return used.size;let best=used.size;for(let e of vertices[v].edges)if(ownRoute(g,p,e)&&!used.has(e)&&(!used.size||g.towns[v]?.p===p||g.roads[e]===p&&g.roads[[...used].at(-1)]===p||g.ships?.[e]===p&&g.ships?.[[...used].at(-1)]===p)){used.add(e);best=Math.max(best,walk(other(e,v),used));used.delete(e)}return best}return Math.max(0,...vertices.map((_,v)=>walk(v,new Set())))}
 function award(g,kind,values,min){let best=Math.max(...values),old=g[kind];let leaders=values.map((n,p)=>n===best?p:-1).filter(p=>p>=0);g[kind]=best<min?null:leaders.length===1?leaders[0]:leaders.includes(old)?old:null}
 function points(g,p){return g.players[p].vp+g.towns.reduce((n,t)=>n+(t?.p===p?(t.kind==="city"?2:1):0),0)+(g.longest===p?2:0)+(g.army===p?2:0)+(g.colonies?.[p]?.length||0)*2}
 function check(g){let oldRoad=g.longest,oldArmy=g.army;award(g,"longest",g.players.map((_,p)=>roadLength(g,p)),5);award(g,"army",g.players.map(p=>p.knights),3);if(g.longest!=null&&g.longest!==oldRoad)note(g,playerName(g,g.longest)+(maritime?" obté la ruta comercial més llarga (+2 punts).":" obté la carretera més llarga (+2 punts)."));if(g.army!=null&&g.army!==oldArmy)note(g,playerName(g,g.army)+" obté el major exèrcit (+2 punts).");if(g.phase==="action"&&points(g,g.turn)>=goal){g.winner=g.turn;g.phase="end";note(g,playerName(g,g.winner)+" guanya amb "+points(g,g.winner)+" punts!")}}
 function openingRoll(g){
  if(g.phase!=="openingRoll"||!g.opening?.pending.includes(g.turn))return false;
  let o=g.opening,p=g.turn,dice=[1+Math.floor(seed()*6),1+Math.floor(seed()*6)],total=dice[0]+dice[1];
  o.results[p]=total;o.last={player:p,dice,total,round:o.round};o.history.push(o.last);g.dice=dice.slice();o.pending=o.pending.filter(i=>i!==p);note(g,playerName(g,p)+" obté "+total+" a la tirada inicial.");
  if(o.pending.length){g.turn=o.pending[0];return true}
  o.groups=o.groups.flatMap(group=>{if(group.length===1)return [group];let totals=[...new Set(group.map(i=>o.results[i]))].sort((a,b)=>b-a);return totals.map(n=>group.filter(i=>o.results[i]===n))});
  let tied=o.groups.filter(group=>group.length>1).flat();
  if(tied.length){o.round++;o.pending=tied;for(let i of tied)o.results[i]=null;g.turn=tied[0];note(g,"Desempat: "+tied.map(i=>playerName(g,i)).join(", ")+" tornen a tirar.");return true}
  o.rank=o.groups.flat();g.turn=o.rank[0];g.phase="openingChoice";note(g,playerName(g,g.turn)+" tria si vol col·locar primer o últim.");return true
 }
 function openingChoose(g,choice){
  if(g.phase!=="openingChoice"||!["first","last"].includes(choice)||g.turn!==g.opening?.rank?.[0])return false;
  let o=g.opening,rank=o.rank.slice();if(choice==="last")rank.reverse();o.choice=choice;g.order=[...rank,...rank.slice().reverse()];g.turn=rank[0];g.phase="setupTown";g.dice=[0,0];note(g,"Ordre de col·locació: "+rank.map(i=>playerName(g,i)).join(" → ")+". La segona volta és inversa.");return true
 }
 function setupTown(g,v){let p=g.turn;if(g.phase!=="setupTown"||!canTown(g,p,v,true))return false;g.towns[v]={p,kind:"town"};g.anchor=v;note(g,playerName(g,p)+" funda un poblat inicial.");if(g.setup>=N)for(let t of vertices[v].tiles){let r=g.terrain[t];if(r>=0)receive(g,p,r,1)}g.phase="setupRoad";return true}
 function setupRoad(g,e,kind="road"){let p=g.turn;if(g.phase!=="setupRoad"||!(kind==="ship"?canShip(g,p,e,true):kind==="road"&&canRoad(g,p,e,true)))return false;if(kind==="ship")g.ships[e]=p;else g.roads[e]=p;note(g,playerName(g,p)+(kind==="ship"?" col·loca un vaixell inicial.":" col·loca un camí inicial."));g.anchor=null;g.setup++;if(g.setup===2*N){g.turn=g.order[0];g.phase="roll";note(g,"Comença la partida. "+playerName(g,g.turn)+" tira els daus.")}else{g.turn=g.order[g.setup];g.phase="setupTown"}return true}
 function build(g,k,i){let p=g.turn;if(!Object.hasOwn(costs,k)||g.phase!=="action"||!affordable(g,p,k))return false;
  if(k==="ship"&&!canShip(g,p,i)||k==="town"&&!canTown(g,p,i)||k==="road"&&!canRoad(g,p,i)||k==="city"&&!canCity(g,p,i)||k==="card"&&!g.deck.length)return false;
  if(!["town","road","city","card","ship"].includes(k))return false;pay(g,p,k);
  if(k==="ship"){g.ships[i]=p;g.newShips.push(i)}else if(k==="road")g.roads[i]=p;else if(k==="town"||k==="city"){g.towns[i]={p,kind:k};if(maritime&&k==="town"){let id=vertices[i].tiles.map(t=>tiles[t].island).find(id=>id>0);if(id&&!g.colonies[p].includes(id)){g.colonies[p].push(id);note(g,playerName(g,p)+" funda la primera colònia en una illa nova (+2 punts).")}}}else{let c=g.deck.pop();if(c==="vp")g.players[p].vp++;else g.players[p].newDev.push(c)}
  note(g,playerName(g,p)+" "+({road:"construeix un camí.",ship:"construeix un vaixell.",town:"funda un poblat.",city:"millora una ciutat.",card:"compra una carta de desenvolupament."}[k]));check(g);return true
 }
 function roll(g){if(g.phase!=="roll")return false;let before=g.players.map(p=>p.res.slice());g.dice=[1+Math.floor(seed()*6),1+Math.floor(seed()*6)];let n=g.dice[0]+g.dice[1];note(g,playerName(g,g.turn)+" obté un "+n+".");
  let result={player:g.turn,round:g.round,dice:g.dice.slice(),total:n,active:[],blocked:[],shortage:[],delta:[]};
  function record(){result.delta=g.players.map((p,i)=>p.res.map((x,r)=>x-before[i][r]));g.lastRoll=result}
  if(n===7){g.discards=g.players.map(p=>{let total=p.res.reduce((a,b)=>a+b,0);return total>7?Math.floor(total/2):0});g.phase=g.discards.some(Boolean)?"discard":"robber";note(g,g.phase==="discard"?"Ha sortit un 7. Els jugadors amb més de set cartes han de triar què descarten.":"Ha sortit un 7. Mou el bandoler.");record();return true}
  for(let r=0;r<5;r++){let claims=ids.map(()=>0),matched=[];tiles.forEach((t,i)=>{if(g.terrain[i]===r&&g.tokens[i]===n){if(g.robber===i){result.blocked.push(i);return}matched.push(i);for(let v of t.vs){let b=g.towns[v];if(b)claims[b.p]+=b.kind==="city"?2:1}}});let total=claims.reduce((a,b)=>a+b,0);if(total<=g.bank[r]){claims.forEach((n,p)=>receive(g,p,r,n));result.active.push(...matched)}else if(total){result.shortage.push(...matched);note(g,"No hi ha prou "+R[r]+" al banc.")}}
  record();g.phase="action";check(g);return true
 }
 function discard(g,p,counts){
  if(g.phase!=="discard"||!Number.isInteger(p)||p<0||p>=N||!g.discards?.[p]||!Array.isArray(counts)||counts.length!==5)return false;
  let hand=g.players[p].res;if(!counts.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=hand[i])||counts.reduce((a,b)=>a+b,0)!==g.discards[p])return false;
  let total=g.discards[p];counts.forEach((n,i)=>{hand[i]-=n;g.bank[i]+=n;g.lastRoll.delta[p][i]-=n});g.discards[p]=0;note(g,playerName(g,p)+" descarta "+total+" cartes.");
  if(!g.discards.some(Boolean)){g.phase="robber";note(g,playerName(g,g.turn)+" ha de moure el bandoler.")}return true
 }
 function botDiscard(g,p){if(!g.discards?.[p])return false;let hand=g.players[p].res.slice(),counts=[0,0,0,0,0],n=g.discards[p];while(n--){let r=hand.indexOf(Math.max(...hand));hand[r]--;counts[r]++}return discard(g,p,counts)}
 function announce(g,p,give,take,n=1,m=1){if(g.winner!==null||!Number.isInteger(p)||p<0||p>=N||![give,take].every(v=>Number.isInteger(v)&&v>=0&&v<5)||give===take||![n,m].every(v=>Number.isInteger(v)&&v>=1&&v<=3))return false;
  g.intents??=empty();g.intents[p]={give,take,n,m};return true}
 function clearIntent(g,p){if(g.winner!==null||!Number.isInteger(p)||p<0||p>=N)return false;g.intents??=empty();g.intents[p]=null;return true}
 function botIntent(g,p){let hand=g.players[p].res;let goals=["town","city","road","card",...(maritime?["ship"]:[])].filter(k=>k==="town"?vertices.some((_,v)=>canTown(g,p,v)):k==="city"?vertices.some((_,v)=>canCity(g,p,v)):k==="road"?edges.some((_,e)=>canRoad(g,p,e)):k==="ship"?edges.some((_,e)=>canShip(g,p,e)):g.deck.length>0);
  let goal=goals.sort((a,b)=>costs[a].reduce((n,c,i)=>n+Math.max(0,c-hand[i]),0)-costs[b].reduce((n,c,i)=>n+Math.max(0,c-hand[i]),0))[0];if(!goal)return null;let req=costs[goal],take=req.findIndex((n,i)=>hand[i]<n);if(take<0)return null;let give=hand.map((n,i)=>({i,excess:n-req[i]})).filter(x=>x.i!==take&&x.excess>0).sort((a,b)=>b.excess-a.excess)[0];return give?{give:give.i,take,n:1,m:1}:null}
 function moveRobber(g,i,victim=null){if(g.phase!=="robber"||!tiles[i]||(tiles[i].island<0?i===g.pirate:i===g.robber))return false;let p=g.turn;if(maritime&&tiles[i].island<0){g.pirate=i;let rivals=[...new Set(edges.map((e,j)=>e.tiles.includes(i)?g.ships[j]:null).filter(q=>q!=null&&q!==p&&g.players[q].res.some(Boolean)))];if(rivals.length){let q=rivals[Math.floor(seed()*rivals.length)],cards=g.players[q].res.flatMap((n,r)=>Array(n).fill(r)),r=cards[Math.floor(seed()*cards.length)];g.players[q].res[r]--;g.players[p].res[r]++;note(g,playerName(g,p)+" obté un recurs de "+playerName(g,q)+".")}note(g,playerName(g,p)+" mou el pirata.");g.phase="action";check(g);return true}let vs=[...new Set(tiles[i].vs.map(v=>g.towns[v]?.p).filter(x=>x!==undefined&&x!==p&&g.players[x].res.some(Boolean)))];g.robber=i;note(g,playerName(g,p)+" mou el bandoler.");if(!vs.includes(victim))victim=vs.length?vs[Math.floor(seed()*vs.length)]:null;
 if(victim!==null){let cards=g.players[victim].res.flatMap((n,r)=>Array(n).fill(r));let r=cards[Math.floor(seed()*cards.length)];g.players[victim].res[r]--;g.players[p].res[r]++;note(g,playerName(g,p)+" roba un recurs a "+playerName(g,victim)+".")}g.phase="action";check(g);return true}
 function ratio(g,p,r){let n=4;for(let port of ports){let e=edges[port.edge];if([e.a,e.b].some(v=>g.towns[v]?.p===p))n=Math.min(n,port.type===r?2:port.type===-1?3:4)}return n}
 function trade(g,from,to){let p=g.turn;if(g.phase!=="action"||![from,to].every(r=>Number.isInteger(r)&&r>=0&&r<5)||from===to||g.bank[to]<1)return false;let n=ratio(g,p,from);if(g.players[p].res[from]<n)return false;g.players[p].res[from]-=n;g.bank[from]+=n;receive(g,p,to,1);note(g,playerName(g,p)+" intercanvia "+n+" "+R[from]+" per "+R[to]+".");return true}
 function offer(g,q,from,to,n=1,m=1){let p=g.turn;if(g.phase!=="action"||g.pairedPrimary!=null||!Number.isInteger(q)||q===p||!g.players[q]||from===to||![from,to].every(r=>Number.isInteger(r)&&r>=0&&r<5)||![n,m].every(i=>Number.isInteger(i)&&i>=1&&i<=3)||g.players[p].res[from]<n||g.players[q].res[to]<m)return false;
  // Bots value scarce resources and decline unreasonable exchanges.
  let a=g.players[q].res,ad=botIntent(g,q),matches=ad&&ad.give===to&&ad.take===from&&m<=ad.n&&n>=ad.m;if(!matches&&(n<m||a[to]<=m&&a[from]>=1||a[from]>=4&&n===m))return false;
  g.players[p].res[from]-=n;a[from]+=n;a[to]-=m;g.players[p].res[to]+=m;note(g,playerName(g,q)+" accepta l’intercanvi de "+playerName(g,p)+".");return true}
 function playDev(g,c,r=0,r2=0){let p=g.turn,pl=g.players[p],i=pl.dev.indexOf(c);if(g.phase!=="action"||pl.played||i<0)return false;if(![r,r2].every(x=>Number.isInteger(x)&&x>=0&&x<5))return false;
  if(c==="plenty"&&(g.bank[r]<(r===r2?2:1)||g.bank[r2]<1))return false;
  pl.dev.splice(i,1);pl.played=true;note(g,playerName(g,p)+" juga "+({knight:"Cavaller",plenty:"Any d’abundància",monopoly:"Monopoli",roads:"Dos camins"}[c]||c)+".");
  if(c==="knight"){pl.knights++;g.phase="robber"}else if(c==="plenty"){receive(g,p,r,1);receive(g,p,r2,1)}else if(c==="monopoly"){g.players.forEach((x,q)=>{if(q!==p){pl.res[r]+=x.res[r];x.res[r]=0}})}else if(c==="roads"){g.freeRoads=2;g.phase="freeRoads";if(!edges.some((_,e)=>canRoad(g,p,e)||canShip(g,p,e)))g.phase="action"}check(g);return true
 }
 function freeRoad(g,i,kind="road"){if(g.phase!=="freeRoads"||!(kind==="ship"?canShip(g,g.turn,i):kind==="road"&&canRoad(g,g.turn,i)))return false;if(kind==="ship"){g.ships[i]=g.turn;g.newShips.push(i)}else g.roads[i]=g.turn;note(g,playerName(g,g.turn)+(kind==="ship"?" construeix un vaixell gratuït.":" construeix un camí gratuït."));if(--g.freeRoads<=0||!edges.some((_,e)=>canRoad(g,g.turn,e)||canShip(g,g.turn,e)))g.phase="action";check(g);return true}
 function end(g){if(g.phase!=="action")return false;if(maritime){g.shipMoved=false;g.newShips=[]}let p=g.players[g.turn];p.dev.push(...p.newDev);p.newDev=[];p.played=false;let order=g.order.slice(0,N);if(wide&&g.pairedPrimary==null){g.pairedPrimary=g.turn;g.turn=order[(order.indexOf(g.turn)+3)%N];note(g,"Torn complementari de "+playerName(g,g.turn)+" · construcció i banc, sense tirada.");check(g);return true}let idx=order.indexOf(g.pairedPrimary??g.turn);g.pairedPrimary=null;g.turn=order[(idx+1)%N];if(g.turn===order[0])g.round++;g.phase="roll";g.dice=[0,0];note(g,"Torn de "+playerName(g,g.turn)+".");return true}
 function value(g,v){let resources=new Set(vertices[v].tiles.map(t=>g.terrain[t]).filter(r=>r>=0));return vertices[v].tiles.reduce((n,t)=>n+(g.tokens[t]?6-Math.abs(7-g.tokens[t]):0),0)+resources.size*2.6+vertices[v].edges.length*.3}
 function bestTown(g,p,setup){let level=difficulty(g.level),owned=new Set(g.towns.flatMap((b,i)=>b?.p===p?vertices[i].tiles.map(t=>g.terrain[t]):[]));let rank=i=>value(g,i)+(maritime?(setup?(vertices[i].edges.some(waterEdge)?2.8:0):vertices[i].tiles.some(t=>tiles[t].island>0&&!g.colonies[p].includes(tiles[t].island))?9:0):0)+(level==="hard"?vertices[i].tiles.reduce((n,t)=>n+(g.terrain[t]>=0&&!owned.has(g.terrain[t])?2.3:0),0):0);let options=vertices.map((_,i)=>i).filter(i=>canTown(g,p,i,setup)).sort((a,b)=>rank(b)-rank(a));return level==="easy"?options[Math.floor(seed()*Math.min(5,options.length))]:options[0]}
 function bestRoad(g,p,setup){let options=edges.map((_,i)=>i).filter(i=>canRoad(g,p,i,setup));function rank(e){let z=edges[e];return Math.max(...[z.a,z.b].map(v=>{let near=[v,...vertices[v].edges.map(i=>other(i,v))];return Math.max(...near.map(n=>canTown(g,p,n,true)?value(g,n):0))}))}let ranked=options.map(e=>({e,n:rank(e)+seed()*.2})).sort((a,b)=>b.n-a.n);return (difficulty(g.level)==="easy"?ranked[Math.floor(seed()*Math.min(3,ranked.length))]:ranked[0])?.e}
 function bestShip(g,p,setup=false){
 let options=edges.map((_,i)=>i).filter(i=>canShip(g,p,i,setup));if(!options.length)return undefined;
 let foreign=v=>vertices[v].tiles.some(i=>tiles[i].island>0&&!g.colonies[p].includes(tiles[i].island));
 let legal=v=>landVertex(v)&&!g.towns[v]&&vertices[v].edges.every(e=>!g.towns[other(e,v)]);
 let goals=vertices.map((_,v)=>v).filter(v=>legal(v)&&foreign(v));
 if(!goals.length)goals=vertices.map((_,v)=>v).filter(legal);
 let dist=Array(vertices.length).fill(Infinity),queue=[];for(let v of goals){dist[v]=0;queue.push(v)}
 for(let j=0;j<queue.length;j++){let v=queue[j];for(let e of vertices[v].edges){if(!waterEdge(e)||pirateBlocks(g,e)||g.roads[e]!==null||g.ships[e]!==null)continue;let w=other(e,v);if(g.towns[w]||dist[w]<=dist[v]+1)continue;dist[w]=dist[v]+1;queue.push(w)}}
 let connected=v=>setup?v===g.anchor:g.towns[v]?.p===p||(!g.towns[v]&&vertices[v].edges.some(e=>g.ships[e]===p));
 let rank=e=>{let ed=edges[e],best=-1000;for(let v of [ed.a,ed.b]){let w=other(e,v);if(!connected(w)||connected(v)||g.towns[v])continue;let d=dist[v];if(Number.isFinite(d))best=Math.max(best,25-d*3+(goals.includes(v)?value(g,v)*.5:0));}return best};
 return options.map(e=>({e,n:rank(e)+seed()*.15})).sort((a,b)=>b.n-a.n)[0]?.e
 }
 
 function bot(g){let p=g.turn;if(g.winner!==null)return false;if(g.phase==="discard")return botDiscard(g,g.discards.findIndex(Boolean));if(g.phase==="openingRoll")return openingRoll(g);if(g.phase==="openingChoice")return openingChoose(g,seed()<.6?"last":"first");if(g.phase==="setupTown")return setupTown(g,bestTown(g,p,true));if(g.phase==="setupRoad"){let road=bestRoad(g,p,true),ship=maritime?bestShip(g,p,true):undefined;return ship!==undefined&&(road===undefined||seed()<.72)?setupRoad(g,ship,"ship"):setupRoad(g,road)}if(g.phase==="roll")return roll(g);if(g.phase==="robber"){let candidates=tiles.map((t,i)=>({i,s:t.vs.reduce((n,v)=>{let b=g.towns[v];return n+(b?(b.p===p?-4:1+points(g,b.p)/4):0)},0)*(6-Math.abs(7-g.tokens[i]))})).filter(t=>tiles[t.i].island>=0&&t.i!==g.robber).sort((a,b)=>b.s-a.s);if(maritime){let seas=tiles.map((t,i)=>({i,s:edges.reduce((n,e,j)=>n+(e.tiles.includes(i)&&g.ships[j]!=null?(g.ships[j]===p?-5:2+points(g,g.ships[j])/4):0),0)})).filter(t=>tiles[t.i].island<0&&t.i!==g.pirate).sort((a,b)=>b.s-a.s);if(seas[0]?.s>Math.max(4,candidates[0].s*.3))return moveRobber(g,seas[0].i)}return moveRobber(g,candidates[0].i)}
 if(g.phase==="freeRoads"){let ship=maritime?bestShip(g,p):undefined;if(ship!==undefined&&seed()<.6)return freeRoad(g,ship,"ship");let e=bestRoad(g,p,false);if(e===undefined&&ship!==undefined)return freeRoad(g,ship,"ship");if(e===undefined){g.phase="action";return true}return freeRoad(g,e)}
 if(g.phase!=="action")return false;
 let pl=g.players[p],level=difficulty(g.level);if(level==="easy"&&seed()<.13)return end(g);if(!pl.played&&pl.dev.length){let c=pl.dev[0],rs=pl.res.map((n,r)=>({n,r})).sort((a,b)=>a.n-b.n).map(x=>x.r);if(playDev(g,c,rs[0],rs[1]))return true}
 let town=bestTown(g,p,false),city=vertices.map((_,i)=>i).filter(v=>canCity(g,p,v)).sort((a,b)=>value(g,b)-value(g,a))[0],road=bestRoad(g,p,false),ship=maritime?bestShip(g,p):undefined;
 for(let [k,i] of [["city",city],["town",town],["ship",ship],["road",road],["card",0]])if(i!==undefined&&affordable(g,p,k)&&(k!=="card"||g.deck.length)&&(k!=="road"||town===undefined||!affordable(g,p,"town")))if(build(g,k,i))return true;
 let desired=town!==undefined?"town":ship!==undefined?"ship":road!==undefined?"road":city!==undefined?"city":"card";if(level==="hard"){let opts=[["city",city],["town",town],["ship",ship],["road",road],["card",g.deck.length?0:undefined]].filter(([k,i])=>i!==undefined);opts.sort((a,b)=>costs[a[0]].reduce((n,x,r)=>n+Math.max(0,x-pl.res[r]),0)-costs[b[0]].reduce((n,x,r)=>n+Math.max(0,x-pl.res[r]),0));desired=opts[0]?.[0]||desired}let req=costs[desired];for(let to=0;to<5;to++)if(pl.res[to]<req[to]&&g.bank[to]>0)for(let from=0;from<5;from++)if(from!==to&&pl.res[from]-req[from]>=ratio(g,p,from)&&trade(g,from,to))return true;
 return end(g)
 }
 return {N,mode:scenario,goal,R,names,cleanName,playerName,colors,costs,tiles,vertices,edges,ports,fresh,openingRoll,openingChoose,discard,botDiscard,announce,clearIntent,botIntent,difficulty,note,canTown,canRoad,canShip,canLiftShip,canMoveShip,moveShip,canCity,affordable,setupTown,setupRoad,build,roll,moveRobber,ratio,trade,offer,playDev,freeRoad,end,points,roadLength,bot};
}
if(typeof module!=="undefined")module.exports=island;
