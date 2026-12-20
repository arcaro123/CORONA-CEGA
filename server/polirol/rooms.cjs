'use strict';
const {randomBytes}=require('node:crypto');

const ENDPOINT='/polirol/v1';
const GAME_IDS=['bang','carcassonne','risk'];
const error=(status,code,message)=>Object.assign(new Error(message),{status,code});
const fail=(status,code,message)=>{throw error(status,code,message)};
const nameOf=str=>{
 if(typeof str!=='string')fail(400,'name','Escriu un sobrenom.');
 const name=str.normalize('NFKC').trim().replace(/\s+/gu,' ').replace(/[\p{Cc}\p{Cf}]/gu,'');
 if(!name||[...name].length>24)fail(400,'name','El sobrenom ha de tenir entre 1 i 24 caràcters.');
 return name;
};
const isPlain=o=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
const allowedOrigin=(origin,local)=>origin==='https://arcaro123.github.io'||local&&/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(origin);

function makeRooms(engines,{now=Date.now,allowLocal=process.env.POLIROL_ALLOW_LOCAL==='1',maxRooms=200}={}){
 const games=new Map(engines.map(g=>[g.id,g]));
 for(const [id,g] of games)if(!GAME_IDS.includes(id)||typeof g.create!=='function'||typeof g.act!=='function'||typeof g.view!=='function'||!Number.isInteger(g.min)||!Number.isInteger(g.max)||g.min<2||g.max>8||g.min>g.max)throw TypeError('Invalid PoliRol game');
 const rooms=new Map(),lobbyQuota=new Map();
 const ACTIVE_TTL=12*60*60*1000,LOBBY_TTL=75*60*1000,ONLINE=22000,AUTO_GRACE=90000;
 const metadata=()=>({ok:true,protocol:1,games:[...games.values()].map(({id,title,min,max})=>({id,title,min,max})),storage:'memory'});
 const sweep=t=>{
  for(const [key,r] of rooms)if(t-r.touched>(r.state?ACTIVE_TTL:LOBBY_TTL))rooms.delete(key);
  for(const [key,v] of lobbyQuota)if(t-v.since>60_000)lobbyQuota.delete(key);
 };
 const quota=(ip,t)=>{
  if(lobbyQuota.size>=2000&&!lobbyQuota.has(ip))fail(429,'busy','Ara hi ha massa peticions. Torna-ho a provar.');
  let v=lobbyQuota.get(ip);if(!v||t-v.since>60_000){v={since:t,n:0};lobbyQuota.set(ip,v)}
  if(++v.n>40)fail(429,'busy','Massa intents d’entrada. Espera un minut.');
 };
 const token=()=>randomBytes(24).toString('base64url');
 const codeOf=raw=>typeof raw==='string'&&/^[A-F0-9]{10}$/.test(raw)?raw:fail(400,'code','El codi de sala ha de tenir deu caràcters.');
 const lookup=raw=>{
  const r=rooms.get(codeOf(raw));
  if(!r)fail(404,'missing','La sala no existeix o ha caducat.');
  return r;
 };
 const findSeat=(r,k)=>{
  if(typeof k!=='string'||!/^[A-Za-z0-9_-]{32}$/.test(k))fail(401,'ticket','No s’ha pogut recuperar la teva plaça.');
  const seat=r.seats.find(x=>x.ticket===k);
  if(!seat)fail(401,'ticket','No s’ha pogut recuperar la teva plaça.');
  return seat;
 };
 const hasAutoDefense=g=>g.id==='risk'||g.id==='bang';
 const online=(s,t)=>s.seen!==null&&t-s.seen<ONLINE;
 function pendingDefense(r,t){
  if(!r.autoDefense||!r.state||r.autoFailure===r.revision)return null;
  let index,move;
  if(r.game.id==='risk'&&r.state.phase==='defend'&&r.state.pending){
   const {defender,to}=r.state.pending, troops=r.state.board[to]?.troops;
   if(!Number.isInteger(troops)||troops<1)return null;
   index=defender;move={type:'defend',dice:Math.min(2,troops)};
  }else if(r.game.id==='bang'&&['attack','duel','dying'].includes(r.state.q?.kind)){
   index=r.state.q.to;move={type:'pass'};
  }else return null;
  const target=r.seats[index];
  if(!target||online(target,t))return null;
  return {index,move,remaining:Math.max(0,Math.max(target.lastSeen,r.responseAt)+AUTO_GRACE-t)};
 }
 // Only an authenticated room member checking state can advance a pending defense.
 // Neither the timing nor the fallback consults anyone's hidden hand.
 function advanceDefense(r,t,viewer){
  const p=pendingDefense(r,t);
  if(!p||p.remaining>0)return;
  try{
   const next=r.game.act(structuredClone(r.state),p.index,p.move);
   if(!isPlain(next))throw Error('Missing automatic state');
   r.game.view(next,r.seats.indexOf(viewer));
   r.state=next;r.responseAt=t;r.revision++;
   r.autoEvent={revision:r.revision,name:r.seats[p.index].name,kind:r.game.id};
  }catch{r.autoFailure=r.revision}
 }
 const project=(r,seat,t,since)=>{
  const index=r.seats.indexOf(seat);
  const out={ok:true,code:r.code,game:r.game.id,seat:index,host:seat===r.seats[0],capacity:r.capacity,revision:r.revision,started:r.state!==null,
   autoDefense:r.autoDefense, autoEvent:r.autoEvent,
   players:r.seats.map(s=>({name:s.name,ready:s.ready,online:online(s,t)}))};
  const p=pendingDefense(r,t);
  if(p)out.autoWaiting={name:r.seats[p.index].name,seconds:Math.ceil(p.remaining/1000)};
  if(r.state!==null&&since!==r.revision)out.view=r.game.view(r.state,index);
  return out;
 };
 const makeSeat=(name,t)=>({name:nameOf(name),ticket:token(),ready:false,seen:t,lastSeen:t});
 function dispatch(m,ip,t=now()){
  if(!isPlain(m)||typeof m.op!=='string')fail(400,'request','La petició no és vàlida.');
  sweep(t);
  if(m.op==='create'||m.op==='join'){
   quota(ip,t);
   const game=games.get(m.game);
   if(!game)fail(400,'game','Aquest joc no està disponible.');
   const seat=makeSeat(m.name,t);
   if(m.op==='create'){
    if(rooms.size>=maxRooms)fail(503,'busy','Totes les sales estan ocupades. Prova-ho més tard.');
    const capacity=m.capacity===undefined?game.max:m.capacity;
    if(!Number.isInteger(capacity)||capacity<game.min||capacity>game.max)fail(400,'capacity','El nombre de places no és vàlid.');
    let code;do{code=randomBytes(5).toString('hex').toUpperCase()}while(rooms.has(code));
    const r={game,code,capacity,seats:[seat],state:null,revision:0,touched:t,responseAt:t,
     autoDefense:hasAutoDefense(game)&&m.autoDefense===true,autoEvent:null,autoFailure:null};rooms.set(code,r);
    return {...project(r,seat,t),ticket:seat.ticket};
   }
   const r=lookup(m.code);
   if(r.game!==game)fail(400,'game','El codi correspon a un altre joc.');
   if(r.state!==null)fail(409,'started','La partida ja ha començat. Si hi jugaves, obre-la des del mateix navegador.');
   if(r.seats.length>=r.capacity)fail(409,'full','La sala és plena.');
   if(r.seats.some(s=>s.name.toLocaleLowerCase('ca')===seat.name.toLocaleLowerCase('ca')))fail(409,'name','Aquest sobrenom ja està ocupat a la sala.');
   r.seats.push(seat);r.touched=t;
   return {...project(r,seat,t),ticket:seat.ticket};
  }
  if(!['state','ready','start','act','leave','away'].includes(m.op))fail(400,'request','Acció desconeguda.');
  const r=lookup(m.code),seat=findSeat(r,m.ticket),index=r.seats.indexOf(seat);
  seat.seen=t;seat.lastSeen=t;r.touched=t;
  if(m.op==='state'){advanceDefense(r,t,seat);return project(r,seat,t,m.since)}
  if(m.op==='away'){seat.seen=null;return {ok:true}}
  if(m.op==='leave'){
   if(r.state)fail(409,'started','La plaça es conserva si tornes al menú durant la partida.');
   r.seats.splice(index,1);if(!r.seats.length)rooms.delete(r.code);return {ok:true};
  }
  if(m.op==='ready'){
   if(r.state||typeof m.ready!=='boolean')fail(409,'ready','La preparació ja està tancada.');
   seat.ready=m.ready;return project(r,seat,t);
  }
  if(m.op==='start'){
   if(r.state||index!==0)fail(403,'host','Només qui ha creat la sala pot començar.');
   if(r.seats.length<r.game.min||!r.seats.every(s=>s.ready&&s.seen!==null&&t-s.seen<ONLINE))fail(409,'ready','Calen prou jugadors connectats i preparats.');
   r.state=r.game.create(r.seats.map(s=>s.name));r.responseAt=t;r.revision++;
   return project(r,seat,t);
  }
  if(r.state===null||!isPlain(m.action))fail(409,'action','La jugada no és vàlida.');
  if(!Number.isSafeInteger(m.revision)||m.revision!==r.revision)fail(409,'old','El tauler ha canviat. Revisa la jugada.');
  // Reject invalid moves atomically, even when an engine mutates while validating.
  let next;
  try{next=r.game.act(structuredClone(r.state),index,m.action)}
  catch(e){fail(422,'move',typeof e?.message==='string'?e.message.slice(0,200):'Aquesta jugada no està permesa.')}
  if(!isPlain(next))fail(422,'move','Aquesta jugada no està permesa.');
  // Build the projection first: engine/render projection failure cannot commit a move.
  const projected=project({...r,state:next,responseAt:t,revision:r.revision+1},seat,t);
  r.state=next;r.responseAt=t;r.revision++;
  return projected;
 }
 function handle(req,res,pathname){
  if(pathname!==ENDPOINT)return false;
  const origin=req.headers.origin;
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  const reply=(status,data)=>{if(!res.writableEnded&&!res.destroyed){res.writeHead(status,headers);res.end(data===undefined?undefined:JSON.stringify(data))}};
  if(origin&&!allowedOrigin(origin,allowLocal)){reply(403,{ok:false,code:'origin',message:'Origen no autoritzat.'});return true}
  if(origin){
   headers['Access-Control-Allow-Origin']=origin;
   headers['Access-Control-Allow-Methods']='GET, POST, OPTIONS';
   headers['Access-Control-Allow-Headers']='Content-Type';
   headers['Access-Control-Max-Age']='600';
  }
  if(req.method==='OPTIONS'){reply(204);return true}
  if(req.method==='GET'){reply(200,metadata());return true}
  if(req.method!=='POST'){reply(405,{ok:false,code:'method',message:'Utilitza POST.'});return true}
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')){
   reply(415,{ok:false,code:'type',message:'La petició ha de ser JSON.'});return true;
  }
  if(Number(req.headers['content-length']||0)>4096){reply(413,{ok:false,code:'body',message:'Petició massa gran.'});return true}
  let size=0,chunks=[];
  req.on('data',c=>{size+=c.length;if(size<=4096)chunks.push(c);else{chunks=[];reply(413,{ok:false,code:'body',message:'Petició massa gran.'})}});
  req.on('error',()=>reply(400,{ok:false,code:'body',message:'No s’ha pogut llegir la petició.'}));
  req.on('end',()=>{
   if(size>4096||res.writableEnded)return;
   let m;try{m=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{reply(400,{ok:false,code:'json',message:'JSON invàlid.'});return}
   try{reply(200,dispatch(m,req.socket.remoteAddress||'unknown'))}
   catch(e){reply(e?.status||500,{ok:false,code:e?.code||'server',message:e?.status?e.message:'No s’ha pogut completar l’acció.'})}
  });
  return true;
 }
 return {handle,dispatch,metadata};
}
module.exports={makeRooms,ENDPOINT};
