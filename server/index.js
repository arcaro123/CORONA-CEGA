const http=require("node:http");
const crypto=require("node:crypto");
const fs=require("node:fs");
const path=require("node:path");
const {WebSocketServer}=require("ws");
const E=require("../engine.js")();
const rankedStore=require("./ranked.js");
const catanService=require("./catan.js");
const island=require("./island.js")(require("./island_engine.js"),()=>crypto.randomBytes(16).toString("hex"));
const jungle=require("./jungle.js")(require("./jungle_engine.js"),()=>crypto.randomBytes(16).toString("hex"));
function service(E,random,ranked,identify=x=>x,now=()=>Date.now()){
 const clockMinutes=v=>[0,3,5,10,15,20].includes(Number(v))?Number(v):0;
 const rooms=new Map(),queue=[],sessions=new Map();let sequence=0;
 const IDLE_WARN_MS=90000, IDLE_CLOSE_MS=120000;
 function resetIdle(r){r.idleSince=now();r.idleWarned.clear()}
 function idleBlockers(r){
  if(r.clients.length!==2||r.idleSince===null||r.g.winner!==null)return [];
  if(!r.started)return r.clients.filter(c=>!r.ready[c.side]);
  if(r.awaiting.size)return [...r.awaiting];
  return [r.clients[r.g.turn]];
 }
 function expireIdle(r){
  const blockers=idleBlockers(r);
  if(!blockers.length)return false;
  const elapsed=Math.max(0,now()-r.idleSince);
  if(elapsed>=IDLE_CLOSE_MS){
   r.idleSince=null;
   if(!r.started||blockers.length!==1){
    rooms.delete(r.code);stopClock(r);r.awaiting.clear();
    for(const c of r.clients){c.room=null;send(c,{kind:"closed",idle:true,msg:!r.started?"Sala tancada: no s’ha completat el desplegament a temps.":"Sala tancada: cap jugador no ha confirmat la revelació a temps."})}
   }else{
    stopClock(r);r.g.winner=1-blockers[0].side;r.g.reason="El rival ha perdut per inactivitat.";r.forfeit=true;r.awaiting.clear();broadcast(r,null);
   }
   return true;
  }
  if(elapsed>=IDLE_WARN_MS)for(const c of blockers){
   if(r.idleWarned.has(c))continue;
   r.idleWarned.add(c);
   send(c,{kind:"idle_warning",seconds:Math.ceil((IDLE_CLOSE_MS-elapsed)/1000),phase:!r.started?"setup":r.awaiting.size?"reveal":"play"});
  }
  return false;
 }
 const ratings={get:id=>ranked.profile(id).elo};
 const send=(c,data)=>c.send(data);
 const info=(c,msg)=>send(c,{kind:"info",msg});
 const err=(c,msg)=>send(c,{kind:"error",msg});
 function clean(c){let n=queue.indexOf(c);if(n>=0)queue.splice(n,1);if(c.room){let r=c.room;rooms.delete(r.code);stopClock(r);
  if(r.started&&r.g.winner===null&&r.competitive){r.g.winner=1-c.side;r.g.reason="El rival ha abandonat la partida.";r.forfeit=true;r.awaiting.clear();broadcast(r,null)}
  for(let x of r.clients){x.room=null;if(x!==c){if(r.started&&r.g.winner!==null)send(x,{kind:"rematch_closed",msg:"El rival ha marxat de la sala."});else send(x,{kind:"closed",msg:"El rival ha marxat de la sala."})}}c.room=null}}
 function disconnect(c){clean(c);if(c.token&&sessions.get(c.token)===c)sessions.delete(c.token)}
 function create(c,competitive=false,minutes=0){let code;do{code=random().slice(0,8).toUpperCase()}while(rooms.has(code));let r={code,competitive,clients:[c],g:E.fresh(),ready:[false,false],initial:null,actions:[],id:"online-"+random()+"-"+(++sequence),date:new Date().toISOString(),started:false,awaiting:new Set(),minutes:competitive?10:clockMinutes(minutes),remaining:[0,0],activeSince:null,idleSince:null,idleWarned:new Set(),rematch:new Set(),first:0};rooms.set(code,r);c.room=r;c.side=0;send(c,{kind:"waiting",code,competitive});return r}
 function join(c,r){if(r.clients.length!==1||r.clients[0]===c)return err(c,"Sala no disponible.");r.clients.push(c);c.room=r;c.side=1;r.g.turn=r.competitive?(parseInt(random().slice(0,2),16)%2||0):0;r.first=r.g.turn;resetIdle(r);for(let x of r.clients)send(x,{kind:"setup",side:x.side,code:r.code,competitive:r.competitive,minutes:r.minutes,rating:ratings.get(x.token),profile:ranked.profile(x.token)})}
 function clock(r){let left=r.remaining.slice();if(r.minutes&&r.activeSince!==null&&r.g.winner===null)left[r.g.turn]=Math.max(0,left[r.g.turn]-Math.max(0,now()-r.activeSince));return {minutes:r.minutes,remaining:left,active:r.minutes&&r.activeSince!==null&&r.g.winner===null?r.g.turn:null}}
 function stopClock(r){if(r.activeSince!==null){r.remaining=clock(r).remaining;r.activeSince=null}}
 function startClock(r){if(r.minutes&&r.started&&r.g.winner===null&&!r.awaiting.size&&r.activeSince===null)r.activeSince=now()}
 function expire(r){if(!r.minutes||!r.started||r.g.winner!==null||r.activeSince===null||clock(r).remaining[r.g.turn]>0)return false;stopClock(r);r.g.winner=1-r.g.turn;r.g.reason="El rival ha esgotat el temps.";broadcast(r,null);return true}
 function state(r,c,event){let g=E.view(r.g,c.side);g.board=g.board.map((p,i)=>r.g.winner!==null&&r.started?(r.g.board[i]?{...r.g.board[i]}:null):p&&p.s!==c.side?{s:p.s,id:p.id,t:null}:p);g.reveal=null;let a=r.actions.at(-1),lastAction=a?(a.kind==="move"?{kind:a.kind,i:a.i,j:a.j,arrived:!event||r.g.board[a.j]?.id===event.a.id}:a.kind==="convert"?{kind:"convert",t:a.t}:{kind:a.kind}):null;let out={kind:"state",g,event:event||null,lastAction,clock:clock(r)};if(r.g.winner!==null){out.match={id:r.id,date:r.date,mode:"online",human:c.side,level:r.competitive?"competitive":"private",initial:r.initial,actions:r.actions};out.rating=ratings.get(c.token);out.profile=ranked.profile(c.token);out.ranked=r.ranked?{rated:r.ranked.rated,delta:r.ranked.delta[c.side],reason:r.ranked.reason}:null;out.match.final={winner:r.g.winner,reason:r.g.reason}}send(c,out)}
 function broadcast(r,event){if(r.g.winner!==null){stopClock(r);r.idleSince=null}else resetIdle(r);if(event)r.awaiting=new Set(r.clients);else startClock(r);if(r.g.winner!==null&&r.competitive&&!r.ranked)r.ranked=ranked.settle(r.id,r.clients[0].token,r.clients[1].token,r.g.winner,r.g.round-(r.g.spyBonuses||0),!!r.forfeit);for(let c of r.clients)state(r,c,event)}
 function receive(c,m){if(!m||typeof m.kind!=="string")return err(c,"Missatge invàlid.");if(m.kind==="hello"){if(c.token)return err(c,"Sessió ja iniciada.");if(typeof m.token!=="string"||!/^[a-zA-Z0-9_-]{20,100}$/.test(m.token))return err(c,"Identificador invàlid.");let id=identify(m.token);c.guest=sessions.has(id);if(c.guest){do{id="guest-"+random()}while(sessions.has(id))}c.token=id;sessions.set(id,c);send(c,{kind:"profile",profile:ranked.profile(id),guest:c.guest});return info(c,c.guest?"Connexió de convidat preparada. Pots jugar en sales privades.":"Connexió preparada.")}
  if(!c.token)return err(c,"Connecta't primer.");
  if(m.kind==="profile"){return send(c,{kind:"profile",profile:ranked.profile(c.token),guest:!!c.guest})}
  if(m.kind==="leave"){clean(c);return info(c,"Has sortit de la sala.")}
  if(m.kind==="create"){clean(c);return create(c,false,m.minutes)}
  if(m.kind==="join"){if(typeof m.code!=="string")return err(c,"Codi invàlid.");let r=rooms.get(m.code.trim().toUpperCase());if(!r||r.competitive||r.clients.length!==1||r.clients[0]===c)return err(c,"Sala no disponible.");clean(c);return join(c,r)}
  if(m.kind==="queue"){if(c.guest)return err(c,"La sessió de convidat només permet partides privades. Utilitza el perfil principal per jugar competitivament.");clean(c);let peer=queue.filter(x=>ranked.eligible(x.token,c.token)).sort((a,b)=>Math.abs(ratings.get(a.token)-ratings.get(c.token))-Math.abs(ratings.get(b.token)-ratings.get(c.token)))[0];if(peer){queue.splice(queue.indexOf(peer),1);let r=create(peer,true);return join(c,r)}queue.push(c);return send(c,{kind:"queued"})}
  const r=c.room;if(!r||r.clients.length!==2)return err(c,"Encara no hi ha rival.");
  if(expire(r)||expireIdle(r))return;
  if(m.kind==="rematch"){if(!r.started||r.g.winner===null||r.awaiting.size)return err(c,"Acaba de veure el resultat abans de demanar revenja.");r.rematch.add(c);for(let x of r.clients)send(x,{kind:"rematch",requested:r.rematch.has(x),opponent:r.rematch.has(r.clients.find(y=>y!==x))});if(r.rematch.size===2){if(r.competitive&&!ranked.eligible(r.clients[0].token,r.clients[1].token))r.competitive=false;stopClock(r);r.first=1-r.first;r.g=E.fresh();r.g.turn=r.first;r.ready=[false,false];r.initial=null;r.actions=[];r.id="online-"+random()+"-"+(++sequence);r.date=new Date(now()).toISOString();r.started=false;r.awaiting.clear();r.rematch.clear();r.ranked=null;r.forfeit=false;r.remaining=[r.minutes*60000,r.minutes*60000];resetIdle(r);for(let x of r.clients)send(x,{kind:"setup",side:x.side,code:r.code,competitive:r.competitive,minutes:r.minutes,rating:ratings.get(x.token),profile:ranked.profile(x.token)});}return}
  if(m.kind==="setup"){if(r.ready[c.side]||r.started)return err(c,"Desplegament ja confirmat.");if(!Array.isArray(m.positions))return err(c,"Desplegament invàlid.");try{E.setup(r.g,c.side,m.positions)}catch{return err(c,"Desplegament invàlid. Tria les 14 fitxes dins la teva zona.")}r.ready[c.side]=true;send(c,{kind:"ready"});if(r.ready.every(Boolean)){r.started=true;r.remaining=[r.minutes*60000,r.minutes*60000];r.activeSince=null;r.initial=JSON.parse(JSON.stringify(r.g));broadcast(r,null)}return}
  if(m.kind==="ack"){if(!r.awaiting.delete(c))return;if(!r.awaiting.size){if(r.g.winner===null)resetIdle(r);startClock(r);for(let x of r.clients)send(x,{kind:"unlock",clock:clock(r)})}return}
  if(m.kind==="action"){if(r.awaiting.size)return err(c,"Espera que el rival acabi de veure la revelació.");if(!r.started||r.g.winner!==null||r.g.turn!==c.side)return err(c,"No és el teu torn.");let a=m.action;if(!a||!E.actions(r.g).some(b=>b.kind===a.kind&&b.i===a.i&&b.j===a.j&&b.t===a.t))return err(c,"Acció no permesa.");stopClock(r);if(!E.play(r.g,a))return err(c,"Acció no permesa.");r.actions.push({kind:a.kind,i:a.i,...(a.j!==undefined?{j:a.j}:{}),...(a.t!==undefined?{t:a.t}:{})});let event=r.g.reveal;r.g.reveal=null;broadcast(r,event);return}
  return err(c,"Acció desconeguda.")
 }
 return {receive,disconnect,tick:()=>{for(let r of rooms.values())if(!expire(r))expireIdle(r)}}
}
const ratlla=require("./ratlla.js");
const polirol=require("./polirol/rooms.cjs").makeRooms(["bang","carcassonne","risk"].map(id=>require("./polirol/"+id+"/engine.cjs")));
const polirolGroups=require("./polirol/groups.cjs").makeGroups(polirol);
const assets={"/":"index.html","/index.html":"index.html","/engine.js":"engine.js","/extras.js":"extras.js","/catan.html":"catan.html","/catan-engine.js":"catan-engine.js","/catan-realistic-assets.js":"catan-realistic-assets.js","/catan-preview.svg":"catan-preview.svg"};
const server=http.createServer((req,res)=>{
 let pathname;try{pathname=new URL(req.url,"http://localhost").pathname}catch{res.writeHead(400);return res.end()}
 if(polirolGroups.handle(req,res,pathname)||polirol.handle(req,res,pathname)||ratlla.handle(req,res,pathname))return;
 if(req.method!=="GET"&&req.method!=="HEAD"){res.writeHead(405,{"Allow":"GET, HEAD"});return res.end()}
 if(pathname==="/health"){res.writeHead(200,{"content-type":"application/json","cache-control":"no-store"});return res.end(req.method==="HEAD"?undefined:JSON.stringify({ok:true,service:"corona-cega",protocol:1}))}
 if(pathname==="/online-config.js"){res.writeHead(200,{"content-type":"application/javascript; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"});return res.end(req.method==="HEAD"?undefined:'window.CORONA_ONLINE_SAME_ORIGIN=true;')}
 if(!Object.prototype.hasOwnProperty.call(assets,pathname)){res.writeHead(404);return res.end("Not found")}
 let file=path.join(__dirname,"..",assets[pathname]);fs.readFile(file,(error,data)=>{if(error){res.writeHead(500);return res.end("Unavailable")}res.writeHead(200,{"content-type":file.endsWith(".js")?"application/javascript; charset=utf-8":file.endsWith(".svg")?"image/svg+xml":"text/html; charset=utf-8","cache-control":"no-cache","x-content-type-options":"nosniff","referrer-policy":"no-referrer"});res.end(req.method==="HEAD"?undefined:data)});
});
const wss=new WebSocketServer({server,path:"/ws",maxPayload:32768});
const ratingFile=process.env.CC_RATING_FILE||path.join(__dirname,"data","ratings.json");
const rankDb=rankedStore(()=>{try{return JSON.parse(fs.readFileSync(ratingFile,"utf8"))}catch(e){if(e.code==="ENOENT")return null;throw e}},next=>{fs.mkdirSync(path.dirname(ratingFile),{recursive:true});let tmp=ratingFile+".tmp";fs.writeFileSync(tmp,JSON.stringify(next),{mode:0o600});fs.renameSync(tmp,ratingFile)});
const game=service(E,()=>crypto.randomBytes(16).toString("hex"),rankDb,t=>crypto.createHash("sha256").update(t).digest("hex"));
const catan=catanService(undefined,()=>crypto.randomBytes(16).toString("hex"));
wss.on("connection",ws=>{ws.isAlive=true;ws.on("pong",()=>ws.isAlive=true);if(wss.clients.size>200){ws.close(1013,"Servidor ple");return}const client={send:m=>{if(ws.readyState===1)ws.send(JSON.stringify(m))}};let count=0,last=Date.now(),protocol=null;
ws.on("message",raw=>{let now=Date.now();if(now-last>1000){count=0;last=now}if(++count>20){ws.close(1008,"Massa peticions");return}try{let m=JSON.parse(raw.toString());let next=typeof m?.kind==="string"&&m.kind.startsWith("jungle_")?"jungle":typeof m?.kind==="string"&&m.kind.startsWith("island_")?"island":typeof m?.kind==="string"&&m.kind.startsWith("catan_")?"catan":"corona";if(protocol&&protocol!==next){ws.close(1008,"Protocol invàlid");return}protocol=next;(protocol==="jungle"?jungle:protocol==="island"?island:protocol==="catan"?catan:game).receive(client,m)}catch{client.send({kind:protocol==="jungle"?"jungle_error":protocol==="island"?"island_error":protocol==="catan"?"catan_error":"error",msg:"Petició invàlida."})}});
ws.on("close",()=>{(protocol==="jungle"?jungle:protocol==="island"?island:protocol==="catan"?catan:game).disconnect(client)});ws.on("error",()=>{(protocol==="jungle"?jungle:protocol==="island"?island:protocol==="catan"?catan:game).disconnect(client)});});
const clockTicker=setInterval(()=>{game.tick();catan.tick();island.tick();jungle.tick()},200);clockTicker.unref();wss.on("close",()=>clearInterval(clockTicker));
const heartbeat=setInterval(()=>{for(const socket of wss.clients){if(!socket.isAlive){socket.terminate();continue}socket.isAlive=false;socket.ping()}},30000);heartbeat.unref();wss.on("close",()=>clearInterval(heartbeat));
server.listen(Number(process.env.PORT)||8080,"0.0.0.0",()=>console.log("Kronos online en marxa"));
