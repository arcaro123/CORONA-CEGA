/* Private competitions. Results originate exclusively in the authoritative room motor. */
module.exports=function competitions({token,createMatch,getRoom,removeRoom,codeFor,tickRoom=()=>{},arrive=()=>{},now=()=>Date.now()}){
 const tournaments=new Map(),requests=new Map(),TTL=6*3600000,valid=new Set(["morris","c4","chess","go","shogi","stratego"]);
 const safeName=(x,i)=>typeof x==="string"?Array.from(x.normalize("NFKC").replace(/[\p{Cc}\p{Cf}]/gu,"").trim()).slice(0,20).join("")||"Jugador "+(i+1):"Jugador "+(i+1);
 function add(t,a,b,round){const id=t.matches.length;const m={id,a,b,round,kind:t.games[id%t.games.length],room:null,result:null,attempt:0};t.matches.push(m);return m}
 function activate(t,m){if(m.result||m.room)return;const room=createMatch(t,m);m.room=room.code}
 function refresh(t){
  if(t.status!=="playing")return;
  // Advance one bot-only match at a time; no human needs to enter its room.
  if(!t.matches.some(m=>m.room&&!m.result&&t.players[m.a].bot&&t.players[m.b].bot)){
   const pending=t.matches.find(m=>!m.room&&!m.result&&t.players[m.a].bot&&t.players[m.b].bot&&!t.matches.some(x=>x.room&&!x.result&&(x.a===m.a||x.b===m.a||x.a===m.b||x.b===m.b)));
   if(pending)try{activate(t,pending)}catch{}
  }
  for(const m of t.matches){if(m.result||!m.room)continue;const r=getRoom(m.room);if(!r){m.room=null;m.attempt++;continue}
   tickRoom(r,now());
   if(r.winner!==null){m.result={winner:r.winner===0?m.a:m.b,draw:false,reason:r.finishReason||(r.forfeit?"abandonament":"partida")}}
   else if(r.draw){if(t.format==="league")m.result={winner:null,draw:true,reason:"taules"};else{m.room=null;m.attempt++}}
  }
  if(t.format==="knockout"&&t.matches.filter(m=>m.round===t.round).every(m=>m.result)){
   const winners=t.matches.filter(m=>m.round===t.round).map(m=>m.result.winner);
   if(winners.length===1){t.status="finished";t.champion=winners[0];return}
   t.round++;for(let i=0;i<winners.length;i+=2)add(t,winners[i],winners[i+1],t.round)
  }
  if(t.format==="league"&&t.matches.every(m=>m.result)){t.status="finished";const rows=ranking(t);t.champion=rows.filter(x=>x.points===rows[0].points).map(x=>x.id)}
 }
 function ranking(t){const rows=t.players.map((p,id)=>({id,name:p.name,played:0,wins:0,draws:0,losses:0,points:0}));for(const m of t.matches){if(!m.result)continue;for(const id of [m.a,m.b]){const r=rows[id];r.played++;if(m.result.draw){r.draws++;r.points+=1}else if(m.result.winner===id){r.wins++;r.points+=3}else r.losses++}}return rows.sort((a,b)=>b.points-a.points||b.wins-a.wins||a.id-b.id)}
 function state(t,seat){return {code:t.code,format:t.format,count:t.count,games:t.games,clockMinutes:t.clockMinutes||0,status:t.status,round:t.round,seat,players:t.players.map(p=>({name:p.name,ready:p.ready,bot:!!p.bot})),matches:t.matches.map(m=>({id:m.id,a:m.a,b:m.b,kind:m.kind,round:m.round,result:m.result,attempt:m.attempt,active:!!m.room&&!m.result})),ranking:ranking(t),champion:t.champion}}
 const fail=(status,error)=>({status,body:{error}}),ok=body=>({status:200,body});
 function record(room){for(const t of tournaments.values())if(t.status==="playing"&&t.matches.some(x=>x.room===room.code&&!x.result)){t.touched=now();refresh(t);break}}
 function handle(action,m){
  const n=now();for(const [code,t] of tournaments)if(n-t.touched>TTL){for(const x of t.matches)if(x.room)removeRoom(x.room);tournaments.delete(code)}
  for(const [id,q] of requests)if(!tournaments.has(q.code)||n-q.time>TTL)requests.delete(id);
  const rid=typeof m.requestId==="string"&&/^[a-f0-9]{32,64}$/.test(m.requestId)?m.requestId:null;
  if(rid&&requests.has(rid)){const old=requests.get(rid),t=tournaments.get(old.code),seat=t.players.findIndex(p=>p.token===old.token);if(seat>=0&&old.action===action&&old.input===String(m.tournament||"").toUpperCase())return ok({token:old.token,tournament:state(t,seat)});return fail(409,"Petició repetida amb altres dades")}
  if(action==="tournament_create"){
   if(tournaments.size>=50)return fail(503,"Servidor ple");
   if(!["league","knockout"].includes(m.format)||!Number.isInteger(m.count)||m.count<2||m.count>8||m.format==="knockout"&&![2,4,8].includes(m.count)||!Array.isArray(m.games)||!m.games.length||m.games.length>6||new Set(m.games).size!==m.games.length||m.games.some(k=>!valid.has(k)))return fail(400,"Configuració no vàlida");
   if(m.clockMinutes!==undefined&&![0,5,10,20].includes(m.clockMinutes))return fail(400,"Rellotge no vàlid");
   const botCount=m.botCount??0;
   if(!Number.isInteger(botCount)||botCount<0||botCount>=m.count||botCount>0&&(m.games.length!==1||m.games[0]!=="c4"))return fail(400,"Els bots només estan disponibles a quatre en ratlla");
   const code=codeFor(tournaments),p={name:safeName(m.name,0),token:token(),ready:false},t={code,format:m.format,count:m.count,games:[...m.games],clockMinutes:m.clockMinutes||0,players:[p],matches:[],status:"lobby",round:1,champion:null,touched:n};for(let i=0;i<botCount;i++){let name="Bot "+(i+1);while(t.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))name+=" IA";t.players.push({name,token:null,ready:true,bot:true})}tournaments.set(code,t);if(rid)requests.set(rid,{code,token:p.token,action,input:"",time:n});return ok({token:p.token,tournament:state(t,0)})
  }
  const t=tournaments.get(String(m.tournament||"").toUpperCase());if(!t)return fail(404,"Torneig no disponible");
  if(action==="tournament_join"){if(t.status!=="lobby"||t.players.length>=t.count)return fail(409,"Torneig ple o iniciat");const name=safeName(m.name,t.players.length);if(t.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))return fail(409,"Aquest àlies ja està ocupat");const p={name,token:token(),ready:false};t.players.push(p);t.touched=n;if(rid)requests.set(rid,{code:t.code,token:p.token,action,input:t.code,time:n});return ok({token:p.token,tournament:state(t,t.players.length-1)})}
  const i=t.players.findIndex(p=>p.token===m.tournamentToken);if(i<0||!m.tournamentToken)return fail(403,"Accés no vàlid");
  t.touched=n;refresh(t);
  if(action==="tournament_leave"){if(t.status==="playing")return fail(409,"El torneig encara està en curs");if(t.status==="lobby"){if(i===0)tournaments.delete(t.code);else t.players.splice(i,1)}return ok({left:true})}
  if(action==="tournament_state")return ok({tournament:state(t,i)});
  if(action==="tournament_ready"){if(t.status!=="lobby")return fail(409,"Torneig iniciat");t.players[i].ready=m.ready===true;return ok({tournament:state(t,i)})}
  if(action==="tournament_start"){
   if(i!==0||t.status!=="lobby"||t.players.length!==t.count||!t.players.every(p=>p.ready))return fail(409,"Tots els participants han d’estar preparats");
   if(t.format==="league"){for(let a=0;a<t.count;a++)for(let b=a+1;b<t.count;b++)add(t,a,b,1)}
   else for(let a=0;a<t.count;a+=2)add(t,a,a+1,1);
   t.status="playing";return ok({tournament:state(t,i)})
  }
  if(action==="tournament_match"){
   if(t.status!=="playing"||!Number.isInteger(m.match))return fail(409,"Partida no disponible");
   const x=t.matches[m.match];if(!x||x.result||x.a!==i&&x.b!==i)return fail(403,"No ets participant d’aquesta partida");
   if(t.matches.some(y=>y!==x&&y.room&&!y.result&&(y.a===i||y.b===i||y.a===x.a||y.b===x.a||y.a===x.b||y.b===x.b)))return fail(409,"Acabeu la partida activa primer");
   activate(t,x);const room=getRoom(x.room),side=x.a===i?0:1;arrive(room,side,n);refresh(t);return ok({match:{code:room.code,kind:room.kind,token:room.tokens[side]},tournament:state(t,i)})
  }
  return fail(404,"Acció desconeguda")
 }
 return {handle,record};
};
