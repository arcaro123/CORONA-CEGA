function engine(rules=5){
 const types=["Rei","Hereu","Cavaller","Espia","Camperol","Assassí"],symbols=["♚","♙","♞","◉","♟","✦"];
 const roster=[1,1,1,1,2,2,2,3,3,4,4,4,4,5];
 // Les partides desades abans de la revisió 3 mantenen la seva matriu.
 const matrix=rules<3
  ?[[0,0,1,0,0,0],[0,0,0,0,0,1],[1,0,1,1,1,1],[0,0,0,1,1,1],[0,1,0,0,1,1],[1,1,1,1,1,1]]
  :[[1,0,1,0,0,0],[0,0,0,0,0,1],[1,0,1,1,1,1],[0,0,0,1,0,1],[0,1,0,1,1,1],[1,1,1,1,1,1]];
 const W=9,H=13,doors=[54,62],walls=new Set([36,44,45,46,52,53,63,64,70,71,72,80]);
 const orth=[[1,0],[-1,0],[0,1],[0,-1]],diag=[[1,1],[1,-1],[-1,1],[-1,-1]];
 const home=(i,s)=>Number.isInteger(i)&&i>=0&&i<W*H&&(s===0?i>=W*(H-3):i<W*3);
 const neutral=i=>i>=W*3&&i<W*(H-3)&&!walls.has(i)&&Math.floor(i/W)!==Math.floor(H/2);
 const side=s=>s===0?"Blau":"Granat",coord=i=>"ABCDEFGHI"[i%W]+(H-Math.floor(i/W));
 const dist=(a,b)=>Math.abs(a%W-b%W)+Math.abs(Math.floor(a/W)-Math.floor(b/W));
 function rays(board,i,dirs,limit){let result=[];for(let [dx,dy] of dirs)for(let n=1;n<=limit;n++){let x=i%W+dx*n,y=Math.floor(i/W)+dy*n;if(x<0||x>=W||y<0||y>=H)break;let j=y*W+x;if(walls.has(j))break;result.push(j);if(board[j])break}return result}
 function destinations(board,i,t){
  const cells=t===3?[...rays(board,i,orth,2),...rays(board,i,diag,1)]:rays(board,i,t===2?diag:t===4||t===5?[...orth,...diag]:orth,1);
  // Les repeticions anteriors a la revisió 4 conserven els moviments originals.
  return rules>=4&&t!==0?cells.filter(j=>!doors.includes(j)):cells
 }
 function adj(i){return rays([],i,orth,1)}
 function fresh(){return {rules,board:Array(W*H).fill(null),turn:0,round:0,quiet:0,crowned:[false,false],renounced:[0,0],pool:[Array(6).fill(0),Array(6).fill(0)],winner:null,reason:"",log:[],dead:[Array(6).fill(0),Array(6).fill(0)],reveal:null}}
 function piece(s,t,id){return {s,t,id,known:false,maybe:false,possible:[1,2,3,4,5],motion:{orth:0,diag:0,long:0,forward:0,towardGate:0}}}
 function setup(g,s,positions){if(positions.length!==roster.length||new Set(positions.map(v=>v.i)).size!==roster.length||positions.some(v=>!home(v.i,s)))throw Error("Desplegament invàlid");let left=roster.slice();for(let v of positions){let k=left.indexOf(v.t);if(k<0)throw Error("Categoria invàlida");left.splice(k,1)}if(left.length)throw Error("Falten fitxes");positions.forEach((v,k)=>g.board[v.i]=piece(s,v.t,s+"-"+k))}
 function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 function auto(s){let squares=shuffle(Array.from({length:W*H},(_,i)=>i).filter(i=>home(i,s)));return shuffle(roster).map((t,k)=>({t,i:squares[k]}))}
 function spyBonus(g,q){return g.rules>=5&&!g.bonusMove&&q?.t===2&&q.possible?.length!==1&&g.board.some((p,i)=>p?.s===g.turn&&destinations(g.board,i,p.t).some(j=>g.board[j]?.s!==p.s))}
 function actions(g,s=g.turn){if(g.winner!==null)return [];let out=[],heirs=g.board.filter(p=>p&&p.s===s&&p.t===1).length;
  g.board.forEach((p,i)=>{if(!p||p.s!==s)return;for(let j of destinations(g.board,i,p.t)){if(!g.board[j]||g.board[j].s!==s)out.push({kind:"move",i,j})}
   if(g.bonusMove&&s===g.turn)return;
   if(p.t===3)for(let j of rays(g.board,i,orth,Math.max(W,H))){let q=g.board[j];if(q&&q.s!==s)out.push({kind:"inspect",i,j})}
   if(p.t===1){if(!g.crowned[s]&&neutral(i))out.push({kind:"crown",i});if(g.renounced[s]<2&&(g.crowned[s]||heirs>1))for(let t=2;t<6;t++)if(g.pool[s][t]>0)out.push({kind:"convert",i,t})}
  });return out
 }
 function finish(g,s,reason){g.winner=s;g.reason=reason}
 function play(g,a){
  if(!actions(g).some(b=>b.kind===a.kind&&b.i===a.i&&b.j===a.j&&b.t===a.t))return false;
  let s=g.turn,p=g.board[a.i],msg="",capture=false,bonus=false;g.reveal=null;
  const remove=i=>{let q=g.board[i];g.pool[q.s][q.t]++;g.dead[q.s][q.t]++;g.board[i]=null;capture=true;if(q.t===0)finish(g,1-q.s,"El Rei rival ha estat capturat.")};
  if(a.kind==="inspect"){let q=g.board[a.j];bonus=spyBonus(g,q);p.known=q.known=true;p.maybe=q.maybe=false;p.possible=[p.t];q.possible=[q.t];g.reveal={kind:"inspect",a:{...p,i:a.i},b:{...q,i:a.j},result:"Identitat observada. Les dues fitxes es tornen a ocultar.",...(bonus?{bonusMove:true}:{})};msg=side(s)+": inspecció a "+coord(a.j)+(bonus?" · moviment addicional.":".")}
  if(a.kind==="crown"){g.crowned[s]=true;for(let q of g.board)if(q&&q.s===s&&q.possible.includes(1)&&neutral(g.board.indexOf(q))){q.possible=[...new Set([...q.possible,0])];q.maybe=true;q.known=false}p.t=0;msg=side(s)+" ha coronat un Rei en secret."}
  if(a.kind==="convert"){g.pool[s][a.t]--;g.renounced[s]++;for(let q of g.board)if(q&&q.s===s&&q.possible.includes(1)){q.possible=[...new Set([...q.possible,a.t])];q.known=false;q.maybe=false}p.t=a.t;p.known=false;p.maybe=false;msg=side(s)+" ha renunciat al tron: Hereu → "+types[a.t]+"."}
  if(a.kind==="move"){p.possible=p.possible.filter(t=>destinations(g.board,a.i,t).includes(a.j));let dx=Math.abs(a.i%W-a.j%W),dy=Math.abs(Math.floor(a.i/W)-Math.floor(a.j/W));let m=p.motion={...(p.motion||{})};let shape=dx&&dy?"diag":dx+dy===2?"long":"orth";m[shape]=(m[shape]||0)+1;let forward=(Math.floor(a.j/W)-Math.floor(a.i/W))*(s===0?-1:1);m.forward=Math.max(-8,Math.min(8,(m.forward||0)+forward));m.towardGate=Math.max(-8,Math.min(8,(m.towardGate||0)+distance[a.i]-distance[a.j]));let q=g.board[a.j];msg=side(s)+": "+coord(a.i)+" → "+coord(a.j);
   if(!q){g.board[a.j]=p;g.board[a.i]=null}
   else{p.known=q.known=true;p.maybe=q.maybe=false;p.possible=[p.t];q.possible=[q.t];g.reveal={kind:"combat",a:{...p,i:a.i},b:{...q,i:a.j},result:""};msg+=" · ";
    if(matrix[p.t][q.t]){msg+=types[q.t]+" capturat ("+side(q.s)+").";g.reveal.result="Guanya l’atacant. "+types[q.t]+" capturat.";remove(a.j);g.board[a.j]=p;g.board[a.i]=null}
    else if(g.rules===1&&matrix[q.t][p.t]){msg+=types[p.t]+" capturat ("+side(p.s)+").";g.reveal.result="Guanya el defensor. "+types[p.t]+" capturat.";remove(a.i)}
    else {msg+="Sense captura.";g.reveal.result="L’atacant no pot capturar aquesta fitxa. Totes dues sobreviuen a les seves caselles i tornen a quedar ocultes. El torn passa al rival.";}
   }
   if(g.winner===null&&g.board[a.j]===p&&p.t===0&&doors.includes(a.j))finish(g,s,"El Rei ha arribat a una porta.")
  }
  g.log.unshift(msg);g.round++;
  if(g.rules>=5)g.bonusMove=bonus;
  if(bonus){g.spyBonuses=(g.spyBonuses||0)+1;return true}
  g.quiet=capture?0:g.quiet+1;
  if(g.winner===null)for(let k=0;k<2;k++)if(!g.crowned[k]&&!g.board.some(q=>q&&q.s===k&&q.t===1))finish(g,1-k,"El rival ja no té cap Hereu.");
  if(g.winner===null&&g.quiet>=60)finish(g,-1,"60 torns consecutius sense captures.");
  g.turn=1-s;if(g.winner===null&&!actions(g).length)finish(g,s,"El rival no té accions legals.");return true
 }
 function view(g,s){return {...g,board:g.board.map(p=>!p?null:p.s===s?{...p}:({s:p.s,id:p.id,known:p.known,maybe:p.maybe,t:p.possible.length===1?p.possible[0]:null,possible:p.possible.slice(),motion:{...(p.motion||{})}})),pool:g.pool.map((a,k)=>k===s?a.slice():Array(6).fill(0)),reveal:null,crowned:g.crowned.slice(),renounced:g.renounced.slice()}}
 const distance=Array.from({length:W*H},(_,i)=>{let d=Array(W*H).fill(99),q=[i];d[i]=0;for(let k=0;k<q.length;k++)for(let j of adj(q[k]))if(d[j]===99){d[j]=d[q[k]]+1;q.push(j)}return Math.min(...doors.map(j=>d[j]))});
 function rank(g,s){let v=view(g,s),moves=actions(v,s);if(!moves.length)return [];
  let weights=[v.crowned[1-s]?1:0,4,3,2,4,1],value=[40,5,7,5,4,9];
  const possible=q=>{if(q.t!==null)return [[q.t,1]];let cand=q.possible?.length?q.possible:[0,1,2,3,4,5];let total=cand.reduce((z,t)=>z+weights[t],0)||1;return cand.filter(t=>weights[t]>0).map(t=>[t,weights[t]/total])};
  const risk=(i,t,from)=>{let b=v.board.slice();if(from!==undefined)b[from]=null;b[i]={s,t};let total=0;b.forEach((q,j)=>{if(q&&q.s!==s)total+=possible(q).reduce((z,[u,w])=>z+(matrix[u][t]&&destinations(b,j,u).includes(i)?w:0),0)});return total};
  let score=a=>{let p=v.board[a.i],t=p.t;
   if(a.kind==="inspect")return v.board[a.j].t!==null?-10:2+possible(v.board[a.j]).reduce((z,[u,w])=>z+w*(u===0?10:1),0)-risk(a.i,t)*2;
   if(a.kind==="crown")return 10-distance[a.i]*1.7-risk(a.i,0)*24;
   if(a.kind==="convert")return 4+(a.t===5?2:0)-risk(a.i,a.t)*3;
   let q=v.board[a.j],progress=distance[a.i]-distance[a.j];
   if(t===0&&doors.includes(a.j)&&(!q||q.t!==null&&matrix[t][q.t]))return 1000;
   let base=q?possible(q).reduce((z,[u,w])=>z+w*(matrix[t][u]?(u===0?90:value[u]+2):g.rules===1?(matrix[u][t]?-(t===0?100:value[t]+2):-.8):((q.t===null?1.8:-4)-(matrix[u][t]&&destinations(v.board,a.j,u).includes(a.i)?(t===0?95:value[t]+3):0))),0):(t===0?8:t===1&&!v.crowned[s]?2.5:1.1)*progress;
   if(!q)base+=(risk(a.i,t)-risk(a.j,t,a.i))*(t===0?25:2.5);
   if(!q&&t!==0){let enemyPressure=v.board.reduce((z,e,k)=>z+(e&&e.s!==s?possible(e).reduce((a,[u,w])=>a+(u===0?w*Math.max(0,6-distance[k]):0),0):0),0);
    if(v.crowned[1-s]&&distance[a.j]<=1&&matrix[t][0])base+=Math.min(10,enemyPressure*2);
    if(v.crowned[1-s]&&doors.includes(a.j)&&!matrix[0][t])base+=Math.min(8,enemyPressure*2);
    if(!v.crowned[1-s]&&doors.includes(a.j))base-=2;
   }const enemyKing=v.board.findIndex(q=>q&&q.s!==s&&q.t===0);if(t!==0&&enemyKing>=0&&matrix[t][0]&&!q)base+=2*(dist(a.i,enemyKing)-dist(a.j,enemyKing));if(t!==0&&!q&&v.crowned[1-s]&&matrix[t][0]&&distance[a.j]<=2)base+=.8;
   return base;
  };return moves.map(a=>({a,n:score(a)})).sort((a,b)=>b.n-a.n)
 }
 function choose(g,s,level){let ranked=rank(g,s);if(!ranked.length)return null;if(level==="easy"&&Math.random()<.25)return ranked[Math.floor(Math.random()*ranked.length)].a;let noise=level==="easy"?5:level==="hard"?.35:1.6;return ranked.map(x=>({...x,n:x.n+Math.random()*noise})).sort((a,b)=>b.n-a.n)[0].a}
function strategic(){
 // Belief samples use only public captures, transformations, movement constraints and observations.
 const countTypes=arr=>{let c=Array(6).fill(0);for(let t of arr)c[t]++;return c};
 const baseCounts=countTypes(roster),val=[150,12,16,11,8,21];
 const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
 const entry=doors.map(d=>adj(d)[0]);
 const graph=Array.from({length:6},(_,t)=>Array.from({length:W*H},(_,i)=>walls.has(i)?[]:destinations([],i,t)));
 const paths=Array.from({length:6},(_,t)=>entry.map(target=>{let d=Array(W*H).fill(30),q=[target];d[target]=0;for(let i=0;i<q.length;i++)for(let j of graph[t][q[i]])if(d[j]===30){d[j]=d[q[i]]+1;q.push(j)}return d}));
 const kingRoute=i=>distance[i];
 function candidateCounts(v,s){let dead=v.dead[s],n=v.renounced[s],out=[],publicCounts=Array(6).fill(0);for(let t=2;t<6;t++)publicCounts[t]=(v.log||[]).filter(m=>m===side(s)+" ha renunciat al tron: Hereu → "+types[t]+".").length;let exact=publicCounts.reduce((a,b)=>a+b,0)===n;function go(t,left,extra){if(t===6){if(left)return;let c=baseCounts.map((x,k)=>x-dead[k]+extra[k]);c[0]+=(v.crowned[s]?1:0);c[1]-=n+(v.crowned[s]?1:0);if(c.every(x=>x>=0))out.push(c);return}for(let k=0;k<=Math.min(left,dead[t]);k++){if(exact&&k!==publicCounts[t])continue;extra[t]=k;go(t+1,left-k,extra)}}go(2,n,Array(6).fill(0));return out}
 // Public motion history is evidence, not proof: orthodox-only pieces may be several types.
 function behaviorWeight(v,p,i,t){
  const m=p.motion||{},orth=m.orth||0,diag=m.diag||0,long=m.long||0;
  let n=1;
  if(t===3&&long)n*=3;
  if(t===2&&diag&&!orth)n*=1+Math.min(1.3,diag*.23);
  if(t===1&&!diag&&!long)n*=1+Math.min(1.7,orth*.20);
  if(t===0){n*=1+Math.min(3,Math.max(0,m.towardGate||0)*.35);n*=1+Math.max(0,5-distance[i])*.28}
  if((t===4||t===5)&&diag&&orth)n*=1.35;
  return n;
 }
 function sample(v,s){
  let enemy=1-s,b=v.board.map(p=>p?{...p,possible:p.possible?.slice()||[0,1,2,3,4,5]}:null),items=[];
  b.forEach((p,i)=>{if(p&&p.s===enemy){let cand=p.t!==null?[p.t]:p.possible.filter(t=>t!==0||v.crowned[enemy]);items.push({i,cand})}});
  items.sort((a,b)=>a.cand.length-b.cand.length||Math.random()-.5);
  for(let counts of shuffle(candidateCounts(v,enemy))){
   if(counts.reduce((a,b)=>a+b,0)!==items.length)continue;
   let c=counts.slice(),memo=new Set(),chosen=[],nodes=0;
   function assign(k){if(k===items.length)return true;if(++nodes>2500)return false;let key=k+":"+c.join("");if(memo.has(key))return false;
    let item=items[k],p=b[item.i],ts=item.cand.filter(t=>c[t]>0).map(t=>({t,score:Math.pow(Math.random(),1/Math.max(.05,c[t]*behaviorWeight(v,p,item.i,t)))})).sort((a,b)=>b.score-a.score);
    for(let {t} of ts){c[t]--;chosen[k]=t;if(assign(k+1))return true;c[t]++}memo.add(key);return false}
   if(assign(0)){items.forEach((x,k)=>b[x.i].t=chosen[k]);let pool=v.pool.map(a=>a.slice());for(let t=2;t<6;t++)pool[enemy][t]=Math.max(0,v.dead[enemy][t]-(counts[t]-baseCounts[t]+v.dead[enemy][t]));return {...v,board:b,pool,crowned:v.crowned.slice(),renounced:v.renounced.slice(),winner:null}}
  }
  // Old archives or incomplete evidence: use candidate identities, never hidden truth.
  let kingAssigned=items.some(x=>x.cand.length===1&&x.cand[0]===0);
  for(let {i,cand} of items){let choices=cand.filter(t=>t!==0||!kingAssigned);if(!choices.length)choices=cand.length?cand:[1,2,3,4,5];let t=choices[Math.floor(Math.random()*choices.length)];b[i].t=t;if(t===0)kingAssigned=true}
  return {...v,board:b,pool:v.pool.map(a=>a.slice()),crowned:v.crowned.slice(),renounced:v.renounced.slice(),winner:null}
 }
 function advance(g,a){let b=g.board.slice(),p=b[a.i],s=g.turn,q=b[a.j],win=null,cap=false,crowned=g.crowned.slice(),renounced=g.renounced.slice(),pool=g.pool.map(a=>a.slice());let t=p.t;
  if(a.kind==="move"){if(!q||matrix[t][q.t]){b[a.j]=p;b[a.i]=null;if(q){cap=true;pool[q.s][q.t]++;if(q.t===0)win=s}if(t===0&&doors.includes(a.j))win=s}else if(g.rules===1&&matrix[q.t][t]){b[a.i]=null;pool[s][t]++;cap=true;if(t===0)win=1-s}}
  else if(a.kind==="inspect"){
   const bonus=spyBonus(g,q);
   b[a.i]={...p,known:true,maybe:false,possible:[p.t]};
   b[a.j]={...q,known:true,maybe:false,possible:[q.t]};
   if(bonus)return {...g,board:b,bonusMove:true};
  }
  else if(a.kind==="crown"){b[a.i]={...p,t:0};crowned[s]=true}
  else if(a.kind==="convert"){b[a.i]={...p,t:a.t};pool[s][a.t]--;renounced[s]++}
  if(win===null)for(let k=0;k<2;k++)if(!crowned[k]&&!b.some(p=>p&&p.s===k&&p.t===1))win=1-k;
  let quiet=cap?0:g.quiet+1;if(win===null&&quiet>=60)win=-1;
  return {...g,board:b,turn:1-s,crowned,renounced,pool,quiet,winner:win,bonusMove:false}
 }
 function evaluate(g,s){
  if(g.winner!==null)return g.winner===-1?0:g.winner===s?10000:-10000;
  let b=g.board,score=[0,0],territory=[new Set(),new Set()],bestHeir=[30,30],king=[-1,-1],threat=[0,0],royalThreat=[0,0],gateCover=[[0,0],[0,0]],gateNear=[[30,30],[30,30]],nHeir=[0,0],nearHeirs=[[30,30],[30,30]],exposed=new Set();
  for(let i=0;i<b.length;i++){let p=b[i];if(!p)continue;let k=p.s,t=p.t,reach=destinations(b,i,t);score[k]+=val[t];let row=Math.floor(i/W),central=Math.max(0,6-Math.abs(row-6));
   if(t===0)king[k]=i;
   if(t===1){nHeir[k]++;bestHeir[k]=Math.min(bestHeir[k],kingRoute(i));for(let j=0;j<2;j++)nearHeirs[k][j]=Math.min(nearHeirs[k][j],paths[1][j][i]+1)}
   if(t!==0&&t!==1){score[k]+=central*(t===2||t===5?1.12:.85)+reach.length*.17;
    if(central>=4)score[k]+=1.3;
    for(let j of reach)if(Math.abs(Math.floor(j/W)-6)<=2&&j%W>=2&&j%W<=6)territory[k].add(j);
    for(let j=0;j<2;j++){let d=paths[t][j][i];if(matrix[t][0]){gateNear[k][j]=Math.min(gateNear[k][j],d);if(reach.includes(entry[j]))gateCover[k][j]+=1}
     if(i===doors[j]&&!matrix[0][t])gateCover[k][j]+=1.25;
     if(i===entry[j]&&!matrix[0][t])gateCover[k][j]+=.65;
    }}
   let support=0;for(let j of reach){let q=b[j];if(!q)continue;if(q.s===k){support++;continue}if(matrix[t][q.t]){let value=val[q.t];if(q.t===0)royalThreat[k]++;else{threat[k]=Math.max(threat[k],value);exposed.add(j)}score[k]+=q.t===0?8:Math.min(2.2,value*.10)}}if(t!==0)score[k]+=Math.min(2,support)*.16;
  }
  // A small tactical penalty for leaving pieces available to a legal capture. Count each piece once.
  for(let i of exposed){let p=b[i];score[p.s]-=val[p.t]*(g.turn!==p.s?.105:.025)}
  for(let k=0;k<2;k++){let enemy=1-k;
   if(king[k]>=0){let i=king[k],d=kingRoute(i);score[k]+=30-3.1*d;let legal=destinations(b,i,0).filter(j=>!b[j]||b[j].s!==k&&matrix[0][b[j].t]);score[k]+=legal.length*.65;
    if(legal.some(j=>doors.includes(j)))score[k]+=g.turn===k?170:36;
    if(royalThreat[enemy])score[k]-=g.turn===enemy?450:24;
    for(let j=0;j<2;j++){let door=b[doors[j]],approach=b[entry[j]];if(door&&door.s===enemy&&!matrix[0][door.t])score[k]-=paths[0][j][i]<4?9:3;if(approach&&approach.s===enemy&&!matrix[0][approach.t])score[k]-=paths[0][j][i]<4?6:2}
   }else{score[k]+=Math.max(0,11-bestHeir[k])*1.15+Math.min(nHeir[k],3)*.65}
   for(let j=0;j<2;j++){let pressure=king[enemy]>=0?clamp(2.6-paths[0][j][king[enemy]]*.22,.8,2.6):clamp(1.6-nearHeirs[enemy][j]*.08,.75,1.6);
    let block=b[entry[j]],door=b[doors[j]];
    score[k]+=pressure*(Math.max(0,8-gateNear[k][j])*2.4+Math.min(2,gateCover[k][j])*5.0);
    if(block&&block.s===k&&!matrix[0][block.t])score[k]+=pressure*6;
    if(door&&door.s===k&&!matrix[0][door.t])score[k]+=pressure*5}
   if(king[k]>=0){
    let routePlans=[];
    for(let j=0;j<2;j++){let i=king[k],route=paths[0][j][i]+1,cost=0;for(let target of [entry[j],doors[j]]){let blocker=b[target];if(!blocker||blocker.s===k||matrix[0][blocker.t])continue;
      let nearest=30;for(let z=0;z<b.length;z++){let p=b[z];if(!p||p.s!==k||p.t===0||!matrix[p.t][blocker.t])continue;
        // Approach a square from which the blocker can be captured.
        for(let from of graph[p.t][target]){let d=Math.abs(z%W-from%W)+Math.abs(Math.floor(z/W)-Math.floor(from/W));if(p.t===2&&((z%W+Math.floor(z/W))%2!==((from%W+Math.floor(from/W))%2)))continue;nearest=Math.min(nearest,d)}
      }cost+=3+Math.min(10,nearest)*.85
    }routePlans.push(route*1.6+cost)}
    score[k]-=Math.min(...routePlans)*.85;
   }
   score[k]+=territory[k].size*.55;
   score[k]+=(g.turn===k?.55:.12)*threat[k];
   if(royalThreat[k]&&g.turn===k)score[k]+=180;
  }
  return score[s]-score[1-s];
 }
 function key(a){return a.kind+":"+a.i+":"+a.j+":"+a.t}
 function quick(g,a){
  let p=g.board[a.i],t=p.t,s=g.turn,q=g.board[a.j];if(a.kind==="inspect")return -2;if(a.kind==="convert")return val[a.t]-val[1]+1;if(a.kind==="crown")return 8-kingRoute(a.i);
  if(q&&matrix[t][q.t])return q.t===0?10000:25+val[q.t];if(q)return -12;
  if(t===0&&doors.includes(a.j))return 10000;
  let d=kingRoute(a.i)-kingRoute(a.j),score=d*(t===0?6:t===1?2:1);
  if(t===2||t===5){for(let j=0;j<2;j++)score+=(paths[t][j][a.i]-paths[t][j][a.j])*1.4;
   if(g.crowned[1-s]){let k=g.board.findIndex(p=>p&&p.s!==s&&p.t===0);if(k>=0){score+=(dist(a.i,k)-dist(a.j,k))*2;if(destinations(g.board,a.j,t).includes(k))score+=35}}}
  if(t!==0&&doors.includes(a.j)&&!matrix[0][t])score+=5;
  return score;
 }
 function continuation(g,s,depth,plan=null){if(g.winner!==null||depth===0)return evaluate(g,s)+planValue(g,s,plan);let list=actions(g);if(!list.length)return g.turn===s?-10000:10000;
  let maximize=g.turn===s,top=list.map(a=>({a,n:quick(g,a)+planMove(g,a,s,plan)})).sort((a,b)=>b.n-a.n).slice(0,depth===2?4:3);let best=maximize?-Infinity:Infinity;
  for(let {a} of top){let n=continuation(advance(g,a),s,depth-1,plan);best=maximize?Math.max(best,n):Math.min(best,n)}
  return best;
 }
  function winningMove(z,sideToMove){
   if(z.winner!==null)return z.winner===sideToMove;
   const b=z.board,opponent=1-sideToMove;
   const king=b.findIndex(p=>p&&p.s===opponent&&p.t===0);
   const heirCount=z.crowned[opponent]?0:b.filter(p=>p&&p.s===opponent&&p.t===1).length;
   const lastHeir=heirCount===1?b.findIndex(p=>p&&p.s===opponent&&p.t===1):-1;
   for(let i=0;i<b.length;i++){const p=b[i];if(!p||p.s!==sideToMove)continue;
    if(p.t===0&&destinations(b,i,0).some(j=>doors.includes(j)&&(!b[j]||b[j].s!==sideToMove&&matrix[0][b[j].t])))return true;
    if(king>=0&&matrix[p.t][0]&&destinations(b,i,p.t).includes(king))return true;
    if(lastHeir>=0&&matrix[p.t][1]&&destinations(b,i,p.t).includes(lastHeir))return true;
   }
   return false;
  }
 // Strategic objectives and persistent, distinct piece assignments.
 const planning={
  easy:{goals:["centre","guard","escape"],roles:1,commit:2,weight:.65},
  normal:{goals:["centre","guard","escape","escort"],roles:2,commit:3,weight:.9},
  hard:{goals:["centre","guard","escape","escort","pressure","clear"],roles:3,commit:4,weight:1.15},
  master:{goals:["centre","guard","escape","escort","pressure","clear","switch"],roles:5,commit:5,weight:1.4}
 };
 const routeCache=new Map();
 function routeTo(t,target){
  const k=t+":"+target;if(routeCache.has(k))return routeCache.get(k);
  let d=Array(W*H).fill(30),q=[target];d[target]=0;
  for(let n=0;n<q.length;n++)for(const j of graph[t][q[n]])if(d[j]===30){d[j]=d[q[n]]+1;q.push(j)}
  routeCache.set(k,d);return d;
 }
 function makePlan(g,s,level="hard",profile="balanced",previous=null){
  const v=view(g,s),cfg=planning[level]||planning.normal,b=v.board,own=[],enemy=[];
  b.forEach((p,i)=>{if(p)(p.s===s?own:enemy).push({p,i})});
  const royal=own.find(x=>x.p.t===0),heirs=own.filter(x=>x.p.t===1);
  const suspects=enemy.filter(x=>x.p.t===0||x.p.t===null&&x.p.possible.includes(v.crowned[1-s]?0:1)||!v.crowned[1-s]&&x.p.t===1);
  const threat=suspects.map(x=>({ ...x,gate:paths[0][0][x.i]<=paths[0][1][x.i]?0:1,d:distance[x.i],confidence:x.p.t===0?1:Math.min(1,behaviorWeight(v,x.p,x.i,v.crowned[1-s]?0:1)/Math.max(1,x.p.possible.length))})).sort((a,b)=>(a.d+(1-a.confidence)*2)-(b.d+(1-b.confidence)*2))[0];
  const urgent=!!(v.crowned[1-s]&&threat&&threat.d<=4);
  const material=own.length-enemy.length;
  const center=own.filter(x=>x.p.t>1&&Math.abs(Math.floor(x.i/W)-6)<=2).length;
  const gateOptions=[0,1].map(j=>{
   let lead=royal||heirs.slice().sort((a,b)=>paths[1][j][a.i]-paths[1][j][b.i])[0];
   let cost=lead?paths[lead.p.t][j][lead.i]:30;
   for(let target of [entry[j],doors[j]]){let q=b[target];if(q&&q.s!==s)cost+=q.t!==null&&matrix[0][q.t]?1:5;else if(q&&q.id!==lead?.p.id)cost+=2}
   for(let x of enemy)if(destinations(b,x.i,x.p.t??5).includes(entry[j]))cost+=1.2;
   return {j,lead,cost};
  }).sort((a,b)=>a.cost-b.cost);
  const preferred=gateOptions[0],other=gateOptions[1];
  let scores={centre:12-center*1.6+(v.round<16?4:0),guard:urgent?45:threat&&threat.d<=5?19:8,escape:royal?24:preferred.cost<=5?16:7,escort:royal?27:heirs.length?13:-20,pressure:12+material*1.5+(v.crowned[1-s]?5:0),clear:preferred.cost>5&&royal?29:9,switch:royal&&previous&&previous.gate!==preferred.j&&other.cost-preferred.cost>=3?34:0};
  if(profile==="aggressive")scores.pressure+=5,scores.centre+=3;
  if(profile==="defensive")scores.guard+=6;
  if(profile==="rush")scores.escape+=6,scores.escort+=3;
  if(profile==="unpredictable")scores.centre+=Math.sin(v.round*.7)*3,scores.pressure+=Math.cos(v.round*.7)*3;
  if(!royal&&!heirs.length)scores.escape=scores.escort=scores.clear=scores.switch=-100;
  if(previous&&cfg.goals.includes(previous.kind)&&previous.level===level&&v.round>=previous.since&&v.round-previous.since<=cfg.commit*2)scores[previous.kind]+=4;
  let kind=urgent?"guard":cfg.goals.slice().sort((a,b)=>scores[b]-scores[a])[0];
  let gate=kind==="guard"?(threat?.gate??preferred.j):preferred.j;
  if(previous&&previous.kind===kind&&previous.level===level&&kind!=="guard"&&kind!=="switch"&&v.round>=previous.since&&v.round-previous.since<=cfg.commit*2&&gateOptions.find(x=>x.j===previous.gate)?.cost<=preferred.cost+2)gate=previous.gate;
  const lead=gateOptions.find(x=>x.j===gate).lead,roles=[],used=new Set();
  function assign(role,targets,filter,weight,preferredId){
   if(roles.length>=cfg.roles)return;
   let options=[];for(const x of own){if(used.has(x.p.id)||!filter(x.p))continue;for(let target of targets){if(walls.has(target)||target<0||target>=W*H||roles.some(r=>r.target===target))continue;const d=routeTo(x.p.t,target)[x.i];if(d>=30)continue;const occ=b[target];let cost=d+(occ&&occ.id!==x.p.id?(occ.s===s?3:2):0)-(x.p.id===preferredId?1.8:0);options.push({x,target,cost})}}
   options.sort((a,b)=>a.cost-b.cost);let best=options[0];if(!best)return;
   used.add(best.x.p.id);roles.push({id:best.x.p.id,t:best.x.p.t,role,target:best.target,weight});
  }
  const oldId=role=>previous?.kind===kind&&previous.gate===gate?previous.roles?.find(r=>r.role===role)?.id:null;
  const guardType=p=>p.t>0&&!matrix[0][p.t],fighter=p=>p.t===2||p.t===5,active=p=>p.t>1;
  const nearGate=j=>[entry[j],...adj(entry[j]).filter(i=>!doors.includes(i))];
  const centres=[47,48,49,50,51,56,57,58,59,60,65,66,67,68,69].filter(i=>!walls.has(i));
  if(kind==="guard"){
   assign("block",[doors[gate],entry[gate]],guardType,3.8,oldId("block"));
   assign("intercept",threat?graph[0][threat.i].concat(nearGate(gate)):nearGate(gate),fighter,3,oldId("intercept"));
   assign("otherGate",[doors[1-gate],entry[1-gate]],guardType,2.1,oldId("otherGate"));
  }else if(["escape","escort","clear","switch"].includes(kind)){
   if(kind==="clear"||kind==="escort"||kind==="switch"){
    let blockers=[entry[gate],doors[gate]].filter(i=>b[i]&&b[i].s!==s);
    const target=blockers[0]??entry[gate],q=b[target];
    const canClear=p=>q&&Number.isInteger(q.t)?p.t>1&&!!matrix[p.t][q.t]:fighter(p);
    assign("clear",[target,...adj(target)].filter(i=>i!==doors[gate]||blockers.includes(i)),canClear,3.1,oldId("clear"));
   }
   if(lead)assign("royal",[doors[gate]],p=>p.id===lead.p.id,royal?3.5:2.6,lead.p.id);
   assign("escort",nearGate(gate).filter(i=>i!==entry[gate]),fighter,2.4,oldId("escort"));
  }else if(kind==="pressure"){
   const targets=enemy.filter(x=>x.p.t!==null?x.p.t===0||x.p.t===1:x.p.possible.includes(1)||x.p.possible.includes(0)).sort((a,b)=>distance[a.i]-distance[b.i]).slice(0,3).map(x=>x.i);
   assign("pressure",targets.length?targets:centres,p=>p.t===5||p.t===4||p.t===2,2.8,oldId("pressure"));
   assign("support",centres,active,1.9,oldId("support"));
  }else{
   assign("centre",centres,active,2.6,oldId("centre"));
   assign("support",centres.filter(i=>!roles.some(r=>r.target===i)),active,2,oldId("support"));
  }
  assign("reserve",[doors[1-gate],entry[1-gate]],guardType,1.7,oldId("reserve"));
  assign("reinforce",centres.filter(i=>!roles.some(r=>r.target===i)),active,1.3,oldId("reinforce"));
  assign("secondLine",centres.filter(i=>!roles.some(r=>r.target===i)),active,1.1,oldId("secondLine"));
  return {kind,gate,roles,level,since:previous?.kind===kind&&previous.gate===gate&&previous.level===level&&previous.since<=v.round?previous.since:v.round,round:v.round,urgent};
 }
 function planValue(g,s,plan){
  if(g.winner!==null||!plan)return 0;
  let n=0;for(let r of plan.roles){let i=g.board.findIndex(p=>p&&p.s===s&&p.id===r.id);if(i<0){n-=r.weight*4;continue}
   let p=g.board[i],d=routeTo(p.t,r.target)[i];n+=r.weight*(10-Math.min(14,d));
   if(i===r.target)n+=r.weight*1.5;
   if(r.role==="royal"&&p.t===0)n+=r.weight*1.5;
  }
  return n*(planning[plan.level]?.weight||1);
 }
 function planMove(g,a,s,plan){
  if(!plan||g.turn!==s)return 0;
  const p=g.board[a.i],r=plan.roles.find(r=>r.id===p?.id);if(!r)return 0;
  if(a.kind==="crown"&&r.role==="royal")return 3;
  if(a.kind!=="move")return 0;
  const d=routeTo(p.t,r.target);return clamp((d[a.i]-d[a.j])*r.weight,-5,5);
 }
 // Personality preferences are bounded: forced wins and safety always outrank style.
 function personalityBias(v,a,s,profile){
  if(profile==="balanced")return 0;
  let p=v.board[a.i],q=v.board[a.j],t=p.t;
  if(a.kind==="inspect")return profile==="defensive"?.5:profile==="rush"?-1.6:-.9;
  if(a.kind==="crown")return profile==="rush"?5:profile==="defensive"?-1:0;
  if(a.kind==="convert")return profile==="aggressive"&&a.t===5?2.5:0;
  if(a.kind!=="move")return 0;
  const forward=(Math.floor(a.j/W)-Math.floor(a.i/W))*(s===0?-1:1);
  const progress=distance[a.i]-distance[a.j];
  const center=i=>Math.max(0,6-Math.abs(Math.floor(i/W)-6));
  const central=center(a.j)-center(a.i);
  const capture=q&&q.s!==s?(q.t===null?(q.possible||[1,2,3,4,5]).filter(u=>matrix[t][u]).length/Math.max(1,q.possible?.length||5):Number(!!matrix[t][q.t])):0;
  if(profile==="aggressive")return 3.2*capture+(t===2||t===5?1.5:0.6)*Math.max(0,forward)+.7*central;
  if(profile==="defensive"){const useful=t!==0&&!matrix[0][t]||matrix[t][0];let route=useful?Math.max(...paths[t].map(d=>d[a.i]-d[a.j])):0;return 1.8*route+2*Number(useful&&doors.includes(a.j))+.6*capture;}
  if(profile==="rush")return (t===0?3.5:t===1&&!v.crowned[s]?2.3:.4)*progress+(t===1&&!v.crowned[s]?1.3:0)*Math.max(0,forward);
  if(profile==="unpredictable")return 2.8*(Math.random()-.5)+.6*central;
  return 0;
 }
 // Master uses an independent bounded search on plausible positions.
 // Evaluate a sampled bonus as a pair of legal actions, not as a skipped enemy reply.
 function inspectFollowUp(z,s,plan){
  if(!z.bonusMove)return z;
  let best=z,score=-Infinity;
  for(const a of actions(z)){
   const n=advance(z,a);
   const v=evaluate(n,s)+planValue(n,s,plan)-(n.winner===null&&winningMove(n,1-s)?10000:0);
   if(v>score){best=n;score=v}
  }
  return best;
 }
 function masterRank(g,s,profile="balanced",plan=null){
  const v=view(g,s),list=actions(v,s);if(!list.length)return [];
  const scenes=Array.from({length:9},()=>sample(v,s));
  const ev=(z)=>evaluate(z,s)+planValue(z,s,plan)+(z.winner===null?105*((!z.crowned[s]?1:0)-(!z.crowned[1-s]?1:0)):0);
  const roots=scenes.map(ev);
  const aggregate=values=>{let avg=values.reduce((a,b)=>a+b,0)/values.length;return .74*avg+.26*Math.min(...values)};
  const penalty=a=>{if(a.kind!=="move")return 0;let forward=side(s)+": "+coord(a.i)+" → "+coord(a.j),back=side(s)+": "+coord(a.j)+" → "+coord(a.i);return (g.log||[]).slice(0,24).reduce((n,m)=>n+(m.startsWith(forward)?2:m.startsWith(back)?1:0),0)*(1+g.quiet/70)};
  const info=a=>observationValue(v,a,s)+personalityBias(v,a,s,profile);
  // Detect decisive next-turn moves directly, including royal escape and capture.

  let ranked=list.map(a=>{let next=scenes.map(z=>inspectFollowUp(advance(z,a),s,plan)),values=next.map((z,k)=>ev(z)-roots[k]);let losses=next.filter(z=>z.winner===1-s||z.winner===null&&winningMove(z,1-s)).length;return {a,n:aggregate(values)+info(a)-penalty(a)-wastedAction(v,a,s)-650*losses/scenes.length,immediate:a.kind!=="inspect"&&next.every(z=>z.winner===s),losses,next}});
  ranked.sort((a,b)=>Number(b.immediate)-Number(a.immediate)||a.losses-b.losses||b.n-a.n);
  if(ranked[0].immediate)return ranked.map(({next,...r})=>r);
  function search(z,depth,alpha,beta,budget){
   if(z.winner!==null||depth===0||budget.n<=0)return ev(z);
   let legal=actions(z);if(!legal.length)return z.turn===s?-10000:10000;
   let max=z.turn===s,king=z.board.findIndex(p=>p&&p.s===z.turn&&p.t===0);
   if(winningMove(z,z.turn))return max?10000:-10000;
   let ordered=legal.map(a=>({a,n:quick(z,a)+planMove(z,a,s,plan)+(a.kind==="move"&&a.i===king?5:0)})).sort((a,b)=>b.n-a.n);
   // When a decisive reply is possible, consider every legal defence, not just captures.
   if(winningMove(z,1-z.turn)){
    let safe=[];
    for(let item of ordered){let next=advance(z,item.a);if(next.winner===z.turn||next.winner===-1||next.winner===null&&(next.bonusMove||!winningMove(next,next.turn)))safe.push({...item,next})}
    if(!safe.length)return max?-10000:10000;
    ordered=safe;
   }
   let selected=ordered.slice(0,depth>=3?5:6);
   if(king>=0){for(let q of ordered.filter(q=>q.a.kind==="move"&&q.a.i===king).slice(0,3))if(!selected.includes(q))selected.push(q)}
   // Rank candidate successors by static evaluation before deeper alpha-beta search.
   selected=selected.map(item=>({...item,next:item.next||advance(z,item.a)}));
   for(let item of selected)item.order=ev(item.next)*(max?1:-1);
   selected.sort((a,b)=>b.order-a.order);
   let best=max?-Infinity:Infinity;
   for(let {next} of selected){if(budget.n--<=0)break;let value=search(next,depth-1,alpha,beta,budget);if(max){best=Math.max(best,value);alpha=Math.max(alpha,best)}else{best=Math.min(best,value);beta=Math.min(beta,best)}if(beta<=alpha)break}
   return Number.isFinite(best)?best:ev(z)
  }
  let top=ranked.filter(r=>r.losses===ranked[0].losses).slice(0,13);
  for(let r of top){let values=r.next.map((z,k)=>search(z,2,-Infinity,Infinity,{n:45})-roots[k]);r.n=.25*r.n+.75*aggregate(values)+info(r.a)*.5-penalty(r.a)*.5-wastedAction(v,r.a,s)*.5}
  top.sort((a,b)=>b.n-a.n);let finalists=top.slice(0,5);
  for(let r of finalists){let values=r.next.map((z,k)=>search(z,4,-Infinity,Infinity,{n:155})-roots[k]);r.n=.32*r.n+.68*aggregate(values)+info(r.a)*.5-penalty(r.a)*.5-wastedAction(v,r.a,s)*.5-350*r.losses/scenes.length;r.searched=true}
  let floor=Math.min(...finalists.map(r=>r.n));for(let r of ranked)if(!finalists.includes(r))r.n=Math.min(r.n,floor-.01);
  return ranked.sort((a,b)=>a.losses-b.losses||b.n-a.n).map(({next,...r})=>r)
 }
 // Information is useful only when it changes a decision.
 function observationValue(v,a,s){
  const q=v.board[a.j];if(!q||q.s===s||q.t!==null)return 0;
  const n=q.possible?.length||3,royal=v.crowned[1-s]&&q.possible.includes(0),near=distance[a.j]<=4;
  if(a.kind!=="inspect")return .35*Math.log2(n);
  return -1.6+.45*Math.log2(n)+(royal&&near?2.5:0);
 }
 function publicGateRisk(v,s){
  const crowned=v.crowned[1-s];
  let candidates=[];
  for(let i=0;i<v.board.length;i++){
   let p=v.board[i];if(!p||p.s===s)continue;
   let t=crowned?0:1;
   if(!(p.t===t||p.t===null&&p.possible.includes(t)))continue;
   if(!crowned&&(home(i,p.s)||distance[i]>7))continue;
   candidates.push({i,w:p.t===t?(crowned?100:2):behaviorWeight(v,p,i,t)/Math.max(1,p.possible.length)});
  }
  let sum=candidates.reduce((n,p)=>n+p.w,0)||1,risk=0;
  for(let {i,w} of candidates)for(let j=0;j<2;j++){
   let d=paths[0][j][i],block=v.board[entry[j]],door=v.board[doors[j]];
   if(block&&block.s===s&&!matrix[0][block.t]||door&&door.s===s&&!matrix[0][door.t])continue;
   let nearest=30,guards=0;
   for(let k=0;k<v.board.length;k++){
    let q=v.board[k];if(!q||q.s!==s)continue;
    if(!matrix[0][q.t])nearest=Math.min(nearest,paths[q.t][j][k]);
    if(matrix[q.t][0]){
     if(destinations(v.board,k,q.t).includes(i))guards+=2;
     if(destinations(v.board,k,q.t).includes(entry[j]))guards++;
    }
   }
   let urgency=Math.max(0,8-d);
   risk+=w/sum*urgency*(5+4*Math.max(0,Math.min(7,nearest)-d)+Math.min(8,nearest)*1.8)/(1+guards*.8);
  }
  return risk*(crowned?1:.45);
 }

 function wastedAction(v,a,s){let q=v.board[a.j],p=v.board[a.i];if(!q||q.s===s||q.t===null||q.t===undefined)return 0;if(a.kind==="inspect")return 2;if(a.kind==="move"&&!matrix[p.t][q.t])return 4;return 0}
 function strategyRank(g,s,level="hard",profile="balanced",plan=null){
  plan=plan&&plan.round===g.round&&plan.level===level?plan:makePlan(g,s,level,profile,plan);
  if(level==="master")return masterRank(g,s,profile,plan);
  const v=view(g,s);let list=actions(v,s);if(!list.length)return [];
  if(level==="easy")list=list.filter(a=>a.kind!=="inspect");
  if(level==="normal"&&list.some(a=>a.kind==="inspect")){
   const recent=(v.log||[]).slice(0,22).some(line=>line.startsWith(side(s)+": inspecció a "));
   const targets=recent?[]:[...new Set(list.filter(a=>a.kind==="inspect"&&v.board[a.j]?.t===null).map(a=>a.j))];
   const likely=new Set();
   if(targets.length){
    // Work from public information and sampled possibilities, never reveal actual enemy types.
    const beliefs=Array.from({length:8},()=>sample(v,s));
    for(const j of targets){
     const votes=Array(6).fill(0);
     for(const z of beliefs){const t=z.board[j]?.t;if(Number.isInteger(t))votes[t]++}
     // Usually require a strong identification. Check a credible royal threat near a door
     // even if its identity is less certain, where the information can change the next move.
     if(Math.max(...votes)>=6||v.crowned[1-s]&&distance[j]<=3&&votes[0]>=4)likely.add(j);
    }
   }
   list=list.filter(a=>a.kind!=="inspect"||likely.has(a.j));
  }
  if(!list.length)return [];
  const ns=level==="hard"?5:level==="normal"?3:2,scenes=Array.from({length:ns},()=>sample(v,s)),origin=scenes.map(z=>evaluate(z,s)+planValue(z,s,plan));
  const repetition=a=>{if(a.kind!=="move")return 0;let text=side(s)+": "+coord(a.i)+" → "+coord(a.j),reverse=side(s)+": "+coord(a.j)+" → "+coord(a.i);return (g.log||[]).slice(0,24).reduce((n,m)=>n+(m.startsWith(text)?2:m.startsWith(reverse)?1.2:0),0)*(1+g.quiet/70)};
  const aggregate=vals=>vals.reduce((a,b)=>a+b,0)/vals.length*(level==="easy"?.92:.78)+Math.min(...vals)*(level==="easy"?.08:.22);
  let baseRisk=publicGateRisk(v,s);
  let ranked=list.map(a=>{let next=scenes.map(z=>inspectFollowUp(advance(z,a),s,plan)),values=next.map((z,k)=>evaluate(z,s)+planValue(z,s,plan)-origin[k]),losses=next.filter(z=>z.winner===1-s||z.winner===null&&winningMove(z,1-s)).length;
   let info=observationValue(v,a,s)+personalityBias(v,a,s,profile),penalty=repetition(a)+wastedAction(v,a,s);
   // Direct public evidence protects against a royal escape even if sampling misses that identity.
   let moved=next[0],publicBoard=moved.board.map(p=>p&&p.s!==s?v.board.find(q=>q&&q.id===p.id)||p:p);
   let risk=publicGateRisk({...v,board:publicBoard},s);
   return {a,n:aggregate(values)+info-penalty+baseRisk-risk-900*losses/ns,info,penalty,losses,risk,next,immediate:a.kind!=="inspect"&&next.every(z=>z.winner===s)};
  });
  ranked.sort((a,b)=>Number(b.immediate)-Number(a.immediate)||a.losses-b.losses||b.n-a.n);
  if(ranked[0].immediate)return ranked.map(({next,...r})=>r);
  let minLoss=ranked[0].losses,eligible=ranked.filter(r=>r.losses===minLoss);
  if(level!=="easy"){
   const top=eligible.slice(0,level==="hard"?10:6),depth=level==="hard"?2:1;
   for(let item of top){let vals=item.next.map((z,k)=>continuation(z,s,depth,plan)-origin[k]);item.n=.32*item.n+.68*aggregate(vals)+item.info*.5-item.penalty*.5+.68*(baseRisk-item.risk);item.searched=true}
   let floor=Math.min(...top.map(r=>r.n));for(let item of eligible)if(!top.includes(item))item.n=Math.min(item.n,floor-.01);
  }
  return ranked.sort((a,b)=>a.losses-b.losses||b.n-a.n).map(({next,...r})=>r);
 }
 function strategyChoose(g,s,level,profile="balanced",plan=null){
  let r=strategyRank(g,s,level,profile,plan);if(!r.length)return null;if(r[0].immediate)return r[0].a;
  if(level==="master")return r[0].a;
  let safe=r.filter(x=>x.losses===r[0].losses&&x.n>=r[0].n-(level==="easy"?2.4:level==="normal"?1.0:.15));
  let noise=level==="easy"?2.5:level==="normal"?.8:.08;
  return safe.map(x=>({a:x.a,n:x.n+Math.random()*noise})).sort((a,b)=>b.n-a.n)[0].a;
 }
 // Randomized deployments with several strategic styles and no fixed piece squares.
 function formation(s,level="hard",profile="balanced"){
  const cells=Array.from({length:W*H},(_,i)=>i).filter(i=>home(i,s));
  const style=profile==="rush"?0:profile==="aggressive"?1:profile==="defensive"?3:profile==="balanced"?2:Math.floor(Math.random()*5),flank=Math.random()<.5?0:W-1;
  const depth=i=>s===0?Math.floor(i/W)-(H-3):2-Math.floor(i/W);
  const lane=i=>Math.abs(i%W-flank);
  const weighted=(options,weight)=>{let weights=options.map(i=>Math.max(.15,weight(i))),r=Math.random()*weights.reduce((a,b)=>a+b,0);for(let k=0;k<options.length;k++){r-=weights[k];if(r<=0)return options[k]}return options[options.length-1]};
  function create(){
   const board=Array(W*H).fill(null),placements=[];
   // Every type can occupy any home square. Profiles only influence probabilities.
   let order=shuffle(roster);
   if(level==="master"||level==="hard")order=shuffle([1,1,1,1,2,2,2,5]).concat(shuffle([3,3,4,4,4,4]));
   for(let t of order){
    const i=weighted(cells.filter(i=>!board[i]),i=>{
     let d=depth(i),x=i%W,edge=Math.abs(x-4),n=1;
     if(t===1)n+=d===0?2.8:d===1?1.4:.35;
     if(t===2||t===5)n+=d===0?2.1:d===1?1.2:.3;
     if(t===3)n+=d===0?1.5:d===1?1.6:.6;
     if(t===4)n+=d===2?1.4:1;
     if(profile==="rush"&&t===1)n+=d===0?2.8:.2;
     if(profile==="aggressive"&&(t===2||t===5))n+=d===0?2.6:.3;
     if(profile==="defensive"&&t!==1)n+=edge*.65;
     if(style===0&&t===1)n+=edge*.42;
     if(style===1&&(t===2||t===5))n+=(W-1-lane(i))*.42;
     if(style===2&&(t===1||t===3))n+=(4-edge)*.48;
     if(style===3&&t===2)n+=edge*.5;
     if(style===4)n+=1.2;
     if(t===1){const other=placements.filter(p=>p.t===1);if(other.some(p=>dist(p.i,i)<=1))n*=.55}
     if(t===2){const other=placements.filter(p=>p.t===2);if(other.length&&other.every(p=>(p.i%W+Math.floor(p.i/W))%2===(x+Math.floor(i/W))%2))n*=.6}
     return n;
    });
    board[i]={s,t};placements.push({t,i});
   }
   let score=0,parity=new Set(),heirs=placements.filter(p=>p.t===1);
   for(let {t,i} of placements){
    let d=depth(i),free=destinations(board,i,t).filter(j=>!board[j]).length;
    score+=Math.min(free,4)*(t===1||t===2||t===5?1.1:.5);
    if(t===1)score+=(2-d)*1.5;
    if(t===2){parity.add((i%W+Math.floor(i/W))%2);score+=(2-d)*.75}
    if(t===5)score+=(2-d)*1.2;
   }
   score+=parity.size*3;
   // Cover both exits with separate, mobile pieces even on beginner difficulty.
   for(let j=0;j<2;j++){let nearest=30,attacker=30;for(let {t,i} of placements){if(!matrix[0][t])nearest=Math.min(nearest,paths[t][j][i]);if(matrix[t][0])attacker=Math.min(attacker,paths[t][j][i]);}score+=Math.max(0,8-nearest)*2.8+Math.max(0,8-attacker)*1.6;}
   for(let a=0;a<heirs.length;a++)for(let b=a+1;b<heirs.length;b++)score+=Math.min(4,dist(heirs[a].i,heirs[b].i))*.4;
   score+=Math.max(0,8-Math.min(...heirs.map(p=>kingRoute(p.i))))*.6;
   return {placements,score};
  }
  if(level==="easy"){const options=Array.from({length:4},create).sort((a,b)=>b.score-a.score);return options[Math.floor(Math.random()*2)].placements;}
  if(level==="normal"){const options=Array.from({length:6},create).sort((a,b)=>b.score-a.score);return options[Math.floor(Math.random()*3)].placements;}
  const candidates=Array.from({length:level==="master"?36:14},create).sort((a,b)=>b.score-a.score);
  // Sample among several strong alternatives rather than always selecting the same template.
  const top=candidates.slice(0,level==="master"?5:7);
  return top[Math.floor(Math.random()*top.length)].placements;
 }

 return {rank:strategyRank,choose:strategyChoose,formation,sample,advance,evaluate,plan:makePlan};
}
 function glyph(t){
 const shapes=[
 '<path fill="currentColor" stroke="none" d="M5 11 13 17 20 7 27 17 35 11 31 28H9Z"/><path d="M9 33h22M11 28h18" stroke-width="2.7"/><g fill="currentColor" stroke="none"><circle cx="5" cy="8" r="2.7"/><circle cx="20" cy="4" r="2.7"/><circle cx="35" cy="8" r="2.7"/></g><path d="m20 19 2 3-2 3-2-3Z" fill="#573e18" stroke="none"/>',
 '<path fill="currentColor" stroke="none" d="M20 3C10 12 13 20 18 24H11C4 22 3 16 7 12c-10 4-7 17 7 18l3-3v5l-5 3h16l-5-3v-5l3 3c14-1 17-14 7-18 4 4 3 10-4 12h-7c5-4 8-12-2-21Z"/><path d="M11 26h18" stroke-width="2.8"/><path d="M20 8v14" stroke="#674a23" opacity=".8"/>',
 '<path fill="currentColor" stroke="none" d="m12 35 2-7 2-5-7 2-5-5 8-9 2-6 7 3 5-2 7 7 2 13-5 9Z"/><path d="M17 11 24 11 29 18 31 31M13 18l-3 3" stroke="#72501f" stroke-width="1.8"/><circle cx="17" cy="15" r="1.8" fill="#72501f" stroke="none"/><path d="M9 36h24" stroke-width="2.8"/>',
 '<path d="M3 20Q20 5 37 20Q20 35 3 20Z" fill="currentColor" stroke="none"/><circle cx="20" cy="20" r="8" fill="#714e20" stroke="none"/><circle cx="20" cy="20" r="4.3" fill="currentColor" stroke="none"/><circle cx="22" cy="18" r="1.5" fill="#fff5cb" stroke="none"/><path d="m7 11 3-4m23 4-3-4M20 5V2m-13 27 3 4m23-4-3 4" stroke-width="2.1"/>',
 '<path d="M20 36V8" stroke-width="2.5"/><path fill="currentColor" stroke="none" d="M20 4q-5 5 0 11 5-6 0-11ZM17 14Q6 8 7 18q3 7 11 5ZM23 14q11-6 10 4-3 7-11 5ZM17 24Q7 19 8 27q3 6 10 5ZM23 24q10-5 9 3-3 6-10 5Z"/><path d="m14 36 6-4 6 4" stroke-width="2"/>',
 '<path fill="currentColor" stroke="none" d="M20 3 35 13 31 29 20 37 9 29 5 13Z"/><path d="M9 15 18 18 16 25 10 23ZM31 15 22 18 24 25 30 23Z" fill="#735122" stroke="none"/><path d="M20 8v8m0 11v5" stroke="#735122" stroke-width="2.6"/><path d="m13 13 7 3 7-3" stroke="#735122" stroke-width="1.6"/>',
 '<path d="M20 3 36 20 20 37 4 20Z" fill="none" stroke-width="2.5"/><path d="M20 10 29 20 20 30 11 20Z" fill="currentColor" stroke="none"/><circle cx="20" cy="20" r="3.3" fill="#835b31" stroke="none"/>'];
 return '<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+(shapes[Number.isInteger(t)&&t>=0&&t<6?t:6])+'</svg>';
}
 const ai=strategic();
 return {types,symbols,roster,matrix,W,H,doors,walls,adj,home,neutral,side,coord,fresh,piece,setup,auto,actions,play,view,choose:ai.choose,rank:ai.rank,formation:ai.formation,plan:ai.plan,destinations,glyph}
}
if(typeof module!=="undefined")module.exports=engine;
