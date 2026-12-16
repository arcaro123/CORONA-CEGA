// Independent casual RATLLA rooms; no access to Corona Cega accounts or ratings.
const crypto=require("node:crypto");
const rules=require("./ratlla_rules.js");
const kinds=new Set(["morris","c4","chess","go","shogi","stratego"]);
const rooms=new Map(),TTL=2*60*60*1000;
const requests=new Map();
const alias=(v,i)=>typeof v==="string"?Array.from(v.normalize("NFKC").replace(/[\p{Cc}\p{Cf}]/gu,"").trim()).slice(0,20).join("")||"Jugador "+(i+1):"Jugador "+(i+1);
const requestKey=m=>typeof m.requestId==="string"&&/^[a-f0-9]{32,64}$/.test(m.requestId)?m.requestId:null;
function reset(r,swap=false){if(swap)r.tokens.reverse();Object.assign(r,{turn:0,moves:[],ready:[false,false],winner:null,draw:false,closed:false,board:Array(100).fill(null),known:new Set(),captured:[Array(12).fill(0),Array(12).fill(0)],event:null,game:r.kind==="stratego"?null:rules.initial(r.kind),rematch:[false,false],epoch:(r.epoch??-1)+1})}
const counts=[1,1,8,5,4,4,4,3,2,1,1,6];
const token=()=>crypto.randomBytes(24).toString("hex");
const lake=(r,c)=>(r===4||r===5)&&[2,3,6,7].includes(c);
const coord=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isInteger(x)&&x>=0&&x<10);
const key=p=>p[0]*10+p[1];
function legal(b,side,p,q){
 if(!coord(p)||!coord(q)||lake(...q))return false;
 const a=b[key(p)],z=b[key(q)];
 if(!a||a[0]!==side||a[1]===0||a[1]===11||z?.[0]===side)return false;
 const dr=q[0]-p[0],dc=q[1]-p[1],d=Math.abs(dr)+Math.abs(dc);
 if(!d||(dr&&dc)||(a[1]!==2&&d!==1))return false;
 for(let i=1;i<d;i++){let r=p[0]+Math.sign(dr)*i,c=p[1]+Math.sign(dc)*i;if(lake(r,c)||b[r*10+c])return false}
 return true;
}
function hasMove(b,side){
 return b.some((a,i)=>a?.[0]===side&&a[1]!==0&&a[1]!==11&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dr,dc])=>legal(b,side,[Math.floor(i/10),i%10],[Math.floor(i/10)+dr,i%10+dc])));
}
function deploy(r,side,items){
 if(!Array.isArray(items)||items.length!==40||r.ready[side])return false;
 const seen=new Set(),n=Array(12).fill(0);
 for(const item of items){
  if(!Array.isArray(item)||item.length!==3)return false;
  const [row,col,rank]=item;
  if(!coord([row,col])||!Number.isInteger(rank)||rank<0||rank>11||!(side===0?row>=6:row<=3)||seen.has(row*10+col))return false;
  seen.add(row*10+col);n[rank]++;
 }
 if(n.some((x,i)=>x!==counts[i]))return false;
 for(const [row,col,rank] of items)r.board[row*10+col]=[side,rank];
 r.ready[side]=true;return true;
}
function stMove(r,side,m){
 if(!Array.isArray(m)||m.length!==2||!legal(r.board,side,m[0],m[1]))return false;
 const p=key(m[0]),q=key(m[1]),a=r.board[p],b=r.board[q],was=r.known.has(p);
 r.board[p]=null;r.known.delete(p);r.known.delete(q);
 if(!b){r.board[q]=a;if(was||Math.abs(m[0][0]-m[1][0])+Math.abs(m[0][1]-m[1][1])>1)r.known.add(q);r.event=null}
 else{
  const x=a[1],y=b[1],v=y===0?1:y===11?(x===3?1:-1):x===1&&y===10?1:Math.sign(x-y);
  r.event={attacker:x,defender:y,result:v};
  if(v>=0){r.captured[b[0]][y]++;r.board[q]=null}
  if(v<=0)r.captured[a[0]][x]++;
  if(v>0){r.board[q]=a;r.known.add(q);if(y===0)r.winner=side}
  else if(v<0)r.known.add(q);
 }
 if(r.winner===null&&!hasMove(r.board,1-side))r.winner=side;
 if(r.winner===null&&r.moves.length>=599)r.draw=true;
 return true;
}
// Tournament time is authoritative; never accept a client timestamp.
const ARRIVAL_MS=120000,SETUP_MS=180000;
function clockTick(r,now=Date.now()){
 const c=r.clock;if(!c||r.winner!==null||r.draw||r.closed)return;
 if(r.bots)for(let i=0;i<2;i++)if(r.bots[i])r.seen[i]=now;
 const lose=(side,reason)=>{r.winner=1-side;r.forfeit=true;r.finishReason=reason;c.phase="finished"};
 if(c.phase==="arrival"){
  if(c.arrived.every(Boolean)){c.phase=r.kind==="stratego"&&!r.ready.every(Boolean)?"setup":"play";c.since=now;return}
  if(now-c.since>=ARRIVAL_MS){
   const present=c.arrived.findIndex(Boolean);
   if(present>=0&&now-r.seen[present]<15000)lose(1-present,"absencia");
  }
  return;
 }
 if(c.phase==="setup"){
  if(r.ready.every(Boolean)){c.phase="play";c.since=now;return}
  if(now-c.since>=SETUP_MS){
   const ready=r.ready.findIndex(Boolean);
   if(ready>=0&&now-r.seen[ready]<15000)lose(1-ready,"absencia_formacio");
  }
  return;
 }
 if(c.phase==="play"){
  // A bot is scheduled by the server, not by the human polling frequency.
  const tickAt=r.bots?.[r.turn]?Math.min(now,Math.max(c.since,r.botDue||now)):now;
  c.remaining[r.turn]=Math.max(0,c.remaining[r.turn]-Math.max(0,tickAt-c.since));c.since=tickAt;
  if(c.remaining[r.turn]===0)lose(r.turn,"temps");
 }
}
function clockArrival(r,side,now=Date.now()){
 if(!r.clock)return;
 r.seen[side]=now;clockTick(r,now);
 if(r.winner!==null||r.draw)return;
 r.clock.arrived[side]=true;clockTick(r,now);
}
// Tournament bots use only the public Connect Four board and the same rule engine.
function botMove(g){
 const options=[3,2,4,1,5,0,6].filter(c=>!g.b[c]);
 const after=(p,c)=>{const h=structuredClone(p);return rules.move(h,c)?h:null};
 const wins=options.filter(c=>after(g,c)?.winner===g.side);
 if(wins.length)return wins[0];
 const scores=options.map(c=>{
  const h=after(g,c);if(!h)return [c,-10000];
  const replies=[0,1,2,3,4,5,6].filter(x=>!h.b[x]);
  const danger=replies.filter(x=>after(h,x)?.winner===h.side).length;
  return [c,-100*danger+3-Math.abs(3-c)];
 });
 const top=Math.max(...scores.map(x=>x[1]));const tied=scores.filter(x=>x[1]===top);
 return tied.length?tied[crypto.randomInt(tied.length)][0]:null;
}
// Stratego AI receives its own ranks and revealed enemy ranks only.
function strategoBot(view,side,random=Math.random){
 const options=[];
 for(let i=0;i<100;i++){
  const piece=view[i];if(!piece||piece[0]!==side||[0,11].includes(piece[1]))continue;
  const p=[Math.floor(i/10),i%10],rank=piece[1];
  for(const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1]])for(let d=1;d<=(rank===2?9:1);d++){
   const q=[p[0]+dr*d,p[1]+dc*d];if(!legal(view,side,p,q))break;
   const target=view[key(q)],forward=(side===0?-dr:dr)*d;
   let score=forward*1.5+(.5-Math.abs(q[1]-4.5)/10)+random()*2;
   if(target){
    const t=target[1];
    if(t===0)score+=1000;
    else if(t===-1)score+=rank===2?6:rank===3?4:rank>=8?3:1;
    else {const v=t===11?(rank===3?1:-1):rank===1&&t===10?1:Math.sign(rank-t);score+=v>0?14+t:v===0?2:-20-rank}
   }
   for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const z=[q[0]+a,q[1]+b];if(!coord(z))continue;
    const enemy=view[key(z)];if(enemy&&enemy[0]!==side&&enemy[1]>rank&&enemy[1]!==11)score-=4;
   }
   options.push({m:[p,q],score});
   if(target)break;
  }
 }
 options.sort((a,b)=>b.score-a.score);return options[0]?.m;
}
function botFormation(side){
 // Back rows hold the flag and bombs; movable pieces occupy the front.
 const flagCol=crypto.randomInt(1,9),slots=Array(40).fill(null),flag=flagCol;
 slots[flag]=0;for(const i of [flag-1,flag+1,flag+10])slots[i]=11;
 const ranks=counts.flatMap((n,i)=>Array(n).fill(i));
 for(const rank of [0,11,11,11])ranks.splice(ranks.indexOf(rank),1);
 for(let i=ranks.length-1;i>0;i--){const j=crypto.randomInt(i+1);[ranks[i],ranks[j]]=[ranks[j],ranks[i]]}
 for(let i=0;i<40;i++)if(slots[i]===null)slots[i]=ranks.pop();
 return slots.map((rank,i)=>[side===0?9-Math.floor(i/10):Math.floor(i/10),i%10,rank]);
}
function progressRoom(r,now=Date.now()){
 if(r.bots)for(let i=0;i<2;i++)if(r.bots[i])r.seen[i]=now;
 clockTick(r,now);
 if(!r.bots?.[r.turn]||r.winner!==null||r.draw||r.closed||r.clock&&r.clock.phase!=="play"||now<(r.botDue||0))return;
 let m;
 if(r.kind==="stratego"){
  if(!r.ready.every(Boolean))return;
  const side=r.turn,view=r.board.map((v,i)=>v?[v[0],v[0]===side||r.known.has(i)?v[1]:-1]:null);
  m=strategoBot(view,side,()=>crypto.randomInt(1000000)/1000000);
  if(!m||!stMove(r,side,m))return;
 }else{
  m=r.kind==="c4"?botMove(r.game):rules.tournamentBot(r.game,()=>crypto.randomInt(1000000)/1000000);
  if(m===undefined||r.kind==="c4"&&m===null||!rules.move(r.game,m))return;
  r.winner=r.game.winner;r.draw=r.game.draw;
 }
 r.moves.push(m);r.turn=1-r.turn;r.touched=now;r.botDue=now+500;if(r.clock?.phase==="play")r.clock.since=now;
}
function publicState(r,side){
 const out={code:r.code,kind:r.kind,side,joined:!!r.tokens[1],turn:r.turn,revision:r.moves.length,ready:r.ready,winner:r.winner,draw:r.draw,closed:r.closed,epoch:r.epoch,rematch:r.rematch,names:r.names||["Jugador 1","Jugador 2"],lobby:r.lobby===true,started:r.started!==false,consent:r.consent||[false,false],proposal:r.proposal||null,competition:!!r.competition,spectatorConsent:r.spectatorConsent||[false,false],spectatorCode:r.spectatorConsent?.every(Boolean)?r.spectatorCode:null,online:r.seen.map(t=>Date.now()-t<15000)};
 if(r.bots)out.bots=r.bots.slice();
 if(r.clock){
  const c=r.clock;
  out.clock={phase:r.winner!==null||r.draw?"finished":c.phase,remaining:c.remaining.slice(),arrived:c.arrived.slice(),active:c.phase==="play"&&r.winner===null&&!r.draw?r.turn:null,waitingMs:c.phase==="arrival"?Math.max(0,ARRIVAL_MS-(Date.now()-c.since)):c.phase==="setup"?Math.max(0,SETUP_MS-(Date.now()-c.since)):null};
  out.finishReason=r.finishReason||null;
 }
 if(r.kind==="stratego"){
  out.board=r.board.map((a,i)=>a?[a[0],side>=0&&(a[0]===side||r.winner!==null)||r.known.has(i)?a[1]:-1]:null);
  out.captured=r.captured;out.event=r.event;out.last=r.moves.at(-1)||null;
 }else out.moves=r.moves;
 return out;
}
function shape(kind,m){
 if(kind==="c4")return Number.isInteger(m)&&m>=0&&m<7;
 if(kind==="go")return m===null||Number.isInteger(m)&&m>=0&&m<81;
 if(kind==="morris")return Array.isArray(m)&&m.length===2&&(m[0]===null||Number.isInteger(m[0])&&m[0]>=0&&m[0]<24)&&Number.isInteger(m[1])&&m[1]>=0&&m[1]<24;
 return Array.isArray(m)&&m.length===(kind==="chess"?4:3)&&m.every(Number.isInteger)&&Math.abs(m[0])<81&&m[1]>=0&&m[1]<(kind==="chess"?64:81)&&m.slice(2).every(x=>x>=0&&x<=14);
}
function roomCode(map,bytes=3){let code;do{code=crypto.randomBytes(bytes).toString("hex").toUpperCase()}while(map.has(code));return code}
const competitions=require("./ratlla_competitions.js")({token,codeFor:m=>roomCode(m,4),getRoom:c=>rooms.get(c),removeRoom:c=>rooms.delete(c),tickRoom:progressRoom,arrive:clockArrival,createMatch(t,m){
 if(rooms.size>=200)throw Error("capacity");
 const r={code:roomCode(rooms),kind:m.kind,tokens:[token(),token()],touched:Date.now(),names:[t.players[m.a].name,t.players[m.b].name],lobby:false,started:true,consent:[true,true],proposal:null,seen:[Date.now(),Date.now()],competition:true};
 reset(r);r.bots=[!!t.players[m.a].bot,!!t.players[m.b].bot];r.spectatorConsent=r.bots.slice();r.botDue=Date.now()+500;if(r.kind==="stratego")for(let i=0;i<2;i++)if(r.bots[i])deploy(r,i,botFormation(i));if(t.clockMinutes){const ms=t.clockMinutes*60000;r.clock={phase:"arrival",remaining:[ms,ms],arrived:[false,false],since:Date.now()};r.seen=[0,0];for(let i=0;i<2;i++)if(r.bots[i])clockArrival(r,i)}rooms.set(r.code,r);return r
}});
function spectatorView(r){const s=publicState(r,-1);for(const k of ["side","event","code","spectatorCode","spectatorConsent","rematch"])delete s[k];return s}
function handle(req,res,pathname){
 if(!pathname.startsWith("/ratlla/"))return false;
 const headers={"content-type":"application/json","cache-control":"no-store","access-control-allow-origin":"*","access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"Content-Type"};
 const send=(status,obj)=>{res.writeHead(status,headers);res.end(JSON.stringify(obj))};
 if(req.method==="OPTIONS"){res.writeHead(204,headers);res.end();return true}
 if(pathname==="/ratlla/health"&&req.method==="GET"){send(200,{ok:true,protocol:1,features:["resume","rematch","rules","invite","lobby_v2","competitions_v1","spectators_v1","competition_clock_v1","competition_bots_c4_v1","competition_bots_board_v2","competition_bots_stratego_v1"]});return true}
 if(req.method!=="POST"){send(405,{error:"Mètode no disponible"});return true}
 let body="",aborted=false;
 req.on("data",chunk=>{if(aborted)return;body+=chunk;if(body.length>16000){aborted=true;send(413,{error:"Petició massa gran"});}});
 req.on("end",()=>{
 if(aborted)return;
 try{
  const m=JSON.parse(body),now=Date.now();
  for(const [c,r] of rooms)if(now-r.touched>TTL)rooms.delete(c);
  for(const [id,v] of requests)if(now-v.time>TTL||!rooms.has(v.code))requests.delete(id);
  const action=pathname.slice(8);
  if(action.startsWith("tournament_")){const result=competitions.handle(action,m);return send(result.status,result.body)}
  if(action==="spectator_state"){const r=[...rooms.values()].find(r=>r.spectatorCode&&r.spectatorCode===m.spectatorCode&&r.spectatorConsent?.every(Boolean));if(r){progressRoom(r,now);if(r.competition)competitions.record(r);return send(200,{state:spectatorView(r)})}return send(404,{error:"Espectador no disponible"})}
  const rid=requestKey(m);
  if((action==="create"||action==="join")&&rid&&requests.has(rid)){const old=requests.get(rid),r=rooms.get(old.code),side=r.tokens.indexOf(old.token);if(side>=0&&old.action===action&&old.kind===m.kind&&old.inputCode===String(m.code||"").toUpperCase())return send(200,{token:old.token,state:publicState(r,side)})}
  if(action==="create"){
   if(!kinds.has(m.kind))return send(400,{error:"Joc desconegut"});
   if(rooms.size>=200)return send(503,{error:"Servidor ple"});
   let code;do{code=crypto.randomBytes(3).toString("hex").toUpperCase()}while(rooms.has(code));
   const r={code,kind:m.kind,tokens:[token(),null],turn:0,moves:[],ready:[false,false],winner:null,draw:false,closed:false,touched:now,board:Array(100).fill(null),known:new Set(),captured:[Array(12).fill(0),Array(12).fill(0)],event:null};
   reset(r);r.seen=[now,0];r.names=[alias(m.name,0),"Jugador 2"];r.lobby=m.lobby===true;r.started=!r.lobby;r.consent=[false,false];r.proposal=null;rooms.set(code,r);if(rid)requests.set(rid,{code,token:r.tokens[0],time:now,action,kind:m.kind,inputCode:String(m.code||"").toUpperCase()});return send(200,{token:r.tokens[0],state:publicState(r,0)});
  }
  const r=rooms.get(String(m.code||"").toUpperCase());if(!r)return send(404,{error:"Sala no disponible"});
  if(action==="join"){
   if(r.tokens[1]||r.closed||(r.kind!==m.kind&&!r.lobby)||(r.lobby&&m.lobby!==true))return send(409,{error:"Sala plena o d'un altre joc"});
   r.tokens[1]=token();r.names[1]=alias(m.name,1);r.touched=now;r.seen[1]=now;if(rid)requests.set(rid,{code:r.code,token:r.tokens[1],time:now,action,kind:m.kind,inputCode:String(m.code||"").toUpperCase()});return send(200,{token:r.tokens[1],state:publicState(r,1)});
  }
  const side=r.tokens.indexOf(m.token);if(side<0||!m.token)return send(403,{error:"Accés no vàlid"});
  r.touched=now;r.seen[side]=now;clockArrival(r,side,now);progressRoom(r,now);if(r.competition&&(r.winner!==null||r.draw))competitions.record(r);
  if(action==="leave"){if(r.competition&&r.winner===null&&!r.draw){r.winner=1-side;r.forfeit=true}r.closed=true;if(r.competition)competitions.record(r);return send(200,{ok:true})}
  if(action==="spectator_consent"){if(r.closed)return send(409,{error:"Sala tancada"});r.spectatorConsent=r.spectatorConsent||[false,false];r.spectatorConsent[side]=m.allow===true;if(r.spectatorConsent.every(Boolean)&&!r.spectatorCode)r.spectatorCode=token().slice(0,12).toUpperCase();if(!r.spectatorConsent.every(Boolean))r.spectatorCode=null;return send(200,{state:publicState(r,side)})}
  if(action==="state")return send(200,{state:publicState(r,side)});
  if(r.closed)return send(409,{error:"La sala està tancada"});
  if(r.lobby&&!r.started){
   if(action==="ready"){if(r.proposal)return send(409,{error:"Resoleu primer el canvi de joc"});r.consent[side]=m.ready===true;return send(200,{state:publicState(r,side)})}
   if(action==="propose"){if(side!==0||r.proposal||!r.tokens[1]||!kinds.has(m.kind)||m.kind===r.kind)return send(400,{error:"Canvi de joc no vàlid"});r.proposal=m.kind;r.consent=[false,false];return send(200,{state:publicState(r,side)})}
   if(action==="accept"){if(side!==1||!r.proposal||m.proposal!==r.proposal)return send(409,{error:"No hi ha cap canvi pendent"});if(m.accept===true){r.kind=r.proposal;reset(r);r.consent=[false,false]}r.proposal=null;return send(200,{state:publicState(r,side)})}
   if(action==="start"){if(side!==0||!r.tokens[1]||!r.consent.every(Boolean)||r.proposal||r.seen.some(t=>now-t>=15000))return send(409,{error:"Calen dos jugadors connectats i preparats"});r.started=true;return send(200,{state:publicState(r,side)})}
   return send(409,{error:"La partida encara no ha començat"});
  }
  if(r.closed||!r.tokens[1])return send(409,{error:"Espera el rival"});
  if(action==="rematch"){
   if(r.competition)return send(409,{error:"Torna al torneig per a la següent partida"});
   if(!(r.winner!==null||r.draw)||m.epoch!==r.epoch)return send(409,{error:"La partida encara no ha acabat"});
   r.rematch[side]=true;if(r.rematch.every(Boolean)){reset(r,true);r.seen.reverse();r.names.reverse();r.spectatorConsent=[false,false];r.spectatorCode=null}
   return send(200,{state:publicState(r,r.tokens.indexOf(m.token))});
  }
  if(m.epoch!==undefined&&m.epoch!==r.epoch||r.epoch>0&&m.epoch===undefined)return send(409,{error:"Ronda antiga; recupera l’estat"});
  if(action==="setup"){
   if(r.winner!==null||r.draw||r.kind!=="stratego"||!deploy(r,side,m.items))return send(400,{error:"Formació incorrecta"});
   clockTick(r,now);return send(200,{state:publicState(r,side)});
  }
  if(action==="move"){
   if(r.clock&&r.clock.phase!=="play")return send(409,{error:"La partida espera els participants o ja ha acabat"});
   if(r.lobby&&r.seen[1-side]&&now-r.seen[1-side]>=15000)return send(409,{error:"El rival està desconnectat"});
   if(r.turn!==side||m.revision!==r.moves.length||r.winner!==null||r.draw||r.moves.length>=1000)return send(409,{error:"Torn o versió incorrectes"});
   if(r.kind==="stratego"){
    if(!r.ready.every(Boolean)||!stMove(r,side,m.move))return send(400,{error:"Moviment no vàlid"});
   }else{
    if(!shape(r.kind,m.move)||!rules.move(r.game,m.move))return send(400,{error:"Moviment no vàlid"});
    r.winner=r.game.winner;r.draw=r.game.draw;
   }
   r.moves.push(m.move);r.turn=1-side;if(r.bots?.[r.turn])r.botDue=now+500;if(r.competition&&(r.winner!==null||r.draw))competitions.record(r);return send(200,{state:publicState(r,side)});
  }
  return send(404,{error:"Acció desconeguda"});
 }catch(e){return send(400,{error:"Petició incorrecta"})}
 });
 return true;
}
module.exports={handle,legal,deploy,stMove,publicState,strategoBot,botFormation};
