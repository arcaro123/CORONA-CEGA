'use strict';

const {randomInt}=require('node:crypto');

const continents=[
 ['na','Amèrica del Nord',5],['sa','Amèrica del Sud',2],['eu','Europa',5],
 ['af','Àfrica',3],['as','Àsia',7],['oc','Oceania',2],
].map(([id,name,bonus])=>({id,name,bonus}));

// Layout coordinates are original, schematic and normalized, not official art.
const rows=[
 ['ak','Alaska','na',8,17,'al nw kk'],['nw','Territori del Nord-oest','na',17,12,'al on gr'],
 ['gr','Grenlàndia','na',34,10,'on qb ic'],['al','Alberta','na',15,24,'on wu'],
 ['on','Ontàrio','na',23,23,'qb wu euw'],['qb','Quebec','na',30,20,'euw'],
 ['wu','Estats Units occidentals','na',15,34,'euw ca'],['euw','Estats Units orientals','na',24,33,'ca'],
 ['ca','Amèrica Central','na',19,43,'ve'],
 ['ve','Veneçuela','sa',23,53,'pe br'],['pe','Perú','sa',24,65,'br ar'],
 ['br','Brasil','sa',32,62,'ar naf'],['ar','Argentina','sa',26,80,''],
 ['ic','Islàndia','eu',43,15,'sc gb'],['sc','Escandinàvia','eu',54,12,'gb ne uk'],
 ['uk','Ucraïna','eu',63,18,'ne se ur afgh me'],['gb','Gran Bretanya','eu',43,27,'ne we'],
 ['ne','Europa del Nord','eu',53,26,'we se'],['we','Europa occidental','eu',43,37,'se naf'],
 ['se','Europa meridional','eu',54,36,'naf eg me'],
 ['naf','Àfrica del Nord','af',43,51,'eg ea co'],['eg','Egipte','af',53,48,'ea me'],
 ['ea','Àfrica Oriental','af',58,61,'me co saf md'],['co','Congo','af',47,64,'saf'],
 ['saf','Sud-àfrica','af',52,80,'md'],['md','Madagascar','af',62,83,''],
 ['ur','Urals','as',71,16,'si ch afgh'],['si','Sibèria','as',79,12,'ya ir mo ch'],
 ['ya','Iacútia','as',87,10,'kk ir'],['kk','Kamtxatka','as',95,16,'ir mo jp'],
 ['ir','Irkutsk','as',85,21,'mo'],['mo','Mongòlia','as',85,31,'jp ch'],
 ['jp','Japó','as',95,36,''],['afgh','Afganistan','as',68,28,'ch in me'],
 ['me','Orient Mitjà','as',63,42,'in'],['in','Índia','as',72,45,'ch sm'],
 ['ch','Xina','as',78,33,'sm'],['sm','Siam','as',82,50,'id'],
 ['id','Indonèsia','oc',81,65,'ng wa'],['ng','Nova Guinea','oc',93,63,'wa oa'],
 ['wa','Austràlia occidental','oc',83,80,'oa'],['oa','Austràlia oriental','oc',94,79,''],
];
const territories=Object.fromEntries(rows.map(([id,name,continent,x,y])=>[id,{id,name,continent,x,y,neighbors:[]}]));
for(const [id,,,,,link] of rows){
 for(const other of link.split(' ').filter(Boolean)){
  if(!territories[other])throw Error('Mapa incomplet: '+other);
  territories[id].neighbors.push(other); territories[other].neighbors.push(id);
 }
}
for(const t of Object.values(territories)){Object.freeze(t.neighbors);Object.freeze(t)}
for(const c of continents)Object.freeze(c);
Object.freeze(territories);Object.freeze(continents);
const ids=Object.keys(territories);
const cards=Array.from({length:44},(_,i)=>({id:i,kind:i>=42?'wild':['foot','horse','cannon'][i%3],territory:ids[i]??null}));
const min=3,max=6;
const error=msg=>{throw Error(msg)};
function requireThat(condition,message){if(!condition)error(message)}
const jurisdiction=(s,seat)=>ids.filter(id=>s.board[id].owner===seat);
const tradeValue=n=>[4,6,8,10,12,15][n]??15+(n-5)*5;
function build(random=randomInt){
 function mix(values){
  const list=values.slice();
  for(let i=list.length-1;i>0;i--){const j=random(i+1);[list[i],list[j]]=[list[j],list[i]]}
  return list;
 }
 function create(players,_options={}){
  requireThat(Array.isArray(players)&&players.length>=min&&players.length<=max&&players.every(n=>typeof n==='string'&&n.trim()),'Risk necessita de 3 a 6 jugadors.');
  const board={},n=players.length,starting=[0,0,0,35,30,25,20][n];
  const turn=random(n),order=mix(ids);
  for(let i=0;i<order.length;i++)board[order[i]]={owner:(turn+i)%n,troops:1};
  const setup=players.map((_,seat)=>starting-Object.values(board).filter(t=>t.owner===seat).length);
  return {players:players.slice(),board,turn,first:turn,round:0,turnNumber:0,phase:'setup',reinforce:0,setup,tradeClosed:false,
   hands:players.map(()=>[]),deck:mix(cards.map(c=>c.id)),discard:[],trades:0,captured:false,winner:null,
   pending:null,roll:null,history:[{text:'Territoris repartits a l’atzar. Col·loqueu ara les tropes inicials.'}]};
 }
 function log(s,text){s.history.push({text});if(s.history.length>12)s.history.shift()}
 function begin(s,seat){
  s.turn=seat;s.turnNumber++;s.captured=false;s.tradeClosed=false;s.phase='reinforce';s.pending=null;
  s.reinforce=reinforcements(s,seat);
  log(s,`${s.players[seat]} rep ${s.reinforce} tropes de reforç.`);
 }
 function next(s,filter){
  for(let offset=1;offset<=s.players.length;offset++){
   const j=(s.turn+offset)%s.players.length;
   if(filter(j))return j;
  }
  return null;
 }
 function reinforce(s){
  if(s.hands[s.turn].length>=5)error('Has de bescanviar abans un conjunt de cartes.');
 }
 function draw(s){
  if(!s.deck.length){s.deck=mix(s.discard);s.discard=[]}
  if(s.deck.length)s.hands[s.turn].push(s.deck.pop());
 }
 function finishTurn(s){
  if(s.captured){draw(s);log(s,`${s.players[s.turn]} ha conquerit almenys un territori i rep una carta.`)}
  const seat=next(s,j=>jurisdiction(s,j).length>0);
  const relative=n=>(n+s.players.length-s.first)%s.players.length;
  if(relative(seat)<=relative(s.turn))s.round++;
  begin(s,seat);
 }
 function act(previous,seat,a){
  requireThat(previous&&previous.winner===null,'La partida ja s’ha acabat.');
  requireThat(Number.isInteger(seat)&&seat>=0&&seat<previous.players.length&&a&&typeof a==='object'&&!Array.isArray(a),'Acció no vàlida.');
  const s=structuredClone(previous);
  const phase=s.phase;
  const name=t=>territories[t].name;
  const validId=id=>typeof id==='string'&&Object.hasOwn(territories,id);
  const owned=id=>validId(id)&&s.board[id].owner===seat;
  const amount=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi;
  if(phase==='defend'){
   requireThat(a.type==='defend'&&seat===s.pending.defender,'Només pot respondre el jugador que defensa.');
   const {from,to,dice}=s.pending,d=s.board[to],att=s.board[from];
   requireThat(amount(a.dice,1,Math.min(2,d.troops)),'Nombre de daus de defensa incorrecte.');
   const attack=Array.from({length:dice},()=>random(6)+1).sort((a,b)=>b-a);
   const defense=Array.from({length:a.dice},()=>random(6)+1).sort((a,b)=>b-a);
   const losses=resolveDice(attack,defense);
   att.troops-=losses.attacker;d.troops-=losses.defender;
   s.roll={from,to,attacker:attack,defender:defense,losses};
   log(s,`${name(from)} → ${name(to)}: −${losses.attacker} atac, −${losses.defender} defensa.`);
   if(d.troops===0){
    const loser=d.owner;
    d.troops=dice;att.troops-=dice;d.owner=s.turn;s.captured=true;
    log(s,`${s.players[s.turn]} conquereix ${name(to)}.`);
    const eliminated=jurisdiction(s,loser).length===0;
    if(eliminated){
     s.hands[s.turn].push(...s.hands[loser]);s.hands[loser]=[];
     log(s,`${s.players[loser]} ha quedat fora de la partida.`);
    }
    if(jurisdiction(s,s.turn).length===ids.length){s.winner=s.turn;s.phase='finished';s.pending=null;return s}
    s.pending={from,to,mandatory:eliminated&&s.hands[s.turn].length>=6};
    s.phase='occupy';
   }else{s.pending=null;s.phase='attack'}
   return s;
  }
  requireThat(seat===s.turn,'Encara no és el teu torn.');
  if(phase==='setup'){
   requireThat(a.type==='setup'&&owned(a.to),'Col·loca una tropa en un territori teu.');
   s.board[a.to].troops++;s.setup[seat]--;
   const j=next(s,j=>s.setup[j]>0);
   if(j===null){s.round=1;begin(s,s.first)}else s.turn=j;
   return s;
  }
  if(phase==='reinforce'||phase==='trade'){
   if(a.type==='trade'){
    requireThat(!s.tradeClosed,'Aquest bescanvi s’ha tancat. Col·loca els reforços i reprèn l’atac.');
    const selected=a.cards;
    requireThat(isSet(selected)&&selected.every(id=>s.hands[seat].includes(id)),'Tria tres cartes compatibles de la teva mà.');
    const eligible=selected.map(id=>cards[id].territory).filter(owned);
    requireThat(eligible.length===0?a.bonus===undefined||a.bonus===null:eligible.includes(a.bonus),'Tria un territori teu indicat en el conjunt per rebre el reforç de carta.');
    s.hands[seat]=s.hands[seat].filter(id=>!selected.includes(id));s.discard.push(...selected);
    const bonus=tradeValue(s.trades++);s.reinforce+=bonus;
    if(eligible.length)s.board[a.bonus].troops+=2;
    log(s,`${s.players[seat]} bescanvia un conjunt per ${bonus} tropes.`);
    if(phase==='trade'&&s.hands[seat].length<5){s.phase='reinforce';s.tradeClosed=true;}
    return s;
   }
   requireThat(phase!=='trade','Cal bescanviar conjunts fins que quedin com a màxim quatre cartes.');
   reinforce(s);
   if(a.type==='place'){
    requireThat(owned(a.to)&&amount(a.count,1,s.reinforce),'Reforç no vàlid.');
    s.board[a.to].troops+=a.count;s.reinforce-=a.count;return s;
   }
   requireThat(a.type==='attackPhase'&&s.reinforce===0,'Has de col·locar tots els reforços.');
   s.phase='attack';return s;
  }
  if(phase==='attack'){
   if(a.type==='fortifyPhase'){s.phase='fortify';return s}
   requireThat(a.type==='attack'&&owned(a.from)&&validId(a.to)&&!owned(a.to)&&territories[a.from].neighbors.includes(a.to),'Ataca un territori rival adjacent des d’un territori teu.');
   requireThat(amount(a.dice,1,Math.min(3,s.board[a.from].troops-1)),'Nombre de daus d’atac incorrecte; hi ha de quedar una tropa.');
   s.pending={from:a.from,to:a.to,dice:a.dice,defender:s.board[a.to].owner};s.phase='defend';s.roll=null;
   return s;
  }
  if(phase==='occupy'){
   const {from,to,mandatory}=s.pending;
   requireThat(a.type==='occupy'&&amount(a.count,0,s.board[from].troops-1),'Moviment de conquesta no vàlid.');
   s.board[from].troops-=a.count;s.board[to].troops+=a.count;
   s.pending=null;s.phase=mandatory?'trade':'attack';if(mandatory)s.tradeClosed=false;return s;
  }
  if(phase==='fortify'){
   if(a.type==='end'){finishTurn(s);return s}
   requireThat(a.type==='fortify'&&owned(a.from)&&owned(a.to)&&territories[a.from].neighbors.includes(a.to)&&amount(a.count,1,s.board[a.from].troops-1),'Mou tropes entre dos territoris teus adjacents i deixa’n una a l’origen.');
   s.board[a.from].troops-=a.count;s.board[a.to].troops+=a.count;
   log(s,`${s.players[seat]} mou ${a.count} tropes de ${name(a.from)} a ${name(a.to)}.`);
   finishTurn(s);return s;
  }
  error('Aquesta fase no accepta jugades.');
 }
 return {id:'risk',title:'Risk',min,max,create,act,view};
}
function reinforcements(s,seat){
 const own=jurisdiction(s,seat),owned=new Set(own);
 let total=Math.max(3,Math.floor(own.length/3));
 for(const c of continents)if(ids.filter(id=>territories[id].continent===c.id).every(id=>owned.has(id)))total+=c.bonus;
 return total;
}
function isSet(set){
 if(!Array.isArray(set)||set.length!==3||new Set(set).size!==3||set.some(i=>!Number.isInteger(i)||i<0||i>=cards.length))return false;
 const normal=set.map(i=>cards[i].kind).filter(k=>k!=='wild'),distinct=new Set(normal);
 return distinct.size<=1||distinct.size===normal.length;
}
function resolveDice(attack,defense){
 const a=attack.slice().sort((x,y)=>y-x),d=defense.slice().sort((x,y)=>y-x),losses={attacker:0,defender:0};
 for(let i=0;i<Math.min(a.length,d.length);i++)losses[a[i]>d[i]?'defender':'attacker']++;
 return losses;
}
function view(s,seat){
 if(!s)return null;
 return {players:s.players.map((name,i)=>({name,count:jurisdiction(s,i).length,troops:jurisdiction(s,i).reduce((n,id)=>n+s.board[id].troops,0),cards:s.hands[i].length})),
  board:structuredClone(s.board),map:territories,continents,turn:s.turn,round:s.round,turnNumber:s.turnNumber,
  reinforce:s.reinforce,tradeClosed:s.tradeClosed,setup:s.setup.slice(),phase:s.phase,winner:s.winner,pending:s.pending?{...s.pending}:null,
  roll:s.roll?structuredClone(s.roll):null,hand:(s.hands[seat]??[]).map(id=>({...cards[id]})),
  nextTrade:tradeValue(s.trades),history:structuredClone(s.history)};
}
module.exports={...build(),build,reinforcements,resolveDice,isSet,territories,continents};
