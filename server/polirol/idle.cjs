'use strict';

const IDLE_WARNING_MS=90_000;
const IDLE_LIMIT_MS=120_000;

// Inspect authoritative state, never a public projection or client timestamp.
// Carcassonne always uses the current turn. BANG! queues a participant in
// q.to for responses (duels, the store, dying, etc.). Risk waits for a
// separate defender only during its defense phase, not during occupation.
function responsibleSeat(state){
 if(!state||state.phase==='finished'||state.winner!==undefined&&state.winner!==null)return null;
 const seat=state.q?.to??(state.phase==='defend'?state.pending?.defender:state.turn);
 return Number.isSafeInteger(seat)&&seat>=0?seat:null;
}
function assertTime(now){
 if(!Number.isSafeInteger(now)||now<0||now>Number.MAX_SAFE_INTEGER-IDLE_LIMIT_MS)throw TypeError('Invalid server clock');
}
function startIdle(state,now){
 assertTime(now);
 const seat=responsibleSeat(state);
 return seat===null?null:{seat,since:now};
}
// A legal Sid character healing action may be made off-turn in BANG!. Such an
// action must not extend another seat's deadline. Call only AFTER applying a
// validated move; polling and movement rejected by an engine are not progress.
function advanceIdle(previousIdle,nextState,actorSeat,now){
 assertTime(now);
 const seat=responsibleSeat(nextState);
 if(seat===null)return null;
 if(previousIdle?.seat===seat&&actorSeat!==seat)return previousIdle;
 return {seat,since:now};
}
function readIdle(clock,now){
 if(!clock)return null;
 assertTime(now);
 const {seat,since}=clock;
 const warnAt=since+IDLE_WARNING_MS,expiresAt=since+IDLE_LIMIT_MS,expired=now>=expiresAt;
 return {seat,since,warnAt,expiresAt,warning:now>=warnAt&&!expired,expired};
}

module.exports={IDLE_WARNING_MS,IDLE_LIMIT_MS,responsibleSeat,startIdle,advanceIdle,readIdle};
