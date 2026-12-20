"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const service=require("./catan.js");
const token=n=>String(n).padStart(32,"x");
function model(phase="setupTown"){
 let t=1000,botCalls=0,notes=[];
 const E={difficulty:()=> "normal",mode:"classic",R:["Wood","Clay"],N:4,names:["A","B","C","D"],vertices:[0],edges:[0],cleanName:x=>String(x||""),
 fresh:()=>({turn:0,phase,players:Array.from({length:4},()=>({res:[2,2],dev:[],newDev:[]})),deck:[],winner:null,discards:phase==="discard"?[1,1,0,0]:[0,0,0,0],log:[]}),
 setupTown:g=>{g.phase="setupRoad";return true},
 setupRoad:g=>{g.turn=1;g.phase="setupTown";return true},
 roll:g=>{g.phase="action";return true},
 discard:(g,i,x)=>{if(!g.discards[i]||!x?.[0])return false;g.discards[i]=0;return true},
 note:(g,t)=>{g.log.push(t);notes.push(t)},botIntent:()=>null,bot:()=>{botCalls++;return false},botDiscard:()=>false
 };
 const players=[0,1].map(()=>({log:[],send(m){this.log.push(m)}}));
 const svc=service(E,()=> "CA7A0000",()=>t);
 const msg=(i,k,v={})=>svc.receive(players[i],{kind:"catan_"+k,...v});
 const last=(i,kind)=>players[i].log.filter(m=>m.kind==="catan_"+kind).at(-1);
 msg(0,"create",{token:token(0),mode:"classic",count:4,name:"Anna"});
 msg(1,"join",{token:token(1),code:"CA7A0000",name:"Biel"});
 msg(0,"start");
 return {msg,last,svc,players,notes,tick:(d=0)=>{t+=d;svc.tick()},advance:d=>{t+=d},bots:()=>botCalls};
}
test("setup player has the clock; warning then bot substitution, with inactive peer untouched",()=>{
 const a=model();
 assert.deepEqual(a.last(0,"state").idle,{remainingMs:120000,paused:false});
 assert.equal(a.last(1,"state").idle,null);
 a.tick(89999);assert.equal(a.last(0,"idle"),undefined);
 a.tick(1);assert.deepEqual(a.last(0,"idle").idle,{remainingMs:30000,paused:false});
 a.tick(30000);
 assert.match(a.last(0,"idle_forfeit").msg,/inactivitat/);
 assert.equal(a.last(1,"state").seats[0],null);
 assert.equal(a.last(1,"idle_forfeit"),undefined);
 assert.ok(a.bots()>0);assert.match(a.notes[0],/Anna.*IA/);
});
test("legal actions renew the same player's time; invalid requests and passive chat don't",()=>{
 const a=model();a.tick(110000);
 let rev=a.last(0,"state").rev;
 a.msg(0,"action",{rev,action:{name:"setupTown",args:[0]}});
 assert.deepEqual(a.last(0,"state").idle,{remainingMs:120000,paused:false});
 rev=a.last(0,"state").rev;a.tick(100000);
 a.msg(0,"action",{rev,action:{name:"setupRoad",args:[999]}});
 a.msg(0,"chat",{text:"Encara soc aquí"});
 a.advance(20000);
 a.msg(0,"action",{rev,action:{name:"setupRoad",args:[0]}});
 assert.match(a.last(0,"idle_forfeit").msg,/inactivitat/);
});
test("a roll's animation pauses rather than charging the newly required action",()=>{
 const a=model("roll"),rev=a.last(0,"state").rev;
 a.msg(0,"action",{rev,action:{name:"roll",args:[]}});
 assert.deepEqual(a.last(0,"state").idle,{remainingMs:120000,paused:true});
 a.tick(1400);assert.deepEqual(a.last(0,"idle").idle,{remainingMs:120000,paused:false});
 a.tick(119999);assert.equal(a.last(0,"idle_forfeit"),undefined);
 a.tick(1);assert.ok(a.last(0,"idle_forfeit"));
});
test("simultaneous discard clocks are per-seat; resolving one does not reset the other",()=>{
 const a=model("discard");a.tick(60000);
 a.msg(0,"discard",{counts:[1,0]});
 assert.equal(a.last(0,"state").idle,null);
 assert.deepEqual(a.last(1,"state").idle,{remainingMs:60000,paused:false});
 a.tick(60000);assert.ok(a.last(1,"idle_forfeit"));assert.equal(a.last(0,"idle_forfeit"),undefined);
});
test("an incoming trade offer pauses the required player's time and expires separately",()=>{
 const a=model("action");a.tick(100000);
 a.msg(1,"marketOffer",{to:0,give:0,take:1,n:1,m:1});
 assert.deepEqual(a.last(0,"state").idle,{remainingMs:20000,paused:true});
 assert.equal(a.last(1,"state").idle,null);
 a.tick(30000);assert.deepEqual(a.last(0,"state").idle,{remainingMs:20000,paused:false});
 assert.equal(a.last(0,"idle_forfeit"),undefined);a.tick(20000);
 assert.ok(a.last(0,"idle_forfeit"));
});
