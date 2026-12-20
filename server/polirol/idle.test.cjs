'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {IDLE_WARNING_MS,IDLE_LIMIT_MS,responsibleSeat,startIdle,advanceIdle,readIdle}=require('./idle.cjs');
const t0=123_456;
const normal=(turn=0)=>({turn,phase:'place',winner:null});

test('server warning and hard expiry use exact deterministic boundaries',()=>{
 const clock=startIdle(normal(3),t0);
 assert.deepEqual(clock,{seat:3,since:t0});
 const before=readIdle(clock,t0+IDLE_WARNING_MS-1);
 assert.deepEqual(before,{seat:3,since:t0,warnAt:t0+90_000,expiresAt:t0+120_000,warning:false,expired:false});
 assert.equal(readIdle(clock,t0+90_000).warning,true);
 assert.equal(readIdle(clock,t0+119_999).expired,false);
 assert.equal(readIdle(clock,t0+120_000).expired,true);
 assert.equal(readIdle(clock,t0+120_000).warning,false);
 assert.equal(readIdle(clock,t0+300_000).seat,3);
});

test('repeated status polls never move deadlines or mutate state',()=>{
 const clock=Object.freeze(startIdle(normal(),t0));
 for(let d=0;d<120_000;d+=2_000)assert.equal(readIdle(clock,t0+d).since,t0);
 assert.equal(readIdle(clock,t0+120_000).expired,true);
 assert.deepEqual(clock,{seat:0,since:t0});
});

test('BANG! uses the responsible participant across reaction types, even seat zero',()=>{
 for(const kind of ['attack','duel','dying','kit','pedro','jesse','store']){
  const bang={turn:2,q:{kind,to:0},phase:'play',winner:null};
  assert.equal(responsibleSeat(bang),0,kind);
 }
 assert.equal(responsibleSeat({turn:2,q:null,phase:'play',winner:null}),2);
 assert.equal(responsibleSeat({turn:2,q:null,phase:'play',winner:'law'}),null);
});

test('Risk switches from active player to defending seat, then back in occupancy',()=>{
 const attack={turn:3,pending:null,phase:'attack',winner:null};
 const defend={...attack,pending:{defender:0,from:'ak',to:'al'},phase:'defend'};
 const occupy={...defend,phase:'occupy'};
 assert.equal(responsibleSeat(attack),3);
 assert.equal(responsibleSeat(defend),0);
 assert.equal(responsibleSeat(occupy),3);
 const timer=startIdle(attack,t0);
 const d=advanceIdle(timer,defend,3,t0+30);
 assert.deepEqual(d,{seat:0,since:t0+30});
 const a=advanceIdle(d,occupy,0,t0+45);
 assert.deepEqual(a,{seat:3,since:t0+45});
});

test('legal action refreshes same seat; BANG! off-turn healing does not refresh another seat',()=>{
 const bang={turn:2,phase:'play',q:null,winner:null};
 const timer=startIdle(bang,t0);
 const sid=advanceIdle(timer,bang,1,t0+95_000);
 assert.equal(sid,timer);
 assert.equal(readIdle(sid,t0+120_000).expired,true);
 const moved=advanceIdle(timer,bang,2,t0+113_000);
 assert.deepEqual(moved,{seat:2,since:t0+113_000});
 assert.equal(readIdle(moved,t0+120_000).expired,false);
});

test('Carcassonne placing and claiming refresh the responsible timer; victory of seat zero stops it',()=>{
 const timer=startIdle(normal(0),t0);
 const placed=advanceIdle(timer,{turn:0,phase:'meeple',winner:null},0,t0+10);
 assert.deepEqual(placed,{seat:0,since:t0+10});
 assert.deepEqual(advanceIdle(placed,normal(1),0,t0+20),{seat:1,since:t0+20});
 assert.equal(advanceIdle(placed,{turn:0,phase:'finished',winner:0},0,t0+20),null);
 assert.equal(startIdle({turn:0,phase:'play',winner:0},t0),null);
 assert.equal(startIdle({turn:0,phase:'finished',winner:null},t0),null);
 assert.equal(startIdle(null,t0),null);
 assert.equal(readIdle(null,t0),null);
});
