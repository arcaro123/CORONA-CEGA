/* Private, authoritative cooperative jungle rooms. */
module.exports=function jungleService(J,random,now=()=>Date.now()){
const rooms=new Map(),lifetime=6*3600000,visible=new Set(['start','explore','good','draw','danger','threat','slide','win','loss']);
const send=(c,m)=>c.send({...m,kind:'jungle_'+m.kind}),err=(c,msg,code='invalid')=>send(c,{kind:'error',msg,code});
const name=v=>typeof v==='string'?Array.from(v.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().replace(/\s+/g,' ')).slice(0,20).join(''):'';
const latest=r=>r.state?.log.find(e=>visible.has(e.type))?.seq||0;
const awaiting=r=>r.state?r.seats.map((p,i)=>p.ack<latest(r)?i:-1).filter(i=>i>=0):[];
function view(r,i){let state=null;if(r.state){const {deck,discard,rng,gearDeck,...rest}=r.state;state={...rest,gearDeck:Array(gearDeck.length).fill(null)}}return {kind:'state',code:r.code,seat:i,count:r.count,difficulty:r.difficulty,version:r.version,match:r.match,idle:idleView(r,i),paused:r.seats.some(p=>!p.client),waiting:awaiting(r),ack:r.seats[i].ack,seats:r.seats.map((p,j)=>({name:p.name||'Jugador '+(j+1),role:p.role,ready:p.ready,online:!!p.client})),state,chat:r.chat}}
function broadcast(r){idleUpdate(r);r.seats.forEach((p,i)=>{if(p.client)send(p.client,view(r,i))})}
const idleOwner=r=>{
 if(!r.grouped)return -1;
 if(!r.state)return r.seats.length?0:-1;
 if(r.state.status!=='playing')return -1;
 const disconnected=r.seats.findIndex(p=>!p.client);
 if(disconnected>=0)return disconnected;
 return awaiting(r)[0]??r.state.rescue[0]?.player??r.state.turn;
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
  r.state.log.unshift({seq:++r.state.seq,type:'loss',msg:r.state.reason});
  r.version++;broadcast(r);return true;
 }
 if(elapsed>=90000&&!r.idleWarned){r.idleWarned=true;broadcast(r)}
 return false;
}
function clean(){for(const [k,r] of rooms)if((idleTick(r),now()-r.last>lifetime)||(!r.state&&r.seats.every(p=>!p.client)&&now()-r.last>600000)){rooms.delete(k);for(const p of r.seats)if(p.client){p.client.jungle=null;err(p.client,'La sala ha caducat.','expired')}}}
function detach(c){const x=c.jungle;if(!x)return;c.jungle=null;const {r,i}=x;if(r.seats[i]?.client!==c)return;r.seats[i].client=null;r.last=now();broadcast(r)}
function attach(c,r,i){if(c.jungle?.r!==r||c.jungle.i!==i)detach(c);const p=r.seats[i];if(p.client&&p.client!==c){p.client.jungle=null;err(p.client,'Sessió oberta en un altre dispositiu.','replaced')}p.client=c;c.jungle={r,i};r.last=now();send(c,{kind:'joined',code:r.code,seat:i,token:p.token});broadcast(r)}
const seat=(v)=>({name:name(v),role:null,token:random(),client:null,ready:false,ack:0,lastChat:0});
function receive(c,m){clean();if(!m||typeof m.kind!=='string')return err(c,'Petició invàlida.');
if(m.kind==='jungle_ping')return send(c,{kind:'pong'});
if(m.kind==='jungle_create'){if(c.jungle)return err(c,'Surt de la sala actual primer.');if(rooms.size>=100)return err(c,'Servidor ple.');if(![2,3,4,5].includes(m.count)||![0,1,2,3].includes(m.difficulty))return err(c,'Configuració invàlida.');let code;do{code=random().slice(0,8).toUpperCase()}while(rooms.has(code));const r={code,count:m.count,difficulty:m.difficulty,seats:[seat(m.name)],state:null,chat:[],last:now(),version:0,match:0,grouped:m.grouped===true,idleKey:'',idleAt:now(),idleWarned:false};rooms.set(code,r);return attach(c,r,0)}
if(m.kind==='jungle_join'||m.kind==='jungle_resume'){const r=rooms.get(typeof m.code==='string'?m.code.trim().toUpperCase():'');if(!r)return err(c,'Sala no trobada o caducada.','expired');if(m.kind==='jungle_resume'){const i=r.seats.findIndex(p=>p.token===m.token);if(i<0)return err(c,'Sessió no vàlida.','expired');return attach(c,r,i)}if(c.jungle)return err(c,'Surt de la sala actual primer.');if(r.state||r.seats.length>=r.count)return err(c,'Sala plena o partida iniciada.');const n=name(m.name);if(n&&r.seats.some(p=>p.name.toLowerCase()===n.toLowerCase()))return err(c,'Aquest nom ja està ocupat.');r.seats.push(seat(n));return attach(c,r,r.seats.length-1)}
if(!c.jungle)return err(c,'Entra en una sala primer.');const {r,i}=c.jungle,p=r.seats[i];if(p?.client!==c)return err(c,'Sessió no vàlida.');r.last=now();
if(m.kind==='jungle_leave'){c.jungle=null;p.client=null;if(!r.state){r.seats.splice(i,1);if(!r.seats.length)rooms.delete(r.code);else{r.seats.forEach((p,j)=>{if(p.client)p.client.jungle={r,i:j}});broadcast(r)}}else{if(r.state.status==='playing'){r.state.status='lost';r.state.reason='Un jugador ha abandonat l’expedició.';r.state.log.unshift({seq:++r.state.seq,type:'loss',msg:r.state.reason});r.version++}p.token=random();broadcast(r)}return send(c,{kind:'left'})}
if(m.kind==='jungle_role'){if(r.state||!Number.isInteger(m.role)||!J.roles[m.role]||r.seats.some((q,j)=>j!==i&&q.role===m.role))return err(c,'Aquest explorador no està disponible.');p.role=m.role;p.ready=false;return broadcast(r)}
if(m.kind==='jungle_ready'){if(r.state?.status==='playing'||p.role===null)return err(c,'Tria explorador primer.');p.ready=m.ready===true;return broadcast(r)}
if(m.kind==='jungle_start'||m.kind==='jungle_rematch'){if(i!==0||(m.kind==='jungle_start'?!!r.state:!r.state||r.state.status==='playing')||r.seats.length!==r.count||r.seats.some(q=>!q.client||q.role===null||!q.ready))return err(c,'Tots els jugadors han d’estar connectats i preparats.');r.state=J.create(r.seats.map(q=>q.role),r.difficulty);r.seats.forEach(q=>{q.ready=false;q.ack=0});r.match++;r.version++;idleUpdate(r,0);return broadcast(r)}
if(m.kind==='jungle_chat'){const text=typeof m.text==='string'?m.text.trim().slice(0,160):'';if(!text)return;if(p.lastChat&&now()-p.lastChat<700)return err(c,'Espera un moment abans d’enviar un altre missatge.');p.lastChat=now();r.chat.push({i,name:p.name||'Jugador '+(i+1),text});r.chat=r.chat.slice(-60);return broadcast(r)}
if(!r.state)return err(c,'La partida encara no ha començat.');const s=r.state;
if(m.kind==='jungle_ack'){const next=s.log.filter(e=>visible.has(e.type)&&e.seq>p.ack).at(-1);if(!next||m.seq!==next.seq||m.match!==r.match)return err(c,'Avís no vàlid.');p.ack=next.seq;idleUpdate(r,i);return broadcast(r)}
if(m.kind!=='jungle_action')return err(c,'Acció invàlida.');if(s.status!=='playing'||r.seats.some(q=>!q.client)||awaiting(r).length)return err(c,'Partida en pausa: falten confirmacions o companys.','paused');if(m.version!==r.version||m.match!==r.match)return err(c,'El tauler ha canviat.','stale');
let ok=false;const k=m.action,id=m.id,extra=m.extra,integer=Number.isInteger;
if(k==='rescue'&&s.rescue[0]?.player===i&&integer(id))ok=J.rescue(s,id);
else if(!s.rescue.length&&k==='use'&&integer(m.index))ok=J.use(s,m.index,m.target,i,m.companion??null);
else if(!s.rescue.length&&k==='share'&&integer(m.index)&&integer(m.recipient))ok=J.share(s,i,m.index,m.recipient);
else if(i===s.turn&&!s.rescue.length){if(k==='end')ok=J.end(s);else if(k==='escape')ok=J.act(s,k);else if(['move','explore','fly','destroy','heal'].includes(k)&&integer(id))ok=J.act(s,k,id);else if(['slide','push'].includes(k)&&integer(id)&&integer(extra))ok=J.act(s,k,id,extra);else if(k==='clear'&&(id===null||id===undefined||integer(id))&&typeof extra==='string')ok=J.act(s,k,id,extra)}
if(!ok)return err(c,'Acció no permesa.');r.version++;idleUpdate(r,i);broadcast(r)
}
return {receive,disconnect:detach,tick:clean};
};
