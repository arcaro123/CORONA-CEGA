function rankedStore(load,save,clock=()=>Date.now()){
 const fresh=()=>({profiles:{},pairs:{},settled:{}});let db=load()||fresh();
 const initial=()=>({elo:1000,games:0,wins:0,losses:0,draws:0});
 function rank(elo){return elo<800?"Bronze":elo<1100?"Plata":elo<1400?"Or":elo<1700?"Platí":elo<2000?"Diamant":"Gran Mestre"}
 function profile(id){let p=db.profiles[id]||initial();return {...p,rank:rank(p.elo)}}
 const pair=(a,b)=>[a,b].sort().join(":");
 function eligible(a,b){return a!==b&&(db.pairs[pair(a,b)]||[]).filter(t=>t>clock()-86400000).length<3}
 function settle(id,a,b,winner,turns,forfeit=false){
  if(db.settled[id])return db.settled[id];
  if(a===b||![0,1,-1].includes(winner)||!Number.isInteger(turns)||turns<0)return {rated:false,reason:"Resultat invàlid",delta:[0,0]};
  if(!eligible(a,b))return {rated:false,reason:"Límit diari de partides entre els mateixos rivals",delta:[0,0]};
  const next=JSON.parse(JSON.stringify(db)),p=[{...(next.profiles[a]||initial())},{...(next.profiles[b]||initial())}];
  let expected=1/(1+10**((p[1].elo-p[0].elo)/400)),score=winner===-1?.5:winner===0?1:0,d=Math.round(24*(score-expected));
  // Points transferred from the losing player, never created by normal results.
  d=Math.max(-p[0].elo,Math.min(p[1].elo,d));let delta=[d,-d];
  if(forfeit&&turns<10){delta=winner===0?[0,-Math.min(8,p[1].elo)]:[-Math.min(8,p[0].elo),0]}
  for(let k=0;k<2;k++){p[k].elo+=delta[k];p[k].games++;if(winner===-1)p[k].draws++;else if(winner===k)p[k].wins++;else p[k].losses++}
  next.profiles[a]=p[0];next.profiles[b]=p[1];let now=clock(),pk=pair(a,b);
  for(let k of Object.keys(next.pairs)){next.pairs[k]=next.pairs[k].filter(t=>t>now-86400000);if(!next.pairs[k].length)delete next.pairs[k]}
  (next.pairs[pk]??=[]).push(now);
  let result={rated:true,delta,reason:forfeit&&turns<10?"Abandonament inicial: el guanyador no rep punts.":"Resultat validat pel servidor.",at:now};next.settled[id]=result;
  for(let k of Object.keys(next.settled))if(next.settled[k].at<now-2592000000)delete next.settled[k];
  try{save(next)}catch{return {rated:false,delta:[0,0],reason:"No s’ha pogut guardar la puntuació."}}
  db=next;return result
 }
 return {profile,eligible,settle}
}
module.exports=rankedStore;
