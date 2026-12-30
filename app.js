'use strict';
const by=id=>document.getElementById(id);
const node=(tag,text,cls='')=>{
  const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;
};
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
let board=null,live=null,rev=-1,selected=null,failed=false,plan=Cup.format();
const done=()=>board?.rounds.length||0;
const current=()=>Math.min(plan.final,Math.floor(done()/3));
const pick=()=>selected??current();
const nGames=g=>Math.min(3,Math.max(0,done()-g*3));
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
    text.replaceChildren('Top '+spots+' de cada grupo '+(extra?'+ melhor 22.º ':''),node('strong','→ '+(n*spots+extra)+' na semifinal'));
  }
  by('extraTie').hidden=!plan.extra;
  by('extraName').hidden=board?.extraId==null;
  by('extraName').textContent=board?.extraId==null?'':'Vaga extra · '+board.names[board.extraId];
}
by('group').onchange=e=>go(+e.target.value);
by('search').oninput=standings;
by('now').onclick=()=>go(null);
by('watchMine').onclick=()=>{go(null);by('search').focus({preventScroll:true})};
for(let start=1;start<=41;){
  const end=start<=5?start:start===41?102:start+4;
  const row=node('div',(start===end?start:start+'–'+end)+'.º');
  row.append(node('b',Cup.points(start)));by('legend').append(row);
  start=end+1;
}
function render(){
  const g=current(),total=done(),winner=total===plan.total?Cup.rank(board,plan.final)[0].name:'';
  by('winner').textContent=winner?'Vencedor · '+winner:'1.º lugar ganha o prémio';
  const status=by('status');
  status.className=failed?'off':live?'hot':'';
  const stale=rev>0&&Date.now()-rev>90000;
  status.textContent=failed?'Sem ligação · a tentar novamente':winner?'Vencedor · '+winner:!board?'A aguardar os grupos':
    (live?(stale?'Sem atualização recente':'Em direto'):'A seguir')+' · '+plan.groups[g]+' · Partida '+(total%3+1)+'/3';
  if(stale&&live)status.className='off';
  by('format').textContent=(board?board.names.length+' personagens · ':'')+plan.total+' partidas · 3 por grupo';
  for(const [id,list] of [['upper',plan.upper],['lower',plan.lower],['semi',[plan.semi]],['final',[plan.final]]]){
    by(id).replaceChildren(...list.map(i=>{
      const btn=node('button','');
      const count=board?.groups[i]?.length;
      const label=i<plan.semi?plan.groups[i]:(i===plan.semi?100:50)+' personagens';
      btn.append(node('b',label),node('span',i===g&&live&&!stale&&!failed?'Em direto':nGames(i)===3?'Concluído':(count&&i<plan.semi?count+' · ':'')+nGames(i)+'/3 jogos'));
      btn.setAttribute('aria-pressed',String(i===pick()));btn.onclick=()=>go(i);
      return btn;
    }));
  }
  by('group').value=pick();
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
    const name=node('td',r.name,r.alive?'alive':'');
    if(i===current()&&done()<plan.total){
      const link=node('a',!live?'Aguardar partida':r.alive?'▶ Assistir':'Ver resultado','watch');
      link.href='assistir.html?j='+r.id+'&r='+done();
      link.setAttribute('aria-label',link.textContent+' · '+r.name);
      name.append(link);
    }
    const state=nGames(i)!==3?'':extra?'Semifinal · melhor 22.º':contender&&board.extraId==null?'A disputar a vaga extra':passes?i===plan.final?'Vencedor':i===plan.semi?'Grande Final':'Semifinal':i<plan.upper.length?'Repescagem':i<plan.final?'Eliminado':'Finalista';
    const sub=[q?plan.groups[i]:'',state].filter(Boolean).join(' · ');
    if(sub)name.append(node('small',sub));
    const breakdown=[0,1,2].map(j=>r.scores[j]??'–');
    if(counted)name.append(node('small',breakdown.map((x,j)=>'J'+(j+1)+' · '+x).join('   '),'mobileScores'));
    name.title='Pontos por partida · '+breakdown.join(' / ');
    tr.append(node('td',counted?rank:'–'),name,...breakdown.map(x=>node('td',x,'game')),node('td',r.kills),node('td',r.pts));
    return tr;
  }));
  by('sync').textContent=(!board?'Atualização automática':('Última atualização às '+new Date(rev).toLocaleTimeString('pt-PT')))+
    (live&&(g===current()||q)?' · ● Em jogo · Pontos provisórios pela posição já garantida.':'');
}
async function read(full){
  const url=connection.url+(full?'&select=rev,finished,board,live':'&select=rev,finished,live&rev=gt.'+rev);
  const response=await fetch(url,{headers:{apikey:connection.apikey},cache:'no-store',signal:AbortSignal.timeout(9000)});
  if(!response.ok)throw Error('Conexão indisponível');
  return (await response.json())[0];
}
let refreshTimer,refreshing=false;
async function refresh(){
  if(refreshing)return;
  refreshing=true;
  clearTimeout(refreshTimer);
  try{
    let snap=await read(rev<0);
    if(snap&&!('board' in snap)&&snap.finished!==(board?done():-1))snap=await read(true);
    if(snap){
      if('board' in snap){board=snap.board;configure()}
      live=snap.live;rev=snap.rev;
    }
    if(snap||failed||(live&&Date.now()-rev>90000)){failed=false;render()}
  }catch{failed=true;render()}
  refreshing=false;
  refreshTimer=setTimeout(refresh,document.hidden?25000:done()===plan.total?90000:failed?6000:live?2000:board?4000:12000);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
configure();render();refresh();
