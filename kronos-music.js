/* Persistent shared music and same-origin game navigation. */
(function(){
"use strict";
const W=window,D=document,base=new URL("./",location.href),key="kronos.audio.v1";
const paths={kronos:new URL("./",base),catan:new URL("catan.html",base)};
const gameFor=url=>url.origin===base.origin?(url.pathname===paths.catan.pathname?"catan":url.pathname===base.pathname||url.pathname===new URL("index.html",base).pathname?"kronos":null):null;
let bridge=null;try{if(W.parent!==W&&W.parent.KronosMusic?.accepts(W))bridge=W.parent.KronosMusic}catch{}
let local=null,frame=null,frameGame=null,hostGame=null,hostInert=[],clients=new Map(),unlocked=false,track=-1,epoch=0,fade=null,starting=false;
const recordings=[
 {title:"Suonatore di Liuto",url:"https://incompetech.com/music/royalty-free/mp3-royaltyfree/Suonatore%20di%20Liuto.mp3",alt:"https://upload.wikimedia.org/wikipedia/commons/5/56/Suonatore_di_Liuto_%28ISRC_USUAN1400023%29.mp3"},
 {title:"Teller of the Tales",url:"https://incompetech.com/music/royalty-free/mp3-royaltyfree/Teller%20of%20the%20Tales.mp3",alt:"https://upload.wikimedia.org/wikipedia/commons/1/14/Teller_of_the_Tales_%28ISRC_USUAN1400020%29.mp3"}
];
function prefs(){try{return {music:true,musicVolume:35,...JSON.parse(localStorage.getItem(key))}}catch{return {music:true,musicVolume:35}}}
const active=()=>frame?frame.contentWindow:W;
function report(text){try{clients.get(active())?.status?.(text)}catch{}}
function level(){return Math.max(0,Math.min(1,Number(prefs().musicVolume)/100||0))}
function target(){let c=clients.get(active());if(!c)return frameGame?0:-1;let scene=c.scene();return c.game==="catan"?(scene==="menu"?0:-1):scene==="play"?1:0}
function pause(){epoch++;starting=false;track=-1;clearInterval(fade);fade=null;recordings.forEach(t=>{if(t.audio){t.audio.pause();t.audio.volume=0}})}
function init(){
 if(recordings[0].audio)return;
 recordings.forEach((t,i)=>{const a=t.audio=new Audio();a.preload="none";a.loop=true;a.volume=0;a.src=t.url;t.fallback=false;
 a.addEventListener("error",()=>{if(!t.fallback){t.fallback=true;a.src=t.alt;if(track===i){starting=false;sync(true)}}else if(track===i){starting=false;report("No s’ha pogut carregar la música.")}})});
}
function sync(force=false){
 if(!unlocked)return;
 const i=target();
 if(i<0||!prefs().music||D.hidden){pause();report(!prefs().music?"Música desactivada":"Música en pausa");return}
 init();const a=recordings[i].audio;
 if(track===i&&(!a.paused||starting)){if(!fade&&!starting)a.volume=level();report("Ara sona: "+recordings[i].title);return}
 if(track===i&&!force)return;
 if(a.error&&force){recordings[i].fallback=false;a.src=recordings[i].url}
 clearInterval(fade);fade=null;track=i;starting=true;const ticket=++epoch;
 Promise.resolve(a.play()).then(()=>{
  if(ticket!==epoch){if(track!==i)a.pause();return}
  starting=false;
  if(target()!==i||!prefs().music||D.hidden){pause();return}
  const from=recordings.map(t=>t.audio.volume),start=performance.now();
  function tick(){if(ticket!==epoch)return;let k=Math.min(1,(performance.now()-start)/3000),smooth=k*k*(3-2*k);
   recordings.forEach((t,j)=>t.audio.volume=Math.max(0,Math.min(1,from[j]*(1-smooth)+(i===j?level()*smooth:0))));
   if(k===1){clearInterval(fade);fade=null;recordings.forEach((t,j)=>{if(j!==i)t.audio.pause()})}
  }
  tick();fade=setInterval(tick,40);report("Ara sona: "+recordings[i].title);
 }).catch(()=>{if(ticket===epoch){starting=false;report("Toca la pantalla per activar la música.")}});
}
function unlock(){unlocked=true;sync(true)}
function accepts(win){return !!frame&&frame.contentWindow===win}
function attach(win,client){if(win!==W&&!accepts(win))return false;clients.set(win,client);if(win===W){hostGame=client.game;history.replaceState({...history.state,kronosShared:hostGame},"",location.href)}sync();return true}
function notify(win,force){if(win!==active())return;if(force)unlock();else sync()}
function restoreHost(){
 if(!frame)return;clients.delete(frame.contentWindow);frame.remove();frame=null;frameGame=null;
 for(const [el,old] of hostInert)el.inert=old;hostInert=[];D.body.style.overflow=oldOverflow;
 try{local?.returned?.()}catch{}sync(true);
}
let oldOverflow="";
function navigate(game,push=true){
 if(!paths[game])return false;
 if(bridge)return bridge.navigate(game,push);
 if(!hostGame)return false;
 if(game===hostGame){restoreHost();if(push)history.pushState({kronosShared:game},"",paths[game]);return true}
 if(frameGame===game)return true;
 if(frame)restoreHost();
 oldOverflow=D.body.style.overflow;hostInert=[...D.body.children].filter(el=>el.tagName!=="SCRIPT").map(el=>[el,el.inert]);for(const [el] of hostInert)el.inert=true;
 D.body.style.overflow="hidden";
 frame=D.createElement("iframe");frameGame=game;frame.title=game==="catan"?"Catan":"Kronos";frame.allow="autoplay";frame.style.cssText="position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483647;background:#173536;display:block";
 frame.src=paths[game].href;D.body.append(frame);if(push)history.pushState({kronosShared:game},"",paths[game]);sync();return true
}
function configure(client){local=client;if(bridge){bridge.attach(W,client);return}attach(W,client)}
function click(e){
 if(!local||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
 const a=e.target.closest?.("a[href]");if(!a||a.hasAttribute("download")||a.target&&a.target!=="_self")return;
 let url;try{url=new URL(a.href,location.href)}catch{return}
 const game=gameFor(url);
 if(game&&local.scene()==="menu"){e.preventDefault();notifyLocal(true);navigate(game);return}
 if(bridge&&url.origin!==base.origin&&/^https?:$/.test(url.protocol)){e.preventDefault();W.top.location.href=url.href}
}
function notifyLocal(force=false){if(bridge)bridge.notify(W,force);else notify(W,force)}
W.KronosMusic={accepts,attach,notify,navigate,configure,sync:()=>notifyLocal(false),unlock:()=>notifyLocal(true)};
D.addEventListener("click",click);D.addEventListener("pointerdown",()=>notifyLocal(true));D.addEventListener("keydown",()=>notifyLocal(true));
if(!bridge){D.addEventListener("visibilitychange",()=>sync(true));W.addEventListener("pagehide",pause);W.addEventListener("pageshow",()=>sync(true));W.addEventListener("storage",e=>{if(e.key===key)sync(true)});W.addEventListener("popstate",e=>{let game=e.state?.kronosShared||gameFor(new URL(location.href));if(game)navigate(game,false)})}
})();