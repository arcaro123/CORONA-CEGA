const assert=require("node:assert/strict");const http=require("node:http");const rules=require("./ratlla_rules");const rt=require("./ratlla");
(async()=>{
 const server=http.createServer((req,res)=>{if(!rt.handle(req,res,new URL(req.url,"http://localhost").pathname)){res.writeHead(404);res.end()}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port+"/ratlla/";
 const post=async(action,body)=>{const r=await fetch(url+action,{method:"POST",body:JSON.stringify(body)});return [r.status,await r.json()]};
 try{
  const [,a]=await post("create",{kind:"c4",requestId:"a".repeat(32)});
  const [,again]=await post("create",{kind:"c4",requestId:"a".repeat(32)});assert.equal(a.token,again.token);
  const [,b]=await post("join",{kind:"c4",code:a.state.code,requestId:"b".repeat(32)});
  const [unauth]=await post("state",{code:a.state.code,token:"bad"});assert.equal(unauth,403);
  const base={code:a.state.code,epoch:0};
  let rev=0;
  for(const [i,m] of [0,6,1,6,2,5,3].entries()){
   const token=i%2?b.token:a.token;
   const [status,data]=await post("move",{...base,token,revision:rev,move:m});assert.equal(status,200);rev=data.state.revision;
  }
  const [,state]=await post("state",{...base,token:b.token});assert.equal(state.state.winner,0);
  assert.equal((await post("move",{...base,token:b.token,revision:rev,move:4}))[0],409);
  await post("rematch",{...base,token:a.token});const [,rematch]=await post("rematch",{...base,token:b.token});
  assert.equal(rematch.state.epoch,1);assert.equal(rematch.state.side,0);assert.equal(rematch.state.revision,0);
  assert.equal((await post("move",{...base,token:b.token,revision:0,move:4}))[0],409);
  const [,restored]=await post("state",{code:a.state.code,token:b.token});assert.equal(restored.state.side,0);
  const chess=rules.initial("chess");assert(!rules.move(chess,[52,28,0,0]));assert(rules.move(chess,[52,36,0,4]));assert(rules.move(chess,[12,28,0,4]));
  const sh=rules.initial("shogi");assert(!rules.move(sh,[-1,40,0]));assert(rules.move(sh,[54,45,0]));
  const go=rules.initial("go");assert(rules.move(go,40));assert(!rules.move(go,40));assert(rules.move(go,null));assert(rules.move(go,null));assert.notEqual(go.winner,null);
  const mo=rules.initial("morris");assert(!rules.move(mo,[0,1]));for(const m of [[null,0],[null,8],[null,1],[null,9],[null,2]])assert(rules.move(mo,m));assert.equal(mo.winner,0);
  // New lobby protocol: room codes are sufficient; aliases, consent and host start.
  const [,host]=await post("create",{kind:"chess",lobby:true,name:"Alzina",requestId:"c".repeat(32)});
  const [,guest]=await post("join",{kind:"c4",lobby:true,code:host.state.code,name:"Roure",requestId:"d".repeat(32)});
  const x={code:host.state.code,token:host.token},y={code:host.state.code,token:guest.token};
  assert.equal(guest.state.kind,"chess");assert.deepEqual(guest.state.names,["Alzina","Roure"]);assert.equal(guest.state.started,false);
  assert.equal((await post("move",{...x,revision:0,move:[52,36,0,4]}))[0],409);
  assert.equal((await post("start",y))[0],409);
  assert.equal((await post("propose",{...y,kind:"c4"}))[0],400);
  assert.equal((await post("propose",{...x,kind:"c4"}))[1].state.proposal,"c4");
  assert.equal((await post("accept",{...y,accept:true,proposal:"go"}))[0],409);
  assert.equal((await post("accept",{...y,accept:false,proposal:"c4"}))[1].state.kind,"chess");
  await post("propose",{...x,kind:"c4"});
  assert.equal((await post("accept",{...y,accept:true,proposal:"c4"}))[1].state.kind,"c4");
  const [,retry]=await post("join",{kind:"c4",lobby:true,code:host.state.code,name:"Roure",requestId:"d".repeat(32)});assert.equal(retry.token,guest.token);
  assert.equal((await post("start",x))[0],409);
  await post("ready",{...x,ready:true});await post("ready",{...y,ready:true});
  const [,started]=await post("start",x);assert.equal(started.state.started,true);
  assert.equal((await post("move",{...x,epoch:started.state.epoch,revision:0,move:0}))[0],200);
  assert.equal((await post("move",{...x,epoch:started.state.epoch,revision:0,move:1}))[0],409);
  assert.deepEqual((await post("state",y))[1].state.moves,[0]);
  console.log("Lobby v2: aliases, code-only join, host start, consent, idempotency, state and revision passed.");
  console.log("RATLLA protocol, two HTTP clients, legal moves, recovery and rematch passed.");
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
