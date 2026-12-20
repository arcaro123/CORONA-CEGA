"use strict";
const island=require("../catan-engine.js");
function service(E=island(),random,now=()=>Date.now()){
 const rooms=new Map(), clients=new Set();
 const IDLE_LIMIT=120000, IDLE_WARNING=30000;
 function idleState(r,i,at=now()){
  const clock=r.idle?.get(i);
  if(!clock)return null;
  return {remainingMs:Math.max(0,clock.deadline===null?clock.remaining:clock.deadline-at),paused:clock.deadline===null};
 }
 function refreshIdle(r,inform=false){
  if(!r.started||!r.g)return;
  r.idle??=new Map();
  const at=now(),g=r.g;
  const actors=g.winner!==null?[]:g.phase==="discard"?g.discards.flatMap((n,i)=>n>0&&r.seats[i]?.client?[i]:[]):r.seats[g.turn]?.client?[g.turn]:[];
  const pause=!!r.offer||at<r.nextAt;
  for(const [i] of r.idle)if(!actors.includes(i)){r.idle.delete(i);if(inform)send(r.seats[i]?.client,{kind:"idle",idle:null})}
  for(const i of actors){
   let c=r.idle.get(i),changed=false;
   if(!c){c={remaining:IDLE_LIMIT,deadline:pause?null:at+IDLE_LIMIT,warned:false};r.idle.set(i,c);changed=true}
   else if(pause&&c.deadline!==null){c.remaining=Math.max(0,c.deadline-at);c.deadline=null;changed=true}
   else if(!pause&&c.deadline===null){c.deadline=at+c.remaining;changed=true}
   const warn=c.deadline!==null&&c.deadline-at<=IDLE_WARNING&&!c.warned;
   if(warn)c.warned=true;
   if(inform&&(changed||warn))send(r.seats[i]?.client,{kind:"idle",idle:idleState(r,i,at)});
  }
 }
 function touchTurn(r,i){r.idle?.delete(i)}
 function expireIdle(r){
  const at=now();
  for(const [i,c] of r.idle||[]){
   if(c.deadline===null||c.deadline>at)continue;
   const player=r.seats[i]?.client;if(!player)continue;
   const name=r.seats[i].name;
   r.E.note(r.g,name+" ha perdut la plaça per inactivitat. La IA la substitueix.");
   send(player,{kind:"idle_forfeit",msg:"Has perdut la plaça després de 2 minuts d’inactivitat. La IA continuarà per tu."});
   touchTurn(r,i);r.rev++;detach(player,true);
  }
 }
 const send=(c,m)=>{if(c) c.send({...m,kind:"catan_"+m.kind})};
 const error=(c,msg)=>send(c,{kind:"error",msg});
 const seats=r=>r.seats.map(s=>s?{human:true,connected:!!s.client,name:s.name}:null);
 function state(r,c){
  let g=JSON.parse(JSON.stringify(r.g)),p=c.seat;g.intents??=r.seats.map(()=>null);for(let i=0;i<r.seats.length;i++)if(!r.seats[i])g.intents[i]=r.E.botIntent(r.g,i);
  g.deck=Array(g.deck.length).fill(null);
  g.players=g.players.map((x,i)=>i===p?x:{res:r.E.R.map((_,j)=>j?0:x.res.reduce((a,b)=>a+b,0)),vp:g.winner===null?0:x.vp,knights:x.knights,dev:[],newDev:[],played:x.played,cardCount:x.dev.length+x.newDev.length,...(r.E.mode==="cities"?{improvements:x.improvements,defender:x.defender,progress:[],progressCount:x.progress.length}:{}),...(r.E.mode==="traders"?{wagon:x.wagon,loaded:x.loaded,origin:x.origin,deliveries:x.deliveries,fish:x.fish,gold:x.gold,wagonMoved:x.wagonMoved}:{} )});if(g.progressDecks)g.progressDecks=g.progressDecks.map(d=>Array(d.length).fill(null));
  if(g.lastRoll?.total===7){g.lastRoll.discardTotals=g.lastRoll.delta.map(a=>-a.reduce((n,x)=>n+x,0));g.lastRoll.delta=g.lastRoll.delta.map((a,i)=>i===p?a:r.E.R.map(()=>0))}
  send(c,{kind:"state",code:r.code,side:p,g,seats:seats(r),host:r.host,rev:r.rev,rollSeq:r.rollSeq,matchNo:r.matchNo,locked:now()<r.nextAt,rematch:[...r.rematch||[]],offer:r.offer?{...r.offer}:null,idle:idleState(r,p)})
 }
 function broadcast(r){refreshIdle(r);for(let s of r.seats)if(s?.client)state(r,s.client)}
 function lobby(r){for(let s of r.seats)if(s?.client)send(s.client,{kind:"lobby",code:r.code,side:s.client.seat,host:r.host,seats:seats(r),level:r.level,mode:r.E.mode})}
 function detach(c,explicit=false){clients.delete(c);let r=c.room;if(!r)return;let i=c.seat,s=r.seats[i];c.room=null;c.seat=null;if(!s||s.client!==c)return;
  if(explicit||!r.started){r.seats[i]=null}else{s.client=null;s.until=now()+60000}
  touchTurn(r,i);r.rematch?.delete(i);if(r.offer&&(r.offer.from===i||r.offer.to===i)){r.offer=null;r.rev++}
  if(!r.seats[r.host]?.client)r.host=r.seats.findIndex(s=>s?.client);
  if(!r.seats.some(Boolean)){rooms.delete(r.code);return}if(r.started){applyNames(r);maybeRematch(r);broadcast(r)}else lobby(r)
 }
 function attach(c,r,i,token,name){c.room=r;c.seat=i;r.seats[i]={client:c,token,until:0,name:r.E.cleanName(name)||r.E.names[i]};clients.add(c)}
 function applyNames(r){if(r.g)r.g.names=r.seats.map((s,i)=>s?.name||r.E.names[i])}
 function create(c,token,level,name,count,mode){if(rooms.size>=60)return error(c,"Servidor ple.");detach(c,true);let code;do{code=random().slice(0,8).toUpperCase()}while(rooms.has(code));let N=[4,5,6].includes(count)?count:4;let r={E:N===4&&!["seafarers","cities","traders"].includes(mode)?E:island(Math.random,N,mode),code,host:0,seats:Array(N).fill(null),started:false,g:null,rev:0,rollSeq:0,nextAt:0,offer:null,rematch:new Set(),matchNo:1,level:E.difficulty(level)};rooms.set(code,r);attach(c,r,0,token,name);lobby(r)}
 function join(c,m,token){let r=rooms.get(String(m.code||"").trim().toUpperCase());if(!r)return error(c,"Sala no disponible.");let prior=r.seats.findIndex(s=>s?.token===token);if(prior>=0){let s=r.seats[prior];if(s.client&&s.client!==c)return error(c,"Aquesta sessió encara està connectada.");if(c.room&&c.room!==r)detach(c,true);attach(c,r,prior,token,s.name);if(r.host<0)r.host=prior;if(r.started)broadcast(r);else lobby(r);return}
  if(r.started)return error(c,"La partida ja ha començat.");let i=r.seats.indexOf(null);if(i<0)return error(c,"Sala plena.");detach(c,true);attach(c,r,i,token,m.name);lobby(r)}
 const int=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
 function argsOk(a,E){if(!a||!Array.isArray(a.args))return false;let x=a.args;switch(a.name){
 case "openingRoll":case "roll":case "end":return x.length===0;
 case "openingChoose":return x.length===1&&["first","last"].includes(x[0]);
 case "setupTown":case "moveRobber":return x.length===1&&int(x[0],a.name==="moveRobber"?E.tiles.length:E.vertices.length);
 case "setupRoad":case "freeRoad":return (x.length===1||x.length===2&&["road","ship"].includes(x[1])&&(x[1]==="road"||E.mode==="seafarers"))&&int(x[0],E.edges.length);
 case "moveShip":return E.mode==="seafarers"&&x.length===2&&x.every(v=>int(v,E.edges.length));
 case "build":return x.length===2&&Object.hasOwn(E.costs,x[0])&&int(x[1],["road","ship"].includes(x[0])?E.edges.length:x[0]==="card"?1:E.vertices.length);
 case "activate":case "promote":case "chase":return E.mode==="cities"&&x.length===1&&int(x[0],E.vertices.length);
 case "moveGuard":return E.mode==="cities"&&x.length===2&&x.every(v=>int(v,E.vertices.length));
 case "improve":return E.mode==="cities"&&x.length===1&&int(x[0],3);
 case "playProgress":return E.mode==="cities"&&x.length===2&&Object.hasOwn(E.progressNames,x[0])&&int(x[1],E.R.length);
 case "bridge":case "caravan":return E.mode==="traders"&&x.length===1&&int(x[0],E.edges.length);
 case "moveWagon":return E.mode==="traders"&&x.length===1&&int(x[0],E.vertices.length);
 case "fishTrade":case "goldTrade":return E.mode==="traders"&&x.length===1&&int(x[0],5);
 case "trade":return x.length===2&&x.every(v=>int(v,E.R.length));
 case "playDev":return x.length===3&&["knight","plenty","monopoly","roads"].includes(x[0])&&int(x[1],5)&&int(x[2],5);
 case "offer":return x.length===5&&int(x[0],E.N)&&int(x[1],E.R.length)&&int(x[2],E.R.length)&&x[3]>=1&&x[3]<=3&&Number.isInteger(x[3])&&Number.isInteger(x[4])&&x[4]>=1&&x[4]<=3;
 default:return false}}
 function action(r,c,m){if(m.rev!==r.rev)return error(c,"La partida ha canviat. Torna-ho a provar.");if(now()<r.nextAt)return error(c,"Espera que acabi la tirada.");if(r.offer)return error(c,"Hi ha una oferta pendent.");if(r.g.winner!==null||r.g.turn!==c.seat)return error(c,"No és el teu torn.");let a=m.action;if(!argsOk(a,r.E))return error(c,"Acció invàlida.");let wasRoll=["roll","openingRoll"].includes(r.g.phase);
  if(a.name==="offer"){let [q,f,t,n,k]=a.args,p=c.seat;if(q===p||f===t||r.g.pairedPrimary!=null||r.g.phase!=="action"||r.g.players[p].res[f]<n)return error(c,"Oferta no disponible.");if(r.seats[q]?.client){touchTurn(r,p);r.offer={from:p,to:q,give:f,take:t,n,m:k,until:now()+30000};r.rev++;broadcast(r);return}if(r.seats[q])return error(c,"El rival està desconnectat.")}
  if(!r.E[a.name](r.g,...a.args))return error(c,"Acció no disponible o oferta rebutjada.");touchTurn(r,c.seat);r.rev++;if(wasRoll){r.rollSeq++;r.nextAt=now()+1400}else r.nextAt=now();broadcast(r)
 }
 function answer(r,c,m){let o=r.offer;if(!o||o.to!==c.seat||m.rev!==r.rev)return error(c,"Oferta no disponible.");let g=r.g,p=g.players[o.from],q=g.players[o.to];if(m.accept===true&&g.phase==="action"&&[o.from,o.to].includes(g.turn)&&p.res[o.give]>=o.n&&q.res[o.take]>=o.m){p.res[o.give]-=o.n;q.res[o.give]+=o.n;q.res[o.take]-=o.m;p.res[o.take]+=o.m;E.note(g,r.E.playerName(g,o.to)+" accepta l’intercanvi de "+r.E.playerName(g,o.from)+".")}else E.note(g,r.E.playerName(g,o.to)+" rebutja l’oferta.");g.log=g.log.slice(0,100);r.offer=null;r.rev++;broadcast(r)}
 function receive(c,m){if(!m||typeof m.kind!=="string"||!m.kind.startsWith("catan_"))return error(c,"Missatge invàlid.");let k=m.kind.slice(6);
  if(k==="create"||k==="join"){if(typeof m.token!=="string"||!/^[a-zA-Z0-9_-]{32,100}$/.test(m.token))return error(c,"Sessió invàlida.");return k==="create"?create(c,m.token,m.level,m.name,m.count,m.mode):join(c,m,m.token)}
  if(k==="leave"){detach(c,true);return send(c,{kind:"left"})}
  let r=c.room;if(!r)return error(c,"Entra en una sala.");
  if(k==="start"){if(r.started||r.host!==c.seat||r.seats.filter(s=>s?.client).length<2)return error(c,"Calen almenys dos jugadors.");r.started=true;r.g=r.E.fresh(r.level);applyNames(r);r.rev++;return broadcast(r)}
  if(!r.started)return error(c,"La partida no ha començat.");
  refreshIdle(r);expireIdle(r);if(c.room!==r)return;
  if(k==="chat"){let msg=typeof m.text==="string"?m.text.trim():"";if(!msg||msg.length>250)return error(c,"Escriu un missatge de fins a 250 caràcters.");if(c.lastChat!==undefined&&now()-c.lastChat<1000)return error(c,"Envia els missatges més a poc a poc.");c.lastChat=now();for(let s of r.seats)if(s?.client)send(s.client,{kind:"chat",side:c.seat,text:msg});return}
  if(k==="announce"||k==="clearIntent"){if(!((k==="announce")?r.E.announce(r.g,c.seat,m.give,m.take,m.n,m.m):r.E.clearIntent(r.g,c.seat)))return error(c,"Anunci invàlid.");return broadcast(r)}
  if(k==="marketOffer"){let q=m.to,p=c.seat,f=m.give,t=m.take,n=m.n,k=m.m;if(r.offer||r.g.pairedPrimary!=null||r.g.phase!=="action"||r.g.winner!==null||now()<r.nextAt||p===q||r.g.turn!==q||!r.seats[q]?.client||!argsOk({name:"offer",args:[q,f,t,n,k]},r.E)||f===t||r.g.players[p].res[f]<n)return error(c,"Ara no es pot fer aquest intercanvi.");r.offer={from:p,to:q,give:f,take:t,n,m:k,until:now()+30000};r.rev++;return broadcast(r)}
  if(k==="discard"){if(!r.E.discard(r.g,c.seat,m.counts))return error(c,"Tria la quantitat exacta de cartes.");touchTurn(r,c.seat);r.rev++;r.nextAt=Math.max(now(),r.nextAt);return broadcast(r)}
  if(k==="rematch"){if(r.g.winner===null)return error(c,"La partida encara no ha acabat.");r.rematch.add(c.seat);r.rev++;maybeRematch(r);return broadcast(r)}
  if(k==="action")return action(r,c,m);if(k==="answer")return answer(r,c,m);return error(c,"Acció desconeguda.")
 }
 function maybeRematch(r){let humans=r.seats.map((s,i)=>s?.client?i:-1).filter(i=>i>=0);if(r.g&&r.g.winner!==null&&humans.length>=2&&r.seats.filter(Boolean).length===humans.length&&humans.every(i=>r.rematch.has(i))){r.g=r.E.fresh(r.level);applyNames(r);r.rematch.clear();r.matchNo++;r.rev++;r.nextAt=0;r.offer=null;r.idle?.clear();return true}return false}
 function tick(){for(let r of rooms.values()){
  let changed=false;for(let i=0;i<r.seats.length;i++){let s=r.seats[i];if(s&&!s.client&&s.until<=now()){r.seats[i]=null;changed=true}}
  if(!r.seats.some(Boolean)){rooms.delete(r.code);continue}
  if(!r.started)continue;
  if(r.offer&&now()>=r.offer.until){E.note(r.g,"L’oferta comercial ha caducat.");r.g.log=r.g.log.slice(0,100);r.offer=null;r.rev++;changed=true}
  if(changed){applyNames(r);maybeRematch(r);broadcast(r)}
  refreshIdle(r,true);expireIdle(r);
  if(!rooms.has(r.code)||r.g.winner!==null||r.offer||now()<r.nextAt)continue;
  if(r.g.phase==="discard"){let p=r.g.discards.findIndex((n,i)=>n>0&&!r.seats[i]);if(p>=0&&r.E.botDiscard(r.g,p)){r.rev++;r.nextAt=now()+(r.g.phase==="robber"&&r.seats[r.g.turn]?.client?0:350);broadcast(r)}continue}
  if(r.seats[r.g.turn])continue;
  let wasRoll=["roll","openingRoll"].includes(r.g.phase);if(r.E.bot(r.g)){r.rev++;if(wasRoll)r.rollSeq++;r.nextAt=now()+(wasRoll?(r.g.phase==="discard"||r.seats[r.g.turn]?.client?1400:3300):r.seats[r.g.turn]?0:500);broadcast(r)}else r.nextAt=now()+1000
 }}
 return {receive,disconnect:c=>detach(c),tick};
}
module.exports=service;
