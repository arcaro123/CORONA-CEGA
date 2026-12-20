/* Private cooperative rooms; authoritative state. */
module.exports=function islandService(I,random,now=()=>Date.now()){
 const rooms=new Map(), lifetime=6*60*60*1000;
 const send=(c,data)=>c.send({...data,kind:'island_'+data.kind});
 const error=(c,msg,code='invalid')=>send(c,{kind:'error',msg,code});
 const nickname=(v)=>typeof v==='string'?Array.from(v.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().replace(/\s+/gu,' ')).slice(0,20).join(''):'';
 const nameTaken=(r,name,i=-1)=>!!name&&r.seats.some((p,j)=>j!==i&&p.name&&p.name.toLocaleLowerCase()===name.toLocaleLowerCase());
const idleOwner=r=>{
 if(!r.grouped)return -1;
 if(!r.state)return r.seats.length?0:-1;
 if(r.state.status!=='playing')return -1;
 const disconnected=r.seats.findIndex(p=>!p.client);
 if(disconnected>=0)return disconnected;
 return r.state.rescue[0]??(r.seats.some((_,i)=>r.state.players[i]?.hand.length>5)?r.state.players.findIndex(p=>p.hand.length>5):r.state.turn);
};
function idleUpdate(r,acted=-1){
 const owner=idleOwner(r),key=owner<0?'':(r.state?'play:':'lobby:')+owner;
 if(key!==r.idleKey||owner>=0&&acted===owner){r.idleKey=key;r.idleAt=now();r.idleWarned=false}
 return owner;
}
function idleView(r,i){
 const owner=idleOwner(r);
 return owner<0?null:{seat:owner,yours:owner===i,connected:!!r.seats[owner]?.client,remaining:Math.max(0,120000-(now()-r.idleAt)),warning:!!r.idleWarned};
}
function idleTick(r){
 if(!r.state)return false;
 const owner=idleUpdate(r);
 if(owner<0)return false;
 const elapsed=now()-r.idleAt;
 if(elapsed>=120000){
  r.state.status='lost';
  r.state.reason=r.seats[owner]?.client?'L’expedició ha acabat per inactivitat.':'L’expedició ha acabat perquè un jugador no s’ha reconnectat.';
  r.state.eventSeq++;r.state.log.unshift(r.state.reason);
  r.version++;broadcast(r);return true;
 }
 if(elapsed>=90000&&!r.idleWarned){r.idleWarned=true;broadcast(r)}
 return false;
}
 function clean(){for(const [code,r] of rooms)if((idleTick(r),now()-r.last>lifetime)||(!r.state&&r.seats.every(p=>!p.client)&&now()-r.last>600000)){rooms.delete(code);for(const p of r.seats)if(p.client){p.client.island=null;error(p.client,'La sala ha caducat.','expired')}}}
 function detach(c){if(!c.island)return;const {r,i}=c.island;if(r.seats[i]?.client===c){r.seats[i].client=null;r.seats[i].ready=false;r.last=now();c.island=null;broadcast(r)}else c.island=null}
 function view(r,i){let state=null;if(r.state){const {deck,flood,floodDiscard,discard,rng,...visible}=r.state;state=visible}return {kind:'state',code:r.code,seat:i,count:r.count,difficulty:r.difficulty,host:i===0,version:r.version,match:r.match,idle:idleView(r,i),paused:!!r.state&&r.state.status==='playing'&&r.seats.some(p=>!p.client),seats:r.seats.map((p,j)=>({name:p.name||'Jugador '+(j+1),role:p.role,online:!!p.client,ready:!!p.ready})),state,chat:r.chat}}
 function broadcast(r){idleUpdate(r);r.seats.forEach((p,i)=>{if(p.client)send(p.client,view(r,i))})}
 function attach(c,r,i){if(c.island?.r!==r||c.island.i!==i)detach(c);const p=r.seats[i];if(p.client&&p.client!==c){p.client.island=null;error(p.client,'Sessió oberta en un altre dispositiu.','replaced')}p.client=c;c.island={r,i};r.last=now();send(c,{kind:'joined',code:r.code,seat:i,token:p.token});broadcast(r)}
 function receive(c,m){
  clean();if(!m||typeof m.kind!=='string')return error(c,'Petició invàlida.');
  if(m.kind==='island_ping')return send(c,{kind:'pong'});
  if(c.island&&['island_create','island_join'].includes(m.kind))return error(c,'Surt de la sala actual primer.');
  if(m.kind==='island_create'){
   if(rooms.size>=100)return error(c,'Servidor ple.');
   if(![2,3,4].includes(m.count)||![0,1,2,3].includes(m.difficulty))return error(c,'Configuració invàlida.');
   let code;do{code=random().slice(0,8).toUpperCase()}while(rooms.has(code));
   const r={code,count:m.count,difficulty:m.difficulty,seats:[{name:nickname(m.name),role:null,token:random(),client:null,ready:false}],state:null,chat:[],last:now(),version:0,match:0,grouped:m.grouped===true,idleKey:'',idleAt:now(),idleWarned:false};
   rooms.set(code,r);return attach(c,r,0);
  }
  if(m.kind==='island_join'||m.kind==='island_resume'){
   const r=rooms.get(typeof m.code==='string'?m.code.trim().toUpperCase():'');if(!r)return error(c,'Sala no trobada o caducada.','expired');
   if(m.kind==='island_resume'){const i=r.seats.findIndex(p=>p.token===m.token);if(i<0)return error(c,'Sessió no vàlida.','expired');return attach(c,r,i)}
   if(r.state||r.seats.length>=r.count)return error(c,'Sala plena o partida iniciada.');
   if(c.island?.r===r)return error(c,'Ja ets a aquesta sala.');
   const name=nickname(m.name);if(nameTaken(r,name))return error(c,'Aquest sobrenom ja està ocupat.');
   r.seats.push({name,role:null,token:random(),client:null,ready:false});return attach(c,r,r.seats.length-1)
  }
  if(m.kind==='island_leave'){
   const old=c.island;if(!old)return send(c,{kind:'left'});
   const {r,i}=old;c.island=null;r.seats[i].client=null;r.seats[i].ready=false;r.last=now();
   if(!r.state){r.seats.splice(i,1);r.chat=[];if(!r.seats.length)rooms.delete(r.code);else{r.seats.forEach((p,j)=>{if(p.client)p.client.island={r,i:j}});broadcast(r)}}
   else{if(r.state.status==='playing'){r.state.status='lost';r.state.reason='Un jugador ha abandonat l’expedició.';r.state.eventSeq++;r.state.log.unshift(r.state.reason);r.version++}r.seats[i].token=random();broadcast(r)}
   return send(c,{kind:'left'})
  }
  if(!c.island)return error(c,'Entra en una sala primer.');
  const {r,i}=c.island;if(r.seats[i]?.client!==c)return error(c,'Sessió no vàlida.');r.last=now();
  if(m.kind==='island_name'){const name=nickname(m.name);if(!name)return error(c,'Escriu un sobrenom.');if(nameTaken(r,name,i))return error(c,'Aquest sobrenom ja està ocupat.');r.seats[i].name=name;return broadcast(r)}
  if(m.kind==='island_role'){
   if(r.state||!Number.isInteger(m.role)||m.role<0||m.role>=I.roles.length||r.seats.some((p,j)=>j!==i&&p.role===m.role))return error(c,'Aquest explorador no està disponible.');
   r.seats[i].role=m.role;r.seats[i].ready=false;return broadcast(r)
  }
  if(m.kind==='island_ready'){if(r.state?.status==='playing'||r.seats[i].role===null)return error(c,'Tria explorador abans de preparar-te.');r.seats[i].ready=m.ready===true;return broadcast(r)}
  if(m.kind==='island_start'||m.kind==='island_rematch'){
   if(i!==0||(m.kind==='island_start'?!!r.state:!r.state||r.state.status==='playing')||r.seats.length!==r.count||r.seats.some(p=>!p.client||p.role===null||!p.ready))return error(c,'Tots els jugadors han d’estar connectats, amb explorador i preparats.');
   r.state=I.create(r.count,r.difficulty,Math.random,r.seats.map(p=>p.role));r.seats.forEach(p=>p.ready=false);r.match++;r.version++;idleUpdate(r,0);return broadcast(r)
  }
  if(m.kind==='island_chat'){
   const msg=typeof m.text==='string'?m.text.trim().slice(0,200):'';if(!msg)return;
   if(now()-(r.seats[i].lastChat||0)<700)return error(c,'Espera un moment abans d’enviar un altre missatge.');
   r.seats[i].lastChat=now();r.chat.push({i,name:r.seats[i].name||'Jugador '+(i+1),text:msg});r.chat=r.chat.slice(-60);return broadcast(r)
  }
  if(m.kind!=='island_action'||!r.state)return error(c,'Acció invàlida.');
  const s=r.state;if(r.seats.some(p=>!p.client))return error(c,'Partida en pausa: falta un company.','paused');if(m.version!==r.version)return error(c,'El tauler ha canviat. Torna a provar l’acció.');
  if(s.status!=='playing')return error(c,'Partida finalitzada.');
  let ok=false;const kind=m.action;
  if(kind==='rescue'&&s.rescue[0]===i&&Number.isInteger(m.id))ok=I.rescue(s,i,m.id);
  else if(kind==='discard'&&Number.isInteger(m.index))ok=I.discard(s,i,m.index);
  else if(kind==='special'&&Number.isInteger(m.id)&&['Sacs','Helicòpter'].includes(m.card))ok=I.special(s,i,m.card,m.id);
  else if(i===s.turn){
   if(kind==='end')ok=I.end(s);
   else if(kind==='escape')ok=I.escape(s);
   else if(kind==='collect')ok=I.act(s,kind);
   else if(['move','shore','fly','navigate','give'].includes(kind)&&Number.isInteger(m.id))ok=I.act(s,kind,m.id,m.extra);
  }
  if(!ok)return error(c,'Acció no permesa en aquest moment.');
  I.advance(s);r.version++;idleUpdate(r,i);broadcast(r);
 }
 return {receive,disconnect:detach,tick:clean};
};