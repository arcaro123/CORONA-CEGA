'use strict';
const {randomBytes}=require('node:crypto');
const ENDPOINT='/polirol/group/v1';
const CATALOG=[
 {id:'catan',title:'Catan',min:2,max:6,href:'corona/catan.html'},
 {id:'kronos',title:'Kronos',min:2,max:2,href:'corona/'},
 {id:'illa',title:'L’Illa Prohibida',min:2,max:4,href:'illa-prohibida/'},
 {id:'selva',title:'La Selva Prohibida',min:2,max:5,href:'selva-prohibida/'},
 {id:'bang',title:'BANG!',min:4,max:7,href:'games/bang.html',managed:true},
 {id:'carcassonne',title:'Carcassonne',min:2,max:5,href:'games/carcassonne.html',managed:true},
 {id:'risk',title:'Risk',min:3,max:6,href:'games/risk.html',managed:true}
];
const plain=x=>x&&Object.getPrototypeOf(x)===Object.prototype;
const fail=(status,code,message)=>{throw Object.assign(new Error(message),{status,code})};
const names=s=>{
 if(typeof s!=='string')fail(400,'name','Escriu un sobrenom de fins a 16 caràcters.');
 const n=s.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().replace(/\s+/gu,' ');
 if(!n||Array.from(n).length>16)fail(400,'name','Escriu un sobrenom de fins a 16 caràcters.');
 return n;
};
const showGames=CATALOG.map(({managed,...g})=>g);
function makeGroups(rooms,{now=Date.now,maxGroups=200,allowLocal=process.env.POLIROL_ALLOW_LOCAL==='1'}={}){
 const groups=new Map(),limit=new Map();
 const ttl=12*60*60*1000;
 const online=(p,t)=>t-p.seen<25000;
 function sweep(t){
  for(const [code,g] of groups)if(t-g.touched>ttl){if(g.match?.status==='playing'&&g.match.nativeRun)rooms.closeGroupRound(g.match.nativeRun.code,'La sala de grup ha caducat.');groups.delete(code)}
  for(const [ip,q] of limit)if(t-q.time>=60000)limit.delete(ip);
 }
 function quota(ip,t){
  if(limit.size>2500&&!limit.has(ip))fail(429,'busy','Torna-ho a provar d’aquí a un minut.');
  let q=limit.get(ip);if(!q){q={n:0,time:t};limit.set(ip,q)}
  if(++q.n>45)fail(429,'busy','Massa intents d’entrada. Espera un minut.');
 }
 function lookup(code){
  if(typeof code!=='string'||!/^[A-F0-9]{10}$/.test(code))fail(400,'code','El codi de la sala té deu caràcters.');
  const g=groups.get(code);if(!g)fail(404,'missing','Aquesta sala no existeix o ha caducat.');
  return g;
 }
 function getSeat(g,ticket){
  if(typeof ticket!=='string'||!/^[A-Za-z0-9_-]{32}$/.test(ticket))fail(401,'ticket','No s’ha pogut recuperar la teva plaça.');
  const p=g.seats.find(x=>x.ticket===ticket);
  if(!p)fail(401,'ticket','No s’ha pogut recuperar la teva plaça.');
  return p;
 }
 function newSeat(name,id,t){return {name:names(name),seat:id,ticket:randomBytes(24).toString('base64url'),seen:t}}
 function project(g,p,t){
  const out={ok:true,code:g.code,host:p===g.seats[0],seat:p.seat,name:p.name,players:g.seats.map(s=>({seat:s.seat,name:s.name,online:online(s,t)})),games:showGames,match:null};
  if(g.match){
   const m=g.match,i=m.cohort.indexOf(p.seat);
   const privateTicket=m.nativeRun?.members[i]??null;
   out.match={id:m.id,game:m.game.id,status:m.status,nativeCode:!m.game.managed&&i>=0?m.nativeCode:null,
    joined:i>=0,launcher:p.seat===m.launcher,count:m.cohort.length,message:m.message,
    roomTicket:i>=0&&m.status==='playing'?privateTicket:null};
  }
  return out;
 }
 function end(g,expected,event={}){
  const m=g.match;
  if(!m||m.id!==expected||m.status!=='playing')return;
  m.status='ended';
  if(Number.isInteger(event.seat)&&event.seat>=0&&event.seat<m.cohort.length){
   const name=g.seats.find(p=>p.seat===m.cohort[event.seat])?.name??'Un jugador';
   m.message=name+' ha quedat fora per inactivitat. Podeu triar una altra partida.';
  }else m.message=event.message||'La partida ha acabat. Podeu triar un altre joc.';
 }
 function dispatch(m,ip,t=now()){
  if(!plain(m)||typeof m.op!=='string')fail(400,'request','La petició no és vàlida.');
  sweep(t);
  if(m.op==='create'||m.op==='join'){
   quota(ip,t);
   if(m.op==='create'){
    if(groups.size>=maxGroups)fail(503,'busy','El servidor té totes les sales ocupades.');
    let code;do{code=randomBytes(5).toString('hex').toUpperCase()}while(groups.has(code));
    const p=newSeat(m.name,0,t),g={code,seats:[p],next:1,match:null,touched:t};groups.set(code,g);
    return {...project(g,p,t),ticket:p.ticket};
   }
   const g=lookup(m.code),p=newSeat(m.name,g.next,t);
   if(g.seats.length>=7)fail(409,'full','La sala de grup ja té set persones.');
   if(g.seats.some(s=>s.name.toLocaleLowerCase('ca')===p.name.toLocaleLowerCase('ca')))fail(409,'name','Aquest sobrenom ja està ocupat a la sala.');
   g.next++;g.seats.push(p);g.touched=t;
   return {...project(g,p,t),ticket:p.ticket};
  }
  const g=lookup(m.code),p=getSeat(g,m.ticket),host=p===g.seats[0],old=g.match;
  p.seen=t;g.touched=t;
  if(m.op==='state')return project(g,p,t);
  if(m.op==='leave'){
   if(old?.status==='playing'&&old.launcher===p.seat&&!old.nativeCode&&!old.nativeRun)end(g,old.id,{message:'L’amfitrió de la partida ha sortit abans d’obrir-la.'});
   g.seats=g.seats.filter(s=>s!==p);
   if(!g.seats.length){if(old?.nativeRun)rooms.closeGroupRound(old.nativeRun.code,'La sala de grup ha quedat buida.');groups.delete(g.code)}
   return {ok:true};
  }
  if(m.op==='launch'){
   if(!host)fail(403,'host','Només qui porta la sala pot obrir una partida.');
   if(old?.status==='playing')fail(409,'active','Ja hi ha una partida en curs.');
   const game=CATALOG.find(x=>x.id===m.game);if(!game)fail(400,'game','Aquest joc no és al catàleg.');
   const available=g.seats.filter(s=>online(s,t));
   const picked=m.seats===undefined?available.map(s=>s.seat):m.seats;
   if(!Array.isArray(picked)||new Set(picked).size!==picked.length||!picked.every(x=>Number.isSafeInteger(x)&&available.some(s=>s.seat===x))||picked.length<game.min||picked.length>game.max)
    fail(409,'players','Tria entre '+game.min+' i '+game.max+' jugadors connectats.');
   const cohort=g.seats.filter(s=>picked.includes(s.seat));
   const id=randomBytes(8).toString('hex'),match={id,game,cohort:cohort.map(s=>s.seat),launcher:cohort[0].seat,status:'playing',nativeCode:null,nativeRun:null,message:''};
   if(game.managed)match.nativeRun=rooms.provision(game.id,cohort.map(s=>s.name),event=>end(g,id,event),t);
   g.match=match;return project(g,p,t);
  }
  if(!old||m.matchId!==old.id)fail(409,'round','Aquesta partida ja no és l’actual.');
  if(m.op==='cancel'){
   if(!host)fail(403,'host','Només qui porta la sala pot tancar la partida.');
   if(old.status==='playing'){
    const message='L’amfitrió ha tancat la partida. El grup continua a la sala.';
    if(old.nativeRun)rooms.closeGroupRound(old.nativeRun.code,message);
    end(g,old.id,{message});
   }
   return project(g,p,t);
  }
  if(!old.cohort.includes(p.seat))fail(403,'seat','No tens plaça en aquesta partida.');
  if(m.op==='publish'){
   if(old.game.managed||old.launcher!==p.seat||old.status!=='playing')fail(403,'host','No pots compartir el codi d’aquesta partida.');
   if(typeof m.nativeCode!=='string'||!/^[A-F0-9]{6,12}$/.test(m.nativeCode))fail(400,'code','El codi de partida no és vàlid.');
   if(old.nativeCode&&old.nativeCode!==m.nativeCode)fail(409,'round','Aquesta partida ja té un codi.');
   old.nativeCode=m.nativeCode;return project(g,p,t);
  }
  if(m.op==='finish'){
   // Managed games end via their server; legacy engines report their native result through a cohort client.
   if(!old.game.managed&&old.nativeCode)end(g,old.id,{message:m.reason==='idle'?'Hi ha hagut una baixa per inactivitat. El grup continua a la sala.':undefined});
   return project(g,p,t);
  }
  fail(400,'request','Acció desconeguda.');
 }
 function handle(req,res,path){
  if(path!==ENDPOINT)return false;
  const origin=req.headers.origin;
  const h={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',vary:'Origin'};
  const reply=(status,data)=>{if(!res.writableEnded&&!res.destroyed){res.writeHead(status,h);res.end(data===undefined?undefined:JSON.stringify(data))}};
  if(origin&&origin!=='https://arcaro123.github.io'&&!(allowLocal&&/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(origin))){reply(403,{ok:false,code:'origin',message:'Origen no autoritzat.'});return true}
  if(origin){h['access-control-allow-origin']=origin;h['access-control-allow-methods']='GET, POST, OPTIONS';h['access-control-allow-headers']='Content-Type';h['access-control-max-age']='600'}
  if(req.method==='GET'){reply(200,{ok:true,games:showGames});return true}
  if(req.method==='OPTIONS'){reply(204);return true}
  if(req.method!=='POST'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')){reply(400,{ok:false,code:'request',message:'Cal una petició JSON.'});return true}
  let size=0,chunks=[];
  req.on('data',c=>{size+=c.length;if(size<=4096)chunks.push(c);else{chunks=[];reply(413,{ok:false,code:'body',message:'Petició massa gran.'})}});
  req.on('error',()=>reply(400,{ok:false,code:'body',message:'No s’ha pogut llegir la petició.'}));
  req.on('end',()=>{
   if(res.writableEnded||size>4096)return;
   let m;try{m=JSON.parse(Buffer.concat(chunks).toString())}catch{reply(400,{ok:false,code:'json',message:'JSON invàlid.'});return}
   try{reply(200,dispatch(m,req.socket.remoteAddress||'unknown'))}
   catch(e){reply(e?.status||500,{ok:false,code:e?.code||'server',message:e?.status?e.message:'No s’ha pogut completar l’acció.'})}
  });
  return true;
 }
 return {handle,dispatch};
}
module.exports={makeGroups,CATALOG,ENDPOINT};
