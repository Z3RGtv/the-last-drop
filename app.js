'use strict';
const by=id=>document.getElementById(id);
const node=(tag,text,cls='')=>{
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
};
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
let board=null,live=null,rev=-1,selected=null,failed=false,plan=Cup.format();
const done=()=>board?.rounds.length||0;
const current=()=>plan.groupAt(done());
const pick=()=>selected??current();
const nGames=g=>Math.min(plan.games[g],Math.max(0,done()-plan.starts[g]));
const go=g=>{
  selected=g;by('search').value='';render();by('quadro').scrollIntoView();
};
function configure(){
  const last=plan;
  plan=Cup.forBoard(board);
  if(plan.semi!==last.semi)selected=null;
  by('group').replaceChildren(...plan.groups.map((s,i)=>new Option(s,i)));
  for(const [id,n,spots] of [['upper',plan.upper.length,plan.direct],['lower',plan.lower.length,plan.retry]]){
    const text=by(id).nextElementSibling;
    const extra=id==='upper'?plan.extra:0;
    text.replaceChildren(plan.games[plan[id][0]]+' jogos por grupo · Top '+spots+' '+(extra?'+ melhor 22.º ':''),node('strong','→ '+(n*spots+extra)+' na semifinal'));
  }
  by('extraTie').hidden=!plan.extra;
  by('extraName').hidden=board?.extraId==null;
  by('extraName').textContent=board?.extraId==null?'':'Vaga extra · '+board.names[board.extraId];
}
by('group').onchange=e=>go(+e.target.value);
by('search').oninput=standings;
by('now').onclick=()=>go(null);
by('watchMine').onclick=by('findFav').onclick=e=>{
  e.preventDefault();go(null);by('search').focus({preventScroll:true});
};
const favKey='the-last-drop.favoritos.v1';
const nameKey=s=>s.trim().normalize('NFC').toLowerCase();
function readFavs(){
  try{
    const stored=JSON.parse(localStorage.getItem(favKey)||'[]');
    return new Map(stored.filter(n=>typeof n==='string'&&n.length<=34).map(n=>[nameKey(n),n]));
  }catch{return new Map()}
}
let favorites=readFavs();
function updateStars(){
  for(const btn of document.querySelectorAll('#rows .star'))markStar(btn,btn.dataset.player);
  showFavorites();
}
window.addEventListener('storage',e=>{
  if(e.key===favKey||e.key===null){favorites=readFavs();updateStars()}
});
function markStar(btn,name){
  const active=favorites.has(nameKey(name));
  btn.setAttribute('aria-pressed',String(active));
  btn.title=(active?'Retirar dos favoritos · ':'Adicionar aos favoritos · ')+name;
  btn.setAttribute('aria-label',btn.title);
}
function star(name){
  const btn=node('button','','star');
  btn.dataset.player=name;markStar(btn,name);
  btn.onclick=()=>{
    const key=nameKey(name);
    if(favorites.has(key))favorites.delete(key);else favorites.set(key,name);
    try{
      localStorage.setItem(favKey,JSON.stringify([...favorites.values()]));
      by('favNotice').textContent='';
    }catch{by('favNotice').textContent='O navegador bloqueou a gravação. Os favoritos ficam apenas nesta página.'}
    updateStars();
  };
  return btn;
}
function watchLink(r){
  const link=node('a',!live?'Aguardar partida':r.alive?'▶ Assistir':'Ver resultado','watch');
  link.href='assistir.html?j='+r.id+'&r='+done();
  link.setAttribute('aria-label',link.textContent+' · '+r.name);
  return link;
}
function resultState(i,r,rank){
  if(nGames(i)!==plan.games[i])return '';
  const contender=plan.extra&&i<plan.upper.length&&rank===plan.direct+1;
  if(contender&&r.id===board.extraId)return 'Semifinal · melhor 22.º';
  if(contender&&board.extraId==null)return 'A disputar a vaga extra';
  if(rank<=plan.cut(i))return i===plan.final?'Vencedor':i===plan.semi?'Grande Final':'Semifinal';
  return i<plan.upper.length?'Repescagem':i<plan.final?'Eliminado':'Finalista';
}
function showFavorites(){
  const count=favorites.size;
  by('favCount').textContent=count||'';
  by('myFavs').hidden=!count;
  by('myFavs').textContent='★ Ver favoritos ('+count+') ↑';
  by('favHint').textContent=!count?'Marca a estrela junto ao nome para acompanhar aqui as tuas personagens.':
    !board?'Os favoritos estão guardados neste navegador. A aguardar os grupos.':'';
  const cards=by('cards');
  if(!board||!count){cards.replaceChildren();return}
  // Keep the latest assigned phase for each character, even before its first round.
  const matches=new Map();
  board.groups.forEach((ids,i)=>{
    if(!ids?.some(id=>favorites.has(nameKey(board.names[id]))))return;
    Cup.rank(board,i,live).forEach((r,j)=>{
      const key=nameKey(r.name);
      if(favorites.has(key))matches.set(key,{r,rank:j+1,i});
    });
  });
  const items=[];
  for(const [key,name] of favorites){
    const hit=matches.get(key),card=node('article','','favorite');
    const head=node('div','','favName');
    head.append(star(hit?.r.name||name),node('b',hit?.r.name||name));
    card.append(head);items.push(card);
    if(!hit){card.append(node('small','Fora da lista atual'));continue}
    const {r,rank,i}=hit;
    const phase=i<plan.upper.length?'Qualificação':i<plan.semi?'Repescagem':'';
    const group=node('button',(phase?phase+' · ':'')+plan.groups[i],'favGroup');
    group.onclick=()=>go(i);
    const currentGame=i===current()&&done()<plan.total;
    const playing=currentGame&&live,stale=failed||Date.now()-rev>90000;
    const stats=node('div','','favStats');
    stats.append(node('b',r.scores.length?rank+'.º':'–'),node('span',r.pts+(r.pts===1?' pt':' pts')));
    const state=resultState(i,r,rank);
    let status=state||'A aguardar';
    if(currentGame){
      status=(playing?stale?'Sem sinal':r.alive?'Em direto':'Eliminado nesta partida':'A seguir')+' · '+plan.progress(done());
      if(!playing||!stale)card.append(watchLink(r));
    }
    if(playing&&!stale&&r.alive)card.classList.add('onAir');
    card.append(group,stats,node('small',status,'favState'));
  }
  cards.replaceChildren(...items);
}
for(let start=1;start<=41;){
  const end=start<=5?start:start===41?102:start+4;
  const row=node('div',(start===end?start:start+'–'+end)+'.º');
  row.append(node('b',Cup.points(start)));by('legend').append(row);
  start=end+1;
}
function render(){
  const g=current(),total=done(),winner=total===plan.total?Cup.rank(board,plan.final)[0].name:'';
  by('testBanner').hidden=board?.test!==true;
  by('winner').textContent=winner?'Vencedor · '+winner:'1.º lugar ganha o prémio';
  const status=by('status');
  status.className=failed?'off':live?'hot':'';
  const stale=rev>0&&Date.now()-rev>90000;
  status.textContent=failed?'Sem ligação · a tentar novamente':winner?'Vencedor · '+winner:!board?'A aguardar os grupos':
    (live?(stale?'Sem atualização recente':'Em direto'):'A seguir')+' · '+plan.groups[g]+' · Partida '+plan.progress(total);
  if(stale&&live)status.className='off';
  by('format').textContent=(board?board.names.length+' personagens · ':'')+plan.total+' partidas';
  for(const [id,list] of [['upper',plan.upper],['lower',plan.lower],['semi',[plan.semi]],['final',[plan.final]]]){
    by(id).replaceChildren(...list.map(i=>{
      const btn=node('button','');
      const count=board?.groups[i]?.length??plan.sizes[i];
      const label=i<plan.semi?plan.groups[i]:(i===plan.semi?100:50)+' personagens';
      btn.append(node('b',label),node('span',(i<plan.semi?count+' · ':'')+(i===g&&live&&!stale&&!failed?'Em direto':nGames(i)===plan.games[i]?'Concluído':nGames(i)+'/'+plan.games[i]+' jogos')));
      btn.setAttribute('aria-pressed',String(i===pick()));btn.onclick=()=>go(i);
      return btn;
    }));
  }
  by('group').value=pick();
  showFavorites();
  standings();
}
function standings(){
  const g=pick(),q=fold(by('search').value.trim()),body=by('rows');
  const hits=[];
  for(const i of q?[...plan.groups.keys()].reverse():[g]){
    const scores=Cup.rank(board,i,live);
    scores.forEach((row,index)=>{
      if(!q||fold(row.name).includes(q))hits.push({row,rank:index+1,i});
    });
  }
  const columns=q?Math.max(2,...hits.map(hit=>plan.games[hit.i])):plan.games[g];
  by('thirdGame').hidden=columns<3;
  by('heading').textContent=q?'Resultados em todas as fases':plan.groups[g];
  by('hint').textContent=q?hits.length+' registos':(g===plan.final?'Vence quem somar mais pontos':'Apuramento · Top '+plan.cut(g)+(plan.extra&&g<plan.upper.length?' + melhor 22.º':''));
  by('empty').replaceChildren();
  if(!hits.length){
    const waiting=by('empty');
    waiting.append(node('b',!board?'A aguardar os grupos':q?'Jogador não encontrado':'Ainda sem participantes'),
      node('span',!board?'Os nomes e os pontos aparecem aqui quando o torneio começar.':q?'Experimenta outra parte do nome.':'A lista aparece assim que terminar a fase anterior.'));
  }
  body.replaceChildren(...hits.map(({row:r,rank,i})=>{
    const contender=plan.extra&&i<plan.upper.length&&rank===plan.direct+1;
    const extra=contender&&r.id===board.extraId;
    const counted=nGames(i)>0||(live&&i===current()),passes=(rank<=plan.cut(i)||extra)&&counted;
    const tr=node('tr','',passes?'pass'+(rank===plan.cut(i)&&!q&&!extra?' cut':''):'');
    const name=node('td','',r.alive?'alive':'');
    name.append(star(r.name),node('span',r.name,'playerName'));
    if(i===current()&&done()<plan.total)name.append(watchLink(r));
    const state=resultState(i,r,rank);
    const sub=[q?plan.groups[i]:'',state].filter(Boolean).join(' · ');
    if(sub)name.append(node('small',sub));
    const breakdown=Array.from({length:plan.games[i]},(_,j)=>r.scores[j]??'–');
    if(counted)name.append(node('small',breakdown.map((x,j)=>'J'+(j+1)+' · '+x).join('   '),'mobileScores'));
    name.title='Pontos por partida · '+breakdown.join(' / ');
    tr.append(node('td',counted?rank:'–'),name,...Array.from({length:columns},(_,j)=>node('td',breakdown[j]??'','game')),node('td',r.kills),node('td',r.pts));
    return tr;
  }));
  by('sync').textContent=(!board?'Atualização automática':('Última atualização às '+new Date(rev).toLocaleTimeString('pt-PT')))+
    (live&&(g===current()||q)?' · ● Em jogo · Pontos provisórios pela posição já garantida.':'');
}
async function read(full){
  // A reset may decrease the revision. A fresh draw may have the same round count.
  const url=connection.url+(full?'&select=rev,finished,board,live':'&select=rev,finished,live,test:board->test,draw:board->draw,session:board->>session');
  const response=await fetch(url,{headers:{apikey:connection.apikey},cache:'no-store',signal:AbortSignal.timeout(9000)});
  if(!full&&response.status===400)return read(true);
  if(!response.ok)throw Error('Conexão indisponível');
  return (await response.json())[0];
}
const identity=b=>JSON.stringify([b?.test===true,b?.draw??null,b?.session??null]);
let refreshTimer,refreshing=false;
async function refresh(){
  if(refreshing)return;
  refreshing=true;
  clearTimeout(refreshTimer);
  try{
    let snap=await read(rev<0);
    if(snap&&!('board' in snap)){
      if(snap.finished===-1)snap.board=null;
      else if(!board||snap.finished!==done()||identity(snap)!==identity(board)||
        (snap.rev!==rev&&(!snap.live||!live||(!board.session&&board.draw==null))))snap=await read(true);
    }
    if(snap&&snap.rev===rev&&snap.finished===(board?done():-1)&&identity(snap.board??snap)===identity(board))snap=null;
    if(snap){
      if('board' in snap){
        const next=snap.finished===-1?null:snap.board;
        if(board&&(!next||identity(next)!==identity(board))){
          selected=null;by('search').value='';
        }
        board=next;configure();
      }
      live=board?snap.live:null;rev=snap.rev;
    }
    if(snap||failed||(live&&Date.now()-rev>90000)){failed=false;render()}
  }catch{failed=true;render()}
  refreshing=false;
  refreshTimer=setTimeout(refresh,document.hidden?25000:failed?6000:live?2000:board?.test?3000:done()===plan.total?30000:board?4000:6000);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
configure();render();refresh();
