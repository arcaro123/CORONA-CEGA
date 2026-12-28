'use strict';
const {randomBytes,randomInt}=require('node:crypto');
const {startIdle,advanceIdle,readIdle}=require('./idle.cjs');

const ENDPOINT='/polirol/v1';
const CHARACTER_OFFER_SIZE=3;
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

function makeRooms(engines,{now=Date.now,allowLocal=process.env.POLIROL_ALLOW_LOCAL==='1',maxRooms=200,randomCharacterIndex=randomInt}={}){
 const games=new Map(engines.map(g=>[g.id,g]));
 for(const [id,g] of games)if(!GAME_IDS.includes(id)||typeof g.create!=='function'||typeof g.act!=='function'||typeof g.view!=='function'||!Number.isInteger(g.min)||!Number.isInteger(g.max)||g.min<2||g.max>8||g.min>g.max)throw TypeError('Invalid PoliRol game');
 const rooms=new Map(),lobbyQuota=new Map();
 const ACTIVE_TTL=12*60*60*1000,LOBBY_TTL=75*60*1000,ONLINE=22000;
 const metadata=()=>({ok:true,protocol:1,games:[...games.values()].map(({id,title,min,max,characterKeys})=>({id,title,min,max,...(id==='bang'&&characterKeys?{characterSelection:true,characterOfferSize:CHARACTER_OFFER_SIZE}:{})})),storage:'memory'});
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
 const online=(s,t)=>s.seen!==null&&t-s.seen<ONLINE;
 const finished=s=>s&&(s.phase==='finished'||s.winner!==null&&s.winner!==undefined);
 const hasCharacterOffers=r=>r.game.id==='bang'&&Boolean(r.game.characterKeys);
 function characterOffer(r,seat){
  const unavailable=new Set(r.seats.filter(s=>s!==seat).map(s=>s.character));
  const offer=seat.characterOffer??Array(CHARACTER_OFFER_SIZE).fill(null);
  const isMissing=key=>key===null||unavailable.has(key);
  const remaining=r.game.characterKeys.filter(key=>!unavailable.has(key)&&!offer.includes(key));
  seat.characterOffer=offer.map(key=>isMissing(key)?remaining.splice(randomCharacterIndex(remaining.length),1)[0]:key);
  return seat.characterOffer;
 }
 function assignCharacters(r){
  const keys=r.seats.map(s=>s.character??null);
  const owners=new Map();
  const offers=r.seats.map(s=>characterOffer(r,s));
  // Match as many random seats to their actual offers as possible, without
  // displacing reservations. Only unmatched seats fall back to the full pool.
  function assign(seat,visited){
   for(const key of offers[seat]){
    if(visited.has(key))continue;
    visited.add(key);
    const other=owners.get(key);
    if(other!==undefined&&!assign(other,visited))continue;
    owners.set(key,seat);
    return true;
   }
   return false;
  }
  for(const [seat,key] of keys.entries())if(key===null)assign(seat,new Set());
  for(const [key,seat] of owners)keys[seat]=key;
  return keys;
 }
 function started(r,t){
  const names=r.seats.map(s=>s.name);
  r.state=hasCharacterOffers(r)
   ?r.game.create(names,{characters:assignCharacters(r)})
   :r.game.create(names);
  r.idle=startIdle(r.state,t);r.revision++;
 }
 function endRoom(r,event){
  if(r.termination||finished(r.state))return;
  r.termination=event;r.idle=null;r.revision++;
  r.onEnd?.(event);
 }
 function expire(r,t){
  if(r.termination)return;
  const idle=readIdle(r.idle,t);if(!idle?.expired)return;
  const name=r.seats[idle.seat]?.name||'El jugador que tenia el torn';
  endRoom(r,{type:'idle',seat:idle.seat,message:name+' ha quedat fora per inactivitat. La partida s’ha tancat.'});
 }
 const project=(r,seat,t,since)=>{
  const index=r.seats.indexOf(seat);
  const out={ok:true,code:r.code,game:r.game.id,seat:index,host:seat===r.seats[0],capacity:r.capacity,revision:r.revision,started:r.state!==null,
   grouped:r.grouped===true, termination:r.termination??null,
   players:r.seats.map(s=>({name:s.name,ready:s.ready,online:online(s,t),...(hasCharacterOffers(r)?{character:s.character??null}:{})}))};
  if(hasCharacterOffers(r)&&!r.state&&!r.termination)out.characterOptions=[...characterOffer(r,seat)];
  const idle=readIdle(r.idle,t);
  if(idle?.warning)out.idle={seat:idle.seat,name:r.seats[idle.seat].name,seconds:Math.ceil((idle.expiresAt-t)/1000)};
  if(r.state!==null&&since!==r.revision)out.view=r.game.view(r.state,index);
  return out;
 };
 const makeSeat=(name,t)=>({name:nameOf(name),ticket:token(),ready:false,seen:t});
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
    const r={game,code,capacity,seats:[seat],state:null,revision:0,touched:t,idle:null};rooms.set(code,r);
    return {...project(r,seat,t),ticket:seat.ticket};
   }
   const r=lookup(m.code);
   if(r.game!==game)fail(400,'game','El codi correspon a un altre joc.');
   if(r.grouped||r.state!==null)fail(409,'started','La partida ja ha començat. Si hi jugaves, obre-la des del mateix navegador.');
   if(r.seats.length>=r.capacity)fail(409,'full','La sala és plena.');
   if(r.seats.some(s=>s.name.toLocaleLowerCase('ca')===seat.name.toLocaleLowerCase('ca')))fail(409,'name','Aquest sobrenom ja està ocupat a la sala.');
   r.seats.push(seat);r.touched=t;
   return {...project(r,seat,t),ticket:seat.ticket};
  }
  if(!['state','ready','start','act','leave','away','character','character-options'].includes(m.op))fail(400,'request','Acció desconeguda.');
  const r=lookup(m.code),seat=findSeat(r,m.ticket),index=r.seats.indexOf(seat);
  seat.seen=t;r.touched=t;
  expire(r,t);
  if(m.op==='state'){
   if(r.grouped&&!r.state&&!r.termination){
    seat.ready=true;
    if(r.seats.every(s=>s.ready&&online(s,t)))started(r,t);
   }
   return project(r,seat,t,m.since)
  }
  if(m.op==='character'||m.op==='character-options'){
   if(!hasCharacterOffers(r))fail(400,'game','Aquest joc no permet triar personatge.');
   if(r.state||r.termination)fail(409,'started','La tria de personatges ja està tancada.');
   if(m.op==='character-options')return project(r,seat,t);
   const key=m.character;
   if(key!==null&&!r.game.characterKeys.includes(key))fail(400,'character','Tria un personatge vàlid o deixa’l a l’atzar.');
   if(key!==null&&r.seats.some(other=>other!==seat&&other.character===key))fail(409,'character-taken','Algú ja ha reservat aquest personatge.');
   if(key!==null&&!characterOffer(r,seat).includes(key))fail(409,'character-not-offered','Aquest personatge no és entre les teves tres opcions.');
   seat.character=key;
   if(key!==null)for(const other of r.seats)if(other!==seat&&other.characterOffer?.includes(key))characterOffer(r,other);
   return project(r,seat,t);
  }
  if(m.op==='away'){seat.seen=null;return {ok:true}}
  if(m.op==='leave'){
   if(r.grouped||r.state)fail(409,'started','La plaça es conserva si tornes al menú durant la partida.');
   r.seats.splice(index,1);if(!r.seats.length)rooms.delete(r.code);return {ok:true};
  }
  if(m.op==='ready'){
   if(r.grouped||r.state||typeof m.ready!=='boolean')fail(409,'ready','La preparació ja està tancada.');
   seat.ready=m.ready;return project(r,seat,t);
  }
  if(m.op==='start'){
   if(r.grouped||r.state||index!==0)fail(403,'host','Només qui ha creat la sala pot començar.');
   if(r.seats.length<r.game.min||!r.seats.every(s=>s.ready&&s.seen!==null&&t-s.seen<ONLINE))fail(409,'ready','Calen prou jugadors connectats i preparats.');
   started(r,t);
   return project(r,seat,t);
  }
  if(r.termination)fail(409,'ended',r.termination.message);
  if(r.state===null||!isPlain(m.action))fail(409,'action','La jugada no és vàlida.');
  if(!Number.isSafeInteger(m.revision)||m.revision!==r.revision)fail(409,'old','El tauler ha canviat. Revisa la jugada.');
  // Reject invalid moves atomically, even when an engine mutates while validating.
  let next;
  try{next=r.game.act(structuredClone(r.state),index,m.action)}
  catch(e){fail(422,'move',typeof e?.message==='string'?e.message.slice(0,200):'Aquesta jugada no està permesa.')}
  if(!isPlain(next))fail(422,'move','Aquesta jugada no està permesa.');
  // Build the projection first: engine/render projection failure cannot commit a move.
  const idle=advanceIdle(r.idle,next,index,t);
  const projected=project({...r,state:next,idle,revision:r.revision+1},seat,t);
  r.state=next;r.idle=idle;r.revision++;
  if(finished(next))r.onEnd?.({});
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
 function provision(id,names,onEnd,t=now()){
  sweep(t);
  const game=games.get(id);
  if(!game||names.length<game.min||names.length>game.max)fail(400,'players','El nombre de jugadors no és vàlid.');
  if(rooms.size>=maxRooms)fail(503,'busy','Totes les sales de partida estan ocupades.');
  let code;do{code=randomBytes(5).toString('hex').toUpperCase()}while(rooms.has(code));
  // These seats cannot be joined by just guessing the match code.
  const seats=names.map(name=>({...makeSeat(name,t),seen:null}));
  rooms.set(code,{game,code,capacity:seats.length,seats,state:null,revision:0,touched:t,idle:null,grouped:true,onEnd});
  return {code,members:seats.map(s=>({code,ticket:s.ticket}))};
 }
 function closeGroupRound(code,message){
  const r=rooms.get(code);if(r?.grouped)endRoom(r,{type:'closed',message});
 }
 return {handle,dispatch,metadata,provision,closeGroupRound};
}
module.exports={makeRooms,ENDPOINT};
