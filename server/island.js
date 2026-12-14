/* Private cooperative rooms; authoritative state. */
module.exports=function islandService(I,random,now=()=>Date.now()){
 const rooms=new Map(), lifetime=6*60*60*1000;
 const send=(c,data)=>c.send({...data,kind:'island_'+data.kind});
 const error=(c,msg)=>send(c,{kind:'error',msg});
 function clean(){for(const [code,r] of rooms)if(now()-r.last>lifetime||(!r.state&&r.seats.every(p=>!p.client)&&now()-r.last>600000)){rooms.delete(code);for(const p of r.seats)if(p.client){p.client.island=null;error(p.client,'La sala ha caducat.')}}}
 function detach(c){if(!c.island)return;const {r,i}=c.island;if(r.seats[i]?.client===c){r.seats[i].client=null;r.last=now();c.island=null;broadcast(r)}else c.island=null}
 function view(r,i){let state=null;if(r.state){const {deck,flood,floodDiscard,discard,rng,...visible}=r.state;state=visible}return {kind:'state',code:r.code,seat:i,count:r.count,difficulty:r.difficulty,host:i===0,version:r.version,seats:r.seats.map(p=>({role:p.role,online:!!p.client})),state,chat:r.chat}}
 function broadcast(r){r.seats.forEach((p,i)=>{if(p.client)send(p.client,view(r,i))})}
 function attach(c,r,i){detach(c);const p=r.seats[i];if(p.client&&p.client!==c){p.client.island=null;error(p.client,'Sessió oberta en un altre dispositiu.')}p.client=c;c.island={r,i};r.last=now();send(c,{kind:'joined',code:r.code,seat:i,token:p.token});broadcast(r)}
 function receive(c,m){
  clean();if(!m||typeof m.kind!=='string')return error(c,'Petició invàlida.');
  if(m.kind==='island_create'){
   if(rooms.size>=100)return error(c,'Servidor ple.');
   if(![2,3,4].includes(m.count)||![0,1,2,3].includes(m.difficulty))return error(c,'Configuració invàlida.');
   let code;do{code=random().slice(0,8).toUpperCase()}while(rooms.has(code));
   const r={code,count:m.count,difficulty:m.difficulty,seats:[{role:null,token:random(),client:null}],state:null,chat:[],last:now(),version:0};
   rooms.set(code,r);return attach(c,r,0);
  }
  if(m.kind==='island_join'||m.kind==='island_resume'){
   const r=rooms.get(typeof m.code==='string'?m.code.trim().toUpperCase():'');if(!r)return error(c,'Sala no trobada o caducada.');
   if(m.kind==='island_resume'){const i=r.seats.findIndex(p=>p.token===m.token);if(i<0)return error(c,'Sessió no vàlida.');return attach(c,r,i)}
   if(r.state||r.seats.length>=r.count)return error(c,'Sala plena o partida iniciada.');
   if(c.island?.r===r)return error(c,'Ja ets a aquesta sala.');
   r.seats.push({role:null,token:random(),client:null});return attach(c,r,r.seats.length-1)
  }
  if(m.kind==='island_leave'){const old=c.island;detach(c);if(old&&!old.r.state&&old.i===old.r.seats.length-1&&old.i!==0){old.r.seats.pop();broadcast(old.r)}return send(c,{kind:'left'})}
  if(!c.island)return error(c,'Entra en una sala primer.');
  const {r,i}=c.island;if(r.seats[i]?.client!==c)return error(c,'Sessió no vàlida.');r.last=now();
  if(m.kind==='island_role'){
   if(r.state||!Number.isInteger(m.role)||m.role<0||m.role>=I.roles.length||r.seats.some((p,j)=>j!==i&&p.role===m.role))return error(c,'Aquest explorador no està disponible.');
   r.seats[i].role=m.role;return broadcast(r)
  }
  if(m.kind==='island_start'){
   if(i!==0||r.state||r.seats.length!==r.count||r.seats.some(p=>!p.client||p.role===null))return error(c,'Cal que tots els jugadors estiguin connectats i triïn explorador.');
   r.state=I.create(r.count,r.difficulty,Math.random,r.seats.map(p=>p.role));r.version++;return broadcast(r)
  }
  if(m.kind==='island_chat'){
   const msg=typeof m.text==='string'?m.text.trim().slice(0,200):'';if(!msg)return;
   if(now()-(r.seats[i].lastChat||0)<700)return error(c,'Espera un moment abans d’enviar un altre missatge.');
   r.seats[i].lastChat=now();r.chat.push({i,text:msg});r.chat=r.chat.slice(-60);return broadcast(r)
  }
  if(m.kind!=='island_action'||!r.state)return error(c,'Acció invàlida.');
  const s=r.state;if(m.version!==r.version)return error(c,'El tauler ha canviat. Torna a provar l’acció.');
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
  I.advance(s);r.version++;broadcast(r);
 }
 return {receive,disconnect:detach,tick:clean};
};