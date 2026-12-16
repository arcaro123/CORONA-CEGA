const assert=require("node:assert/strict"),http=require("node:http"),rt=require("./ratlla");
(async()=>{
 const server=http.createServer((req,res)=>rt.handle(req,res,new URL(req.url,"http://localhost").pathname));
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const post=async(action,body)=>{const r=await fetch("http://127.0.0.1:"+server.address().port+"/ratlla/"+action,{method:"POST",body:JSON.stringify(body)});return [r.status,await r.json()]};
 const ok=async(action,body)=>{const [status,data]=await post(action,body);assert.equal(status,200,JSON.stringify(data));return data};
 try{
  async function tour(format,count,games,clockMinutes=0){
   const host=await ok("tournament_create",{format,count,games,clockMinutes,name:"Alzina"}),tournament=host.tournament.code,players=[{tournament,tournamentToken:host.token}];
   for(let i=1;i<count;i++){const p=await ok("tournament_join",{tournament,name:"Rival "+i});players.push({tournament,tournamentToken:p.token})}
   assert.equal((await post("tournament_start",players[0]))[0],409);
   for(const p of players)await ok("tournament_ready",{...p,ready:true});
   assert.equal((await post("tournament_start",players[1]))[0],409);
   const started=await ok("tournament_start",players[0]);return {players,state:started.tournament};
  }
  async function match(t,m){
   const a=(await ok("tournament_match",{...t.players[m.a],match:m.id})).match,b=(await ok("tournament_match",{...t.players[m.b],match:m.id})).match;
   assert.equal(a.code,b.code);assert.notEqual(a.token,b.token);
   assert.equal((await post("state",{code:a.code,token:"fake"}))[0],403);
   return [a,b]
  }
  async function winC4(a,b){
   for(const [rev,m] of [0,6,1,6,2,5,3].entries()){const p=rev%2?b:a;await ok("move",{...p,epoch:0,revision:rev,move:m})}
   assert.equal((await ok("state",b)).state.winner,0)
  }
  const t=await tour("knockout",4,["c4"]);
  assert.equal(t.state.matches.length,2);
  assert.equal((await post("tournament_match",{...t.players[2],match:0}))[0],403);
  let [a,b]=await match(t,t.state.matches[0]);await winC4(a,b);
  assert.equal((await post("rematch",{...a,epoch:0}))[0],409);
  [a,b]=await match(t,t.state.matches[1]);await ok("leave",b);
  let view=(await ok("tournament_state",t.players[0])).tournament;
  assert.equal(view.round,2);assert.equal(view.matches.length,3);assert.equal(view.matches[1].result.reason,"abandonament");
  [a,b]=await match(t,view.matches[2]);await winC4(a,b);view=(await ok("tournament_state",t.players[0])).tournament;
  assert.equal(view.status,"finished");assert.equal(view.champion,0);assert.ok(!JSON.stringify(view).includes(a.token));
  const l=await tour("league",3,["c4","go"]);
  assert.equal(l.state.matches.length,3);assert.equal(l.state.matches[1].kind,"go");
  [a,b]=await match(l,l.state.matches[0]);assert.equal((await post("tournament_match",{...l.players[0],match:1}))[0],409);await winC4(a,b);
  [a,b]=await match(l,l.state.matches[1]);await ok("move",{...a,epoch:0,revision:0,move:null});await ok("move",{...b,epoch:0,revision:1,move:null});
  [a,b]=await match(l,l.state.matches[2]);await ok("leave",a);view=(await ok("tournament_state",l.players[0])).tournament;
  assert.equal(view.status,"finished");assert.equal(view.ranking.find(x=>x.id===0).points,3);assert.equal(view.ranking.find(x=>x.id===2).points,6);
  const tie=await tour("knockout",2,["c4"]);[a,b]=await match(tie,tie.state.matches[0]);for(const [rev,m] of [2,0,3,1,1,5,0,3,0,6,0,0,0,1,5,4,2,2,1,1,3,3,3,5,1,2,5,3,6,5,5,4,2,2,4,6,6,4,6,4,6,4].entries())await ok("move",{...(rev%2?b:a),epoch:0,revision:rev,move:m});
  assert.equal((await ok("state",a)).state.draw,true);view=(await ok("tournament_state",tie.players[0])).tournament;assert.equal(view.status,"playing");assert.equal(view.matches[0].attempt,1);const [next]=await match(tie,view.matches[0]);assert.notEqual(next.code,a.code);
  // Fake elapsed time, not a client-supplied timestamp.
  const realNow=Date.now;let fake=realNow();Date.now=()=>fake;
  try{
   assert.equal((await post("tournament_create",{format:"league",count:2,games:["c4"],clockMinutes:1}))[0],400);
   const timed=await tour("league",2,["c4"],5);
   const first=(await ok("tournament_match",{...timed.players[0],match:0})).match;
   let st=(await ok("state",first)).state;
   assert.equal(st.clock.phase,"arrival");
   assert.equal((await post("move",{...first,epoch:0,revision:0,move:3}))[0],409);
   fake+=10000;
   const second=(await ok("tournament_match",{...timed.players[1],match:0})).match;
   st=(await ok("state",first)).state;
   assert.deepEqual(st.clock.remaining,[300000,300000]);
   fake+=20000;st=(await ok("move",{...first,epoch:0,revision:0,move:3})).state;
   assert.deepEqual(st.clock.remaining,[280000,300000]);assert.equal(st.clock.active,1);
   fake+=10000;st=(await ok("state",first)).state;
   assert.deepEqual(st.clock.remaining,[280000,290000]);
   fake+=290000;st=(await ok("state",second)).state;
   assert.equal(st.winner,0);assert.equal(st.finishReason,"temps");assert.equal(st.clock.remaining[1],0);
   assert.equal((await ok("tournament_state",timed.players[0])).tournament.matches[0].result.reason,"temps");
   const absent=await tour("knockout",2,["c4"],5);
   const present=(await ok("tournament_match",{...absent.players[0],match:0})).match;
   fake+=120001;
   st=(await ok("state",present)).state;
   assert.equal(st.winner,0);assert.equal(st.finishReason,"absencia");
   const setup=await tour("league",2,["stratego"],5);
   const [sa,sb]=await match(setup,setup.state.matches[0]);
   st=(await ok("state",sa)).state;assert.equal(st.clock.phase,"setup");
   const rs=[1,1,8,5,4,4,4,3,2,1,1,6].flatMap((n,i)=>Array(n).fill(i));
   await ok("setup",{...sa,items:rs.map((rank,i)=>[6+Math.floor(i/10),i%10,rank])});
   fake+=180001;
   st=(await ok("state",sa)).state;
   assert.equal(st.winner,0);assert.equal(st.finishReason,"absencia_formacio");
   assert.equal((await ok("state",sb)).state.winner,0);
  }finally{Date.now=realNow}
  // Bots have no public session token; the server alone validates their moves.
  assert.equal((await post("tournament_create",{format:"league",count:2,games:["stratego"],botCount:2}))[0],400);
  const botHost=await ok("tournament_create",{format:"league",count:2,games:["c4"],botCount:1,name:"Human",clockMinutes:5});
  const botAuth={tournament:botHost.tournament.code,tournamentToken:botHost.token};
  assert.equal(botHost.tournament.players[1].bot,true);
  assert.equal(botHost.tournament.players[1].ready,true);
  assert.ok(!("token" in botHost.tournament.players[1]));
  await ok("tournament_ready",{...botAuth,ready:true});await ok("tournament_start",botAuth);
  const human=(await ok("tournament_match",{...botAuth,match:0})).match;
  const oldNow=Date.now;let botNow=oldNow();Date.now=()=>botNow;
  try{
   let st=(await ok("state",human)).state;assert.deepEqual(st.bots,[false,true]);assert.equal(st.clock.phase,"play");
   st=(await ok("move",{...human,epoch:0,revision:0,move:3})).state;assert.equal(st.revision,1);
   botNow+=310000;st=(await ok("state",human)).state;assert.equal(st.revision,2);assert.equal(st.turn,0);
   assert.equal(st.winner,null,"AI must not lose because no one polled its turn");
   assert.equal(st.clock.remaining[1],299500);
   const watcher=(await ok("spectator_consent",{...human,allow:true})).state.spectatorCode;
   assert.equal(watcher.length,12);assert.equal((await ok("spectator_state",{spectatorCode:watcher})).state.revision,2);
   assert.equal((await ok("state",human)).state.revision,2);
   await ok("leave",human);
   assert.equal((await ok("tournament_state",botAuth)).tournament.champion[0],1);
  }finally{Date.now=oldNow}
  // Each added AI must play legal moves through the same authoritative HTTP engine.
  const rules=require("./ratlla_rules.js");
  for(const kind of ["morris","go","chess","shogi"]){
   const initial=rules.initial(kind),simulation=structuredClone(initial);
   for(let i=0;i<8&&!simulation.draw&&simulation.winner===null;i++){
    const snapshot=structuredClone(simulation);
    const m=rules.tournamentBot(simulation,()=>.5);
    assert.deepEqual(simulation,snapshot,"Bot search mutated original "+kind);
    assert.notEqual(m,undefined,kind);
    assert.equal(rules.move(simulation,m),true,kind);
   }
   const host=await ok("tournament_create",{format:"league",count:2,games:[kind],botCount:1,name:"Human"});
   const auth={tournament:host.tournament.code,tournamentToken:host.token};
   await ok("tournament_ready",{...auth,ready:true});await ok("tournament_start",auth);
   const human=(await ok("tournament_match",{...auth,match:0})).match;
   const origNow=Date.now;let sim=origNow();Date.now=()=>sim;
   try{
    const first=rules.tournamentBot(initial,()=>.5);
    let st=(await ok("move",{...human,epoch:0,revision:0,move:first})).state;
    assert.equal(st.revision,1,kind);
    sim+=600;st=(await ok("state",human)).state;
    assert.equal(st.revision,2,kind);
    assert.equal(st.turn,0,kind);
    const replay=rules.initial(kind);
    for(const m of st.moves)assert.equal(rules.move(replay,m),true,kind);
    await ok("leave",human);
   }finally{Date.now=origNow}
  }
  const tactical=rules.initial("morris");
  for(const m of [[null,0],[null,8],[null,1],[null,9]])assert.ok(rules.move(tactical,m));
  assert.deepEqual(rules.tournamentBot(tactical,()=>0),[null,2]);
  // Randomized deployments and a masked-only decision function.
  for(let side=0;side<2;side++)for(let i=0;i<5;i++){
   const r={board:Array(100).fill(null),ready:[false,false]};
   assert.ok(rt.deploy(r,side,rt.botFormation(side)));
   assert.equal(r.board.filter(Boolean).length,40);
  }
  const shost=await ok("tournament_create",{format:"league",count:2,games:["stratego"],botCount:1,name:"Human",clockMinutes:5});
  const sauth={tournament:shost.tournament.code,tournamentToken:shost.token};
  await ok("tournament_ready",{...sauth,ready:true});await ok("tournament_start",sauth);
  const sm=(await ok("tournament_match",{...sauth,match:0})).match;
  const oldSNow=Date.now;let sNow=oldSNow();Date.now=()=>sNow;
  try{
   let st=(await ok("state",sm)).state;assert.deepEqual(st.ready,[false,true]);assert.equal(st.clock.phase,"setup");
   assert.ok(st.board.filter(Boolean).every(v=>v[0]===1&&v[1]===-1));
   st=(await ok("setup",{...sm,items:rt.botFormation(0)})).state;assert.equal(st.clock.phase,"play");
   const m=rt.strategoBot(st.board,0,()=>.5);assert.ok(m);
   const frozen=JSON.stringify(st.board);rt.strategoBot(st.board,0,()=>.5);assert.equal(JSON.stringify(st.board),frozen);
   st=(await ok("move",{...sm,epoch:0,revision:0,move:m})).state;assert.equal(st.revision,1);
   sNow+=600;st=(await ok("state",sm)).state;assert.equal(st.revision,2);assert.equal(st.turn,0);
   assert.ok(st.board.some(v=>v&&v[0]===1&&v[1]===-1));
   await ok("leave",sm);
  }finally{Date.now=oldSNow}
  const mixed=await ok("tournament_create",{format:"league",count:3,games:["c4"],botCount:2,name:"Human"});
  const mixedAuth={tournament:mixed.tournament.code,tournamentToken:mixed.token};
  await ok("tournament_ready",{...mixedAuth,ready:true});await ok("tournament_start",mixedAuth);
  const oldNow2=Date.now;let simNow=oldNow2();Date.now=()=>simNow;
  try{
   let state;
   for(let i=0;i<45;i++){simNow+=600;state=(await ok("tournament_state",mixedAuth)).tournament;if(state.matches.find(m=>m.a===1&&m.b===2).result)break}
   const automatic=state.matches.find(m=>m.a===1&&m.b===2);
   assert.ok(automatic.result,"AI versus AI match must finish without a human joining");
   assert.equal(state.matches.filter(m=>m.result).length,1);
   const humanMatch=(await ok("tournament_match",{...mixedAuth,match:0})).match;
   assert.ok(humanMatch.token);
  }finally{Date.now=oldNow2}
  const host=await ok("create",{kind:"stratego"}),guest=await ok("join",{kind:"stratego",code:host.state.code});const x={code:host.state.code,token:host.token},y={code:host.state.code,token:guest.token};
  const counts=[1,1,8,5,4,4,4,3,2,1,1,6],ranks=counts.flatMap((n,i)=>Array(n).fill(i));
  for(const [side,p] of [x,y].entries())await ok("setup",{...p,items:ranks.map((rank,i)=>[(side===0?6:0)+Math.floor(i/10),i%10,rank])});
  assert.equal((await ok("spectator_consent",{...x,allow:true})).state.spectatorCode,null);
  const code=(await ok("spectator_consent",{...y,allow:true})).state.spectatorCode;assert.equal(code.length,12);
  const watch=(await ok("spectator_state",{spectatorCode:code})).state;
  assert.equal(watch.board.filter(Boolean).length,80);assert.ok(watch.board.filter(Boolean).every(v=>v[1]===-1));assert.ok(!("code" in watch)&&!("side" in watch)&&!("spectatorCode" in watch)&&!("event" in watch));
  assert.equal((await post("move",{code:x.code,token:code,revision:0,move:[[6,2],[5,2]]}))[0],403);
  await ok("spectator_consent",{...x,allow:false});assert.equal((await post("spectator_state",{spectatorCode:code}))[0],404);
  const config={format:"league",count:2,games:["c4"],name:"Host",requestId:"e".repeat(32)};
  assert.equal((await ok("tournament_create",config)).token,(await ok("tournament_create",config)).token);
  console.log("PASS: knockout, league, multiple games, draw rematch, authoritative results, forfeit, match exclusivity, spectator consent and hidden Stratego ranks");
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
