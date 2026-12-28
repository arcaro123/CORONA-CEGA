'use strict';
// Reglament de referència: https://bang.dvgiochi.com/download.php?lang=en. Adaptació no oficial.
function factory(random){
 const id='bang',title='BANG!',min=4,max=7;
 const roles={sheriff:['Xèrif','Fes fora tots els bandolers i el renegat.'],deputy:['Ajudant','Protegeix el xèrif fins a vèncer els bandolers i el renegat.'],outlaw:['Bandoler','El teu bàndol guanya si cau el xèrif, tret que el renegat quedi sol.'],renegade:['Renegat','Sigues l’únic personatge que quedi en joc.']};
 const chars={
 bart:['Bart Cassidy',4,'Roba una carta per cada vida perduda.'],jack:['Black Jack',4,'Si la segona carta que robes a l’inici és vermella, en robes una més.'],
 janet:['Calamity Janet',4,'Pots fer servir Bang! com a Fallat!, o a l’inrevés.'],gringo:['El Gringo',4,'Roba una carta a qui et faci perdre una vida.'],
 jesse:['Jesse Jones',4,'Pots robar la primera carta del torn a un rival.'],jour:['Jourdonnais',4,'Una prova de Barril extra contra Bang! i Gatling.'],
 kit:['Kit Carlson',4,'Tria dues de les tres cartes de dalt de la pila.'],lucky:['Lucky Duke',4,'En cada prova es revelen dues cartes; s’aplica la que et beneficia.'],
 paul:['Paul Regret',4,'Els rivals et veuen una posició més lluny.'],pedro:['Pedro Ramirez',4,'Pots agafar la primera carta del torn dels descarts.'],
 rose:['Rose Doolan',4,'Veus els rivals una posició més a prop.'],sid:['Sid Ketchum',4,'Descarta dues cartes per recuperar una vida.'],
 slab:['Slab the Killer',4,'Calen dues defenses contra els teus Bang!.'],suzy:['Suzy Lafayette',4,'Quan et quedes sense cartes, en robes una.'],
 sam:['Vulture Sam',4,'Recupera les cartes dels personatges eliminats.'],willy:['Willy the Kid',4,'Pots jugar diversos Bang! per torn.']
 };
 const characterKeys=Object.freeze(Object.keys(chars));
 const kinds={
 bang:['Bang!','✦','Ataca un rival dins l’abast. Normalment un per torn.'],miss:['Fallat!','◇','Respon a un Bang! o a la Gatling.'],
 beer:['Cervesa','♥','Recupera una vida si queden més de dos participants.'],saloon:['Saloon','✚','Tots els supervivents recuperen una vida.'],
 coach:['Diligència','+2','Roba dues cartes.'],wells:['Wells Fargo','+3','Roba tres cartes.'],panic:['Pànic!','↗','Pren una carta a distància 1.'],
 cat:['Cat Balou','×','Fes descartar una carta a qualsevol distància.'],duel:['Duel','⚡','Alterneu Bang! fins que algú cedeixi.'],
 gatling:['Gatling','✷','Tothom menys tu ha de respondre amb Fallat! o perdre una vida.'],indians:['Indis!','↝','Tothom menys tu ha de respondre amb Bang! o perdre una vida.'],
 store:['Magatzem','▤','Tothom tria una carta de l’oferta, començant per tu.'],barrel:['Barril','◉','Revelar cors et dona una defensa.'],
 dynamite:['Dinamita','✹','Al teu pròxim torn, una pica del 2 al 9 et fa perdre tres vides.'],jail:['Presó','▥','El rival només juga el seu pròxim torn si la prova surt de cors.'],
 mustang:['Mustang','⟷','Els rivals et veuen una posició més lluny.'],scope:['Mira','◎','Veus els rivals una posició més a prop.'],
 volcanic:['Volcanic','Ⅰ','Abast 1; permet més d’un Bang! per torn.'],schofield:['Schofield','Ⅱ','Abast 2.'],remington:['Remington','Ⅲ','Abast 3.'],
 carabine:['Rev. Carabine','Ⅳ','Abast 4.'],winchester:['Winchester','Ⅴ','Abast 5.']
 };
 const guns={volcanic:1,schofield:2,remington:3,carabine:4,winchester:5},blue=['barrel','dynamite','jail','mustang','scope',...Object.keys(guns)];
 const face=c=>({s:'♠',c:'♣',d:'♦',h:'♥'}[c.s]+({11:'J',12:'Q',13:'K',14:'A'}[c.n]||c.n));
 const card=c=>({id:c.id,k:c.k,name:kinds[c.k][0],icon:kinds[c.k][1],text:kinds[c.k][2],face:face(c),red:['h','d'].includes(c.s),blue:blue.includes(c.k)});
 const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i), deck=[];
 const add=(k,s,n)=>n.forEach(n=>deck.push({id:deck.length,k,s,n}));
 add('bang','s',[14]);add('bang','d',range(2,14));add('bang','c',range(2,9));add('bang','h',[12,13,14]);
 add('miss','c',range(10,14));add('miss','s',range(2,8));add('beer','h',range(6,11));add('saloon','h',[5]);
 add('panic','h',[11,12,14]);add('panic','d',[8]);add('cat','h',[13]);add('cat','d',[9,10,11]);
 add('duel','d',[12]);add('duel','s',[11]);add('duel','c',[8]);add('gatling','h',[10]);add('indians','d',[13,14]);
 add('store','c',[9]);add('store','s',[12]);add('coach','s',[9,9]);add('wells','h',[3]);add('barrel','s',[12,13]);
 add('dynamite','h',[2]);add('jail','s',[11,10]);add('jail','h',[4]);add('mustang','h',[8,9]);add('scope','s',[14]);
 add('volcanic','s',[10]);add('volcanic','c',[10]);add('schofield','c',[11,12]);add('schofield','s',[13]);add('remington','c',[13]);add('carabine','c',[14]);add('winchester','s',[8]);
 const err=(m='Acció no permesa.')=>{throw new Error(m)};
 function shuffle(xs){const a=[...xs];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 const log=(s,m)=>{s.log.push(m);if(s.log.length>30)s.log.shift()};
 const living=s=>s.p.flatMap((p,i)=>p.dead?[]:[i]);
 const has=(p,k)=>p.table.some(c=>c.k===k);
 const reach=p=>guns[p.table.find(c=>guns[c.k])?.k]||1;
 const order=(s,seat,self=false)=>Array.from({length:s.p.length},(_,i)=>(seat+i+(self?0:1))%s.p.length).filter(i=>!s.p[i].dead&&(self||i!==seat));
 function distance(s,a,b){
  if(a===b)return 0;const live=living(s),d=Math.abs(live.indexOf(a)-live.indexOf(b));
  return Math.max(1,Math.min(d,live.length-d)+Number(has(s.p[b],'mustang'))+Number(s.p[b].char==='paul')-Number(has(s.p[a],'scope'))-Number(s.p[a].char==='rose'));
 }
 function take(s){if(!s.deck.length){s.deck=shuffle(s.trash);s.trash=[]}return s.deck.pop()}
 function draw(s,seat,n){for(let i=0;i<n;i++){const c=take(s);if(c)s.p[seat].hand.push(c)}}
 function burn(s,p,c){p.hand.splice(p.hand.indexOf(c),1);s.trash.push(c)}
 function remove(p,k){const idx=p.table.findIndex(c=>c.k===k);return idx<0?null:p.table.splice(idx,1)[0]}
 const heal=p=>p.hp=Math.min(p.max,p.hp+1);
 function suzy(s){const i=s.p.findIndex(p=>p.char==='suzy'&&!p.dead&&p.hp>0&&!p.hand.length);if(i>=0&&!(s.q?.kind==='duel'&&[s.q.to,s.q.from].includes(i)))draw(s,i,1)}
 function settle(s){
  const live=living(s);
  if(s.p.find(p=>p.role==='sheriff').dead)s.winner=live.length===1&&s.p[live[0]].role==='renegade'?'renegade':'outlaw';
  else if(!live.some(i=>['outlaw','renegade'].includes(s.p[i].role)))s.winner='law';
  if(s.winner){s.q=null;log(s,{law:'Guanyen el xèrif i el seu bàndol.',outlaw:'Guanyen els bandolers.',renegade:'Guanya el renegat.'}[s.winner])}
 }
 function eliminate(s,to,from){
  const p=s.p[to];p.dead=true;p.hp=0;log(s,p.name+' queda fora de joc: '+roles[p.role][0]+'.');
  const sam=s.p.find(p=>p.char==='sam'&&!p.dead&&p.hp>0);
  (sam?sam.hand:s.trash).push(...p.hand,...p.table);p.hand=[];p.table=[];
  const killer=s.p[from];
  if(killer&&!killer.dead&&p.role==='outlaw'){draw(s,from,3);log(s,killer.name+' roba tres cartes per haver eliminat un bandoler.')}
  if(killer&&!killer.dead&&p.role==='deputy'&&killer.role==='sheriff'){
   s.trash.push(...killer.hand,...killer.table);killer.hand=[];killer.table=[];log(s,'El xèrif descarta totes les seves cartes per haver eliminat un ajudant.');
  }
  settle(s);
 }
 const canRescue=(s,p)=>living(s).length>2&&p.hand.some(c=>c.k==='beer')||p.char==='sid'&&p.hand.length>=2;
 function lossAbility(s,to,from,n){
  const p=s.p[to];
  if(p.char==='bart')draw(s,to,n);
  if(p.char==='gringo'&&from!==to&&s.p[from]){
   const hand=s.p[from].hand;
   for(let i=0;i<n&&hand.length;i++)p.hand.push(hand.splice(Math.floor(random()*hand.length),1)[0]);
  }
 }
 function hurt(s,to,from,n,continuation){
  const p=s.p[to];p.hp-=n;log(s,p.name+' perd '+n+(n===1?' vida.':' vides.'));
  // DV Games FAQ Q17: a lethal hit must be rescued from cards already held.
  // Once alive again, the character still gets the benefit for the loss.
  if(p.hp<=0){
   if(canRescue(s,p)){s.q={kind:'dying',to,from,damage:n,continuation};return}
   eliminate(s,to,from);
  }else lossAbility(s,to,from,n);
  resume(s,continuation);
 }
 function check(s,seat,wants,t){
  const cards=[];
  for(let i=0;i<(s.p[seat].char==='lucky'?2:1);i++){const c=take(s);if(c)cards.push(c)}
  s.trash.push(...cards);log(s,s.p[seat].name+' revela '+(cards.map(face).join(' i ')||'cap carta')+' · '+t+'.');
  return cards.some(wants);
 }
 function begin(s,seat){
  s.turn=seat;s.turnNumber++;s.q=null;s.phase='draw';
  const p=s.p[seat];p.shot=false;log(s,'Torn de '+p.name+'.');
  if(has(p,'dynamite')){
   const safe=check(s,seat,c=>!(c.s==='s'&&c.n>=2&&c.n<=9),'dinamita');
   const d=remove(p,'dynamite');
   if(!safe){s.trash.push(d);hurt(s,seat,null,3,{kind:'start'});return}
   const next=order(s,seat)[0];
   if(next!==undefined){s.p[next].table.push(d);log(s,'La dinamita passa a '+s.p[next].name+'.')}
  }
  drawTurn(s);
 }
 function drawTurn(s){
  if(s.winner)return;const who=s.turn,p=s.p[who];if(p.dead){nextTurn(s);return}
  if(has(p,'jail')){
   const leave=check(s,who,c=>c.s==='h','presó');s.trash.push(remove(p,'jail'));
   if(!leave){log(s,p.name+' perd el torn.');nextTurn(s);return}
  }
  if(p.char==='kit'){
   const choices=[];for(let i=0;i<3;i++){const c=take(s);if(c)choices.push(c)}
   if(choices.length<3){p.hand.push(...choices);s.phase='play';return}
   s.q={kind:'kit',to:who,choices};return;
  }
  if(p.char==='jesse'||p.char==='pedro'&&s.trash.length){s.q={kind:p.char,to:who};return}
  draw(s,who,1);const c=take(s);
  if(c){p.hand.push(c);if(p.char==='jack'){log(s,p.name+' revela '+kinds[c.k][0]+' '+face(c)+'.');if(['h','d'].includes(c.s))draw(s,who,1)}}
  s.phase='play';
 }
 function nextTurn(s){const next=order(s,s.turn)[0];if(next!==undefined)begin(s,next)}
 function attack(s,k,from,list){
  const [to,...rest]=list.filter(i=>!s.p[i].dead);
  s.q=to===undefined?null:{kind:'attack',attack:k,from,to,rest,
   needed:k==='bang'&&s.p[from].char==='slab'?2:1,
   barrels:k==='indians'?0:Number(has(s.p[to],'barrel'))+Number(s.p[to].char==='jour')};
 }
 function resume(s,q){
  if(s.winner)return;s.q=null;
  if(q?.kind==='attack')attack(s,q.attack,q.from,q.rest);
  if(q?.kind==='start')drawTurn(s);
  else if(!s.q&&s.p[s.turn].dead)nextTurn(s);
  suzy(s);
 }
 function sid(s,seat,ids){
  const p=s.p[seat];
  if(p.char!=='sid'||p.hp>=p.max||!Array.isArray(ids)||ids.length!==2||ids[0]===ids[1])err('Calen dues cartes diferents i espai per recuperar vida.');
  const cs=ids.map(id=>p.hand.find(c=>c.id===id));if(cs.some(c=>!c))err('Les cartes no són a la teva mà.');
  for(const c of cs)burn(s,p,c);heal(p);log(s,p.name+' recupera una vida amb l’habilitat.');
 }
 function playKind(p,c){return c.k==='miss'&&p.char==='janet'?'bang':c.k}
 const targeted=['bang','duel','jail','panic','cat'];
 function targets(s,seat,k){
  return living(s).filter(to=>{
   const p=s.p[to];
   if(to===seat)return k==='cat'&&p.table.length>0;
   if(k==='bang')return distance(s,seat,to)<=reach(s.p[seat]);
   if(k==='jail')return p.role!=='sheriff'&&!has(p,'jail');
   if(k==='panic')return distance(s,seat,to)===1&&(p.hand.length||p.table.length);
   if(k==='cat')return p.hand.length||p.table.length;
   return k==='duel';
  });
 }
 function invalidPlay(s,p,k){
  if(k==='miss')return 'Carta de resposta.';
  if(k==='bang'&&p.shot&&p.char!=='willy'&&!has(p,'volcanic'))return 'Ja has jugat un Bang! aquest torn.';
  if(k==='beer'&&(p.hp>=p.max||living(s).length<=2))return 'Ara la cervesa no té efecte.';
  if(blue.includes(k)&&!guns[k]&&k!=='jail'&&has(p,k))return 'Ja tens aquesta carta equipada.';
  return null;
 }
 function play(s,seat,a){
  const p=s.p[seat],c=p.hand.find(c=>c.id===a.id);if(!c)err('La carta no és a la teva mà.');
  const k=playKind(p,c),blocked=invalidPlay(s,p,k);if(blocked)err(blocked);
  if(targeted.includes(k)&&!targets(s,seat,k).includes(a.target))err('Tria un rival vàlid.');
  const t=s.p[a.target];let removed;
  if(k==='panic'||k==='cat'){
   if(a.zone==='hand'&&a.target!==seat&&t.hand.length)removed=t.hand.splice(Math.floor(random()*t.hand.length),1)[0];
   else if(a.zone==='table'){const idx=t.table.findIndex(x=>x.id===a.card);if(idx>=0)removed=t.table.splice(idx,1)[0]}
   if(!removed)err('Tria una carta de la taula o la mà oculta.');
  }
  log(s,p.name+' juga '+kinds[k][0]+(targeted.includes(k)?' sobre '+t.name:'')+'.');
  if(blue.includes(k)){
   p.hand.splice(p.hand.indexOf(c),1);
   if(guns[k]){const old=p.table.find(x=>guns[x.k]);if(old){p.table.splice(p.table.indexOf(old),1);s.trash.push(old)}}
   (k==='jail'?t:p).table.push(c);return;
  }
  burn(s,p,c);
  if(k==='bang'){p.shot=true;attack(s,'bang',seat,[a.target]);return}
  if(k==='gatling'||k==='indians'){attack(s,k,seat,order(s,seat));return}
  if(k==='duel'){s.q={kind:'duel',origin:seat,from:seat,to:a.target};return}
  if(k==='panic'){p.hand.push(removed);return}
  if(k==='cat'){s.trash.push(removed);return}
  if(k==='beer'){heal(p);return}
  if(k==='saloon'){for(const i of living(s))heal(s.p[i]);return}
  if(k==='coach'||k==='wells'){draw(s,seat,k==='coach'?2:3);return}
  if(k==='store'){
   const all=order(s,seat,true),offer=[];
   for(let i=0;i<all.length;i++){const c=take(s);if(c)offer.push(c)}
   if(offer.length)s.q={kind:'store',to:all[0],rest:all.slice(1),offer};
  }
 }
 function responds(p,c,required){return c.k===required||p.char==='janet'&&(required==='bang'?c.k==='miss':c.k==='bang')}
 function wait(s,seat,a){
  const q=s.q,p=s.p[seat],c=p.hand.find(c=>c.id===a.id);
  if(q.to!==seat)err('S’està esperant un altre participant.');
  if(q.kind==='kit'){
   const x=q.choices.find(c=>c.id===a.id);if(a.type!=='kit'||!x)err('Tria la carta que tornaràs a la pila.');
   p.hand.push(...q.choices.filter(c=>c.id!==x.id));s.deck.push(x);s.q=null;s.phase='play';return;
  }
  if(q.kind==='jesse'||q.kind==='pedro'){
   if(a.type!=='draw')err('Tria d’on robar la primera carta.');
   if(q.kind==='jesse'&&a.target!==undefined){
    const t=s.p[a.target];if(!t||t.dead||t===p||!t.hand.length)err('El rival no té cartes per robar.');
    p.hand.push(t.hand.splice(Math.floor(random()*t.hand.length),1)[0]);log(s,p.name+' roba una carta de '+t.name+'.');
   }else if(q.kind==='pedro'&&a.trash===true){
    const x=s.trash.pop();if(!x)err('No hi ha descarts.');p.hand.push(x);
   }else draw(s,seat,1);
   draw(s,seat,1);s.q=null;s.phase='play';return;
  }
  if(q.kind==='store'){
   const x=q.offer.find(i=>i.id===a.id);if(a.type!=='choose'||!x)err('Tria una carta de l’oferta.');
   q.offer.splice(q.offer.indexOf(x),1);p.hand.push(x);log(s,p.name+' tria '+kinds[x.k][0]+' al magatzem.');
   if(q.rest.length&&q.offer.length)q.to=q.rest.shift();
   else s.q=null;
   return;
  }
  if(q.kind==='dying'){
   if(a.type==='sid')sid(s,seat,a.ids);
   else if(a.type==='rescue'&&c?.k==='beer'&&living(s).length>2){burn(s,p,c);heal(p);log(s,p.name+' recupera una vida amb cervesa.')}
   else if(a.type==='pass'){eliminate(s,seat,q.from);resume(s,q.continuation);return}
   else err('Prova de recuperar vida o accepta l’eliminació.');
   if(p.hp>0){lossAbility(s,seat,q.from,q.damage);resume(s,q.continuation)}
   else if(!canRescue(s,p)){eliminate(s,seat,q.from);resume(s,q.continuation)}
   return;
  }
  if(q.kind==='attack'){
   const cont={kind:'attack',attack:q.attack,from:q.from,rest:q.rest};
   if(a.type==='barrel'){
    if(!q.barrels)err('No queden proves de barril.');
    q.barrels--;if(check(s,seat,c=>c.s==='h','barril'))q.needed--;
   }else if(a.type==='defend'){
    const k=q.attack==='indians'?'bang':'miss';if(!c||!responds(p,c,k))err('Aquesta carta no evita l’atac.');
    burn(s,p,c);log(s,p.name+' es defensa amb '+kinds[k][0]+'.');q.needed--;
   }else if(a.type==='pass'){hurt(s,seat,q.from,1,cont);return}
   else err('Tria una defensa vàlida.');
   if(!q.needed)resume(s,cont);return;
  }
  if(q.kind==='duel'){
   if(a.type==='pass'){
    // DV Games FAQ Q21/Q23: the starter remains the source of the Duel;
    // returning a Bang changes the next responder, not its attribution.
    const initiator=q.origin??q.from;
    hurt(s,seat,initiator===seat?null:initiator,1,null);return;
   }
   if(a.type!=='defend'||!c||!responds(p,c,'bang'))err('Respon al duel amb un Bang!, o cedeix.');
   burn(s,p,c);log(s,p.name+' respon al duel.');[q.from,q.to]=[q.to,q.from];
  }
 }
 function create(players,options={}){
  if(!Array.isArray(players)||players.length<min||players.length>max||players.some(x=>typeof x!=='string'))err('Calen entre quatre i set participants.');
  const bag=shuffle(['sheriff','renegade','outlaw','outlaw',...(players.length>=5?['deputy']:[]),...(players.length>=6?['outlaw']:[]),...(players.length>=7?['deputy']:[])]);
  const selected=options.characters??Array(players.length).fill(null),reserved=new Set();
  if(!Array.isArray(selected)||selected.length!==players.length)err('Cal una tria de personatge per participant.');
  for(const key of selected){
   if(key===null)continue;
   if(!characterKeys.includes(key))err('Aquest personatge no és vàlid.');
   if(reserved.has(key))err('Aquest personatge ja està reservat.');
   reserved.add(key);
  }
  const remaining=shuffle(characterKeys.filter(key=>!reserved.has(key)));
  const ch=selected.map(key=>key??remaining.shift());
  const s={p:players.map((name,i)=>{const hp=chars[ch[i]][1]+Number(bag[i]==='sheriff');return {name,char:ch[i],role:bag[i],hp,max:hp,dead:false,hand:[],table:[],shot:false}}),
   deck:shuffle(deck),trash:[],log:[],turn:0,turnNumber:0,q:null,winner:null,phase:'draw'};
  s.p.forEach((p,i)=>draw(s,i,p.max));begin(s,bag.indexOf('sheriff'));return s;
 }
 function act(state,seat,a){
  if(!state||!Number.isInteger(seat)||!state.p[seat]||state.p[seat].dead||state.winner)err('No pots jugar en aquesta partida.');
  if(!a||typeof a!=='object'||Array.isArray(a)||typeof a.type!=='string')err('Acció no reconeguda.');
  const s=JSON.parse(JSON.stringify(state)),p=s.p[seat];
  if(a.type==='sid'&&!s.q){sid(s,seat,a.ids);suzy(s);return s}
  if(s.q){wait(s,seat,a);suzy(s);return s}
  if(s.turn!==seat||s.phase!=='play')err('No és el teu torn.');
  if(a.type==='end'){
   if(p.hand.length>p.hp)err('Descarta cartes fins al teu límit de vida abans de tancar el torn.');
   nextTurn(s);
  }else if(a.type==='discard'){
   const c=p.hand.find(c=>c.id===a.id);
   if(!c||p.hand.length<=p.hp)err('Només pots descartar l’excés de cartes de la teva mà.');
   burn(s,p,c);log(s,p.name+' descarta '+kinds[c.k][0]+'.');
  }else if(a.type==='play')play(s,seat,a);
  else err('Acció no reconeguda.');
  suzy(s);return s;
 }
 function view(s,seat){
  if(!s)return null;
  const me=s.p[seat],q=s.q,ownQ=q?.to===seat;
  const waiting=q&&{kind:q.kind,to:q.to,...(q.kind==='attack'?{from:q.from,attack:q.attack,needed:q.needed,barrels:ownQ?q.barrels:0}:{}),
   ...(q.kind==='duel'?{from:q.from}:{}),...(q.kind==='store'?{offer:q.offer.map(card)}:{}),
   ...(q.kind==='kit'&&ownQ?{choices:q.choices.map(card)}:{})};
  const inTurn=Boolean(me&&!me.dead&&!q&&!s.winner&&s.turn===seat&&s.phase==='play');
  return {id,seat,turn:s.turn,turnNumber:s.turnNumber,winner:s.winner,waiting,deck:s.deck.length,discard:s.trash.length,top:s.trash.length?card(s.trash.at(-1)):null,log:[...s.log],
   p:s.p.map((p,i)=>({seat:i,name:p.name,character:chars[p.char][0],ability:chars[p.char][2],
    role:p.dead||i===seat||p.role==='sheriff'||s.winner?roles[p.role][0]:null,
    hp:p.hp,max:p.max,dead:p.dead,count:p.hand.length,table:p.table.map(card),distance:me&&!me.dead&&!p.dead?distance(s,seat,i):null})),
   goal:me?roles[me.role][1]:null,range:me?reach(me):null,
   hand:me?me.hand.map(c=>{
    const v=card(c),k=playKind(me,c),ts=inTurn&&targeted.includes(k)?targets(s,seat,k):[],blocked=inTurn?invalidPlay(s,me,k):null;
    const legal=inTurn&&!blocked&&(!targeted.includes(k)||ts.length>0);
    const response=Boolean(ownQ&&(
     q.kind==='dying'&&c.k==='beer'&&living(s).length>2 ||
     q.kind==='duel'&&responds(me,c,'bang') ||
     q.kind==='attack'&&responds(me,c,q.attack==='indians'?'bang':'miss')
    ));
    return {...v,mode:k,canPlay:legal,targets:ts,canRespond:response,canDiscard:inTurn&&me.hand.length>me.hp,
     changed:k!==c.k,...(inTurn&&!legal?{why:blocked||'No tens cap rival vàlid.'}:{})};
   }):[],
   canEnd:inTurn&&me.hand.length<=me.hp,inTurn,
   canSid:Boolean(me&&!me.dead&&!s.winner&&me.char==='sid'&&me.hp<me.max&&me.hand.length>=2&&(!q||ownQ&&q.kind==='dying'))
  };
 }
 return {id,title,min,max,characterKeys,create,act,view};
}
module.exports={...factory(()=>require('node:crypto').randomInt(0,0x1000000)/0x1000000),createEngine:factory};
