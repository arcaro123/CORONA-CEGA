function engine(){
 const types=["Rei","Hereu","Cavaller","Espia","Camperol","Assassí"],symbols=["♚","♙","♞","◉","♟","✦"];
 const roster=[1,1,1,1,2,2,2,3,3,4,4,4,4,5];
 const matrix=[[0,0,1,0,0,0],[0,0,0,0,0,1],[1,0,1,1,1,1],[0,0,0,1,1,1],[0,1,0,0,1,1],[1,1,1,1,1,1]];
 const W=9,H=13,doors=[54,62],walls=new Set([36,44,45,46,52,53,63,64,70,71,72,80]);
 const orth=[[1,0],[-1,0],[0,1],[0,-1]],diag=[[1,1],[1,-1],[-1,1],[-1,-1]];
 const home=(i,s)=>Number.isInteger(i)&&i>=0&&i<W*H&&(s===0?i>=W*(H-3):i<W*3);
 const neutral=i=>i>=W*3&&i<W*(H-3)&&!walls.has(i)&&Math.floor(i/W)!==Math.floor(H/2);
 const side=s=>s===0?"Blau":"Granat",coord=i=>"ABCDEFGHI"[i%W]+(H-Math.floor(i/W));
 const dist=(a,b)=>Math.abs(a%W-b%W)+Math.abs(Math.floor(a/W)-Math.floor(b/W));
 function rays(board,i,dirs,limit){let result=[];for(let [dx,dy] of dirs)for(let n=1;n<=limit;n++){let x=i%W+dx*n,y=Math.floor(i/W)+dy*n;if(x<0||x>=W||y<0||y>=H)break;let j=y*W+x;if(walls.has(j))break;result.push(j);if(board[j])break}return result}
 function destinations(board,i,t){if(t===3)return [...rays(board,i,orth,2),...rays(board,i,diag,1)];return rays(board,i,t===2?diag:t===4||t===5?[...orth,...diag]:orth,1)}
 function adj(i){return rays([],i,orth,1)}
 function fresh(){return {rules:2,board:Array(W*H).fill(null),turn:0,round:0,quiet:0,crowned:[false,false],renounced:[0,0],pool:[Array(6).fill(0),Array(6).fill(0)],winner:null,reason:"",log:[],dead:[Array(6).fill(0),Array(6).fill(0)],reveal:null}}
 function piece(s,t,id){return {s,t,id,known:false,maybe:false,possible:[1,2,3,4,5]}}
 function setup(g,s,positions){if(positions.length!==roster.length||new Set(positions.map(v=>v.i)).size!==roster.length||positions.some(v=>!home(v.i,s)))throw Error("Desplegament invàlid");let left=roster.slice();for(let v of positions){let k=left.indexOf(v.t);if(k<0)throw Error("Categoria invàlida");left.splice(k,1)}if(left.length)throw Error("Falten fitxes");positions.forEach((v,k)=>g.board[v.i]=piece(s,v.t,s+"-"+k))}
 function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
 function auto(s){let squares=shuffle(Array.from({length:W*H},(_,i)=>i).filter(i=>home(i,s)));return shuffle(roster).map((t,k)=>({t,i:squares[k]}))}
 function actions(g,s=g.turn){if(g.winner!==null)return [];let out=[],heirs=g.board.filter(p=>p&&p.s===s&&p.t===1).length;
  g.board.forEach((p,i)=>{if(!p||p.s!==s)return;for(let j of destinations(g.board,i,p.t)){if(!g.board[j]||g.board[j].s!==s)out.push({kind:"move",i,j})}
   if(p.t===3)for(let j of rays(g.board,i,orth,Math.max(W,H))){let q=g.board[j];if(q&&q.s!==s)out.push({kind:"inspect",i,j})}
   if(p.t===1){if(!g.crowned[s]&&neutral(i))out.push({kind:"crown",i});if(g.renounced[s]<2&&(g.crowned[s]||heirs>1))for(let t=2;t<6;t++)if(g.pool[s][t]>0)out.push({kind:"convert",i,t})}
  });return out
 }
 function finish(g,s,reason){g.winner=s;g.reason=reason}
 function play(g,a){
  if(!actions(g).some(b=>b.kind===a.kind&&b.i===a.i&&b.j===a.j&&b.t===a.t))return false;
  let s=g.turn,p=g.board[a.i],msg="",capture=false;g.reveal=null;
  const remove=i=>{let q=g.board[i];g.pool[q.s][q.t]++;g.dead[q.s][q.t]++;g.board[i]=null;capture=true;if(q.t===0)finish(g,1-q.s,"El Rei rival ha estat capturat.")};
  if(a.kind==="inspect"){let q=g.board[a.j];p.known=q.known=true;p.maybe=q.maybe=false;p.possible=[p.t];q.possible=[q.t];g.reveal={kind:"inspect",a:{...p,i:a.i},b:{...q,i:a.j},result:"Identitat observada. Les dues fitxes es tornen a ocultar."};msg=side(s)+": inspecció a "+coord(a.j)+"."}
  if(a.kind==="crown"){g.crowned[s]=true;for(let q of g.board)if(q&&q.s===s&&q.possible.includes(1)&&neutral(g.board.indexOf(q))){q.possible=[...new Set([...q.possible,0])];q.maybe=true;q.known=false}p.t=0;msg=side(s)+" ha coronat un Rei en secret."}
  if(a.kind==="convert"){g.pool[s][a.t]--;g.renounced[s]++;for(let q of g.board)if(q&&q.s===s&&q.possible.includes(1)){q.possible=[...new Set([...q.possible,2,3,4,5])];q.known=false;q.maybe=false}p.t=a.t;p.known=false;p.maybe=false;msg=side(s)+" ha fet una renúncia secreta."}
  if(a.kind==="move"){p.possible=p.possible.filter(t=>destinations(g.board,a.i,t).includes(a.j));let q=g.board[a.j];msg=side(s)+": "+coord(a.i)+" → "+coord(a.j);
   if(!q){g.board[a.j]=p;g.board[a.i]=null}
   else{p.known=q.known=true;p.maybe=q.maybe=false;p.possible=[p.t];q.possible=[q.t];g.reveal={kind:"combat",a:{...p,i:a.i},b:{...q,i:a.j},result:""};msg+=" · ";
    if(matrix[p.t][q.t]){msg+=types[q.t]+" capturat ("+side(q.s)+").";g.reveal.result="Guanya l’atacant. "+types[q.t]+" capturat.";remove(a.j);g.board[a.j]=p;g.board[a.i]=null}
    else if(g.rules===1&&matrix[q.t][p.t]){msg+=types[p.t]+" capturat ("+side(p.s)+").";g.reveal.result="Guanya el defensor. "+types[p.t]+" capturat.";remove(a.i)}
    else {msg+="Sense captura.";g.reveal.result="L’atacant no pot capturar aquesta fitxa. Totes dues sobreviuen a les seves caselles i tornen a quedar ocultes. El torn passa al rival.";}
   }
   if(g.winner===null&&g.board[a.j]===p&&p.t===0&&doors.includes(a.j))finish(g,s,"El Rei ha arribat a una porta.")
  }
  g.log.unshift(msg);g.round++;g.quiet=capture?0:g.quiet+1;
  if(g.winner===null)for(let k=0;k<2;k++)if(!g.crowned[k]&&!g.board.some(q=>q&&q.s===k&&q.t===1))finish(g,1-k,"El rival ja no té cap Hereu.");
  if(g.winner===null&&g.quiet>=60)finish(g,-1,"60 torns consecutius sense captures.");
  g.turn=1-s;if(g.winner===null&&!actions(g).length)finish(g,s,"El rival no té accions legals.");return true
 }
 function view(g,s){return {...g,board:g.board.map(p=>!p?null:p.s===s?{...p}:({s:p.s,id:p.id,known:p.known,maybe:p.maybe,t:p.possible.length===1?p.possible[0]:null,possible:p.possible.slice()})),pool:g.pool.map((a,k)=>k===s?a.slice():Array(6).fill(0)),reveal:null,crowned:g.crowned.slice(),renounced:g.renounced.slice()}}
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
   if(t===0&&doors.includes(a.j)&&(!q||q.t===2))return 1000;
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
 return {types,symbols,roster,matrix,W,H,doors,walls,adj,home,neutral,side,coord,fresh,piece,setup,auto,actions,play,view,choose,rank,destinations}
}
if(typeof module!=="undefined")module.exports=engine;
