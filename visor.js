'use strict';
// The live shot renderer in campo.js uses the shared muzzle flash from the host.
let flash;
function createWatchFlash(){
 const flare=mesh(stage,new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 p;
  void main(){
   p=uv*2.-1.;vec4 centre=modelViewMatrix*vec4(0.,0.,0.,1.);
   centre.xy+=p*length(modelViewMatrix[0].xyz)*2.6;
   gl_Position=projectionMatrix*centre;
  }`,
  fragmentShader:`varying vec2 p;
  void main(){
   float r=length(p),a=atan(p.y,p.x);
   float spokes=pow(abs(cos(a*5.+.68*sin(a*7.))),16.);
   float f=exp(-r*5.6)+spokes*exp(-r*3.1)+exp(-r*13.)*.8;
   gl_FragColor=vec4(1.,.51+f*.23,.094+.24*f,f*(1.-smoothstep(.76,1.,r)));
  }`
 }));
 flare.visible=false;
 return flare
}

(()=>{
  const el=id=>document.getElementById(id);
  const testWatch=document.createElement('div');
  testWatch.id='testWatch';testWatch.textContent='TESTE ONLINE';testWatch.hidden=true;
  document.body.append(testWatch);
  const identity=b=>JSON.stringify([b?.test===true,b?.draw??null,b?.session??null]);
  let drawKey=null,expired=false,monitor;
  const params=new URLSearchParams(location.search);
  const game=Number(params.get('r')),pid=Number(params.get('j'));
  let label='The Last Drop';
  const baseURL=connection.url.split('last_drop_placar')[0]+'last_drop_camera';
  let name='',seen=0,lastData=0,run='',queue=[],events=[],cursor=null,started=false,finished=false;
  let stage=null,loading=false,renderError=false,lastPaint=0,result=null,champion=null,latest=null;
  function sheet(title,text,tag=label){
    document.body.classList.add('loading');el('sheet').hidden=false;
    el('tagWatch').textContent=tag;el('subjectWatch').textContent=title;el('infoWatch').textContent=text;
    el('followKiller').hidden=true;
  }
  function showResult(place,kills,meta={}){
    if(expired)return;
    finished=true;
    stage?.pause(true);
    const points=kills+Cup.points(place);
    const opponent=meta.killer;
    let summary=place+'.º lugar  ·  '+kills+' kills  ·  '+points+' pts nesta partida';
    if(meta.base!=null)summary+='\n'+(meta.base+points)+' pts na fase';
    if(place!==1&&meta.killer!==undefined)summary+='\n'+(opponent?'Eliminado por '+opponent[1]:'Eliminado pela tempestade');
    sheet(name,summary,place===1?'VENCEDOR DA PARTIDA':'PARTIDA TERMINADA');
    if(opponent&&opponent[2]&&meta.state!=='end'){
      const a=el('followKiller');a.hidden=false;
      a.textContent='Assistir a '+opponent[1];a.href='assistir.html?j='+opponent[0]+'&r='+game;
    }
  }
  function warn(text){el('notice').hidden=!text;el('notice').textContent=text}
  function failure(message){
    if(renderError||finished)return;
    renderError=true;stage?.pause(true);
    sheet(name,message);
  }
  function scene(){
    if(loading)return;loading=true;
    const script=document.createElement('script');
    script.src='campo.js?v=851';
    script.onerror=()=>failure('Falhou a transferência do cenário 3D. Atualiza a página para tentar novamente.');
    script.onload=async()=>{
      try{await Watch3D.ready;flash=createWatchFlash();stage=Watch3D;requestAnimationFrame(paint)}
      catch(e){console.error(e);failure('Não foi possível iniciar o cenário 3D. Verifica se o navegador suporta WebGL 2 e se a aceleração gráfica está ativa.')}
    };
    document.head.append(script);
  }
  el('screen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{warn('Ecrã inteiro indisponível neste navegador.')}
  };
  if(!document.fullscreenEnabled)el('screen').hidden=true;
  function paint(now){
    if(finished||renderError)return;
    requestAnimationFrame(paint);
    if(document.hidden||queue.length===0||now-lastPaint<1000/45)return;
    const dt=Math.max(.001,Math.min(.15,(now-lastPaint)/1000));lastPaint=now;
    const last=queue.at(-1),first=queue[0];
    if(cursor===null||last.ms-cursor>5500)cursor=Math.max(first.ms,last.ms-1300);
    const gap=last.ms-cursor;
    const speed=gap>1750?1.18:gap<520?.93:1;
    cursor=Math.min(last.ms,cursor+dt*1000*speed);
    while(queue.length>1&&queue[1].ms<=cursor)queue.shift();
    const a=queue[0],b=queue[1]||a;
    const k=b.ms===a.ms||Math.abs(b.time-a.time)>2.5?0:Math.max(0,Math.min(1,(cursor-a.ms)/(b.ms-a.ms)));
    const main=a.bots[0];
    if(!main[8]||main[28]===1){showResult(main[28],main[12],a.meta);return}
    if(result&&cursor===last.ms){showResult(...result.result,result);return}
    const idle=performance.now()-lastData>6800;
    const state=latest.state;
    const held=cursor===last.ms&&['pause','clip','skip'].includes(state);
    warn(idle?'Sem sinal recente · a tentar restabelecer a ligação':held?({pause:'Partida em pausa',clip:'Câmara lenta na transmissão',skip:'A avançar na partida'})[state]:'');
    el('badge').textContent=idle?'A ligar…':held?'Pausa':'● Em direto';
    if(!started){
      started=true;
      el('sheet').hidden=true;document.body.classList.remove('loading');
      el('watching').textContent=label+' · '+name;
    }
    try{
      stage.pause(held||idle);
      flash.visible=false;
      stage.paint(a,b,k,dt,events);
      document.body.dataset.time=a.time;
    }catch(e){console.error(e);failure('A câmara parou ao desenhar a partida. Atualiza a página para voltar ao direto.')}
  }
  async function get(url){
    const res=await fetch(url,{headers:{apikey:connection.apikey},cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(!res.ok)throw Error('HTTP '+res.status);
    return res.json();
  }
  async function decode(text){
    const bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0));
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Response(stream).json();
  }
  function receive(packet){
    if(expired)return;
    if(packet.game!==game||packet.pid!==pid||packet.v!==1)return;
    if(packet.run!==run){
      run=packet.run;queue=[];cursor=null;events=[];result=null;
    }
    latest=packet;lastData=performance.now();
    if(packet.result){
      if(!queue.length||!started)showResult(...packet.result,packet);
      else result=packet;
      return;
    }
    for(const [ms,time,bots,zone,ev,alive] of packet.frames){
      if(queue.length&&ms<=queue.at(-1).ms)continue;
      if(queue.length&&Math.abs(time-queue.at(-1).time)>3){queue=[];cursor=null;events=[]}
      queue.push({ms,time,bots,zone,alive,meta:packet});
      for(const row of ev){
        const [type,t,id,victim,gun,x,y,z,tx,ty,tz,hit,crit,shieldDamage,healthDamage,shieldBreak,item,phase,pellets]=row;
        events.push({type,t,id,victim,gun,x,y,z,tx,ty,tz,hit,crit,shieldDamage,healthDamage,shieldBreak,item,phase,pellets:pellets?.map(([tx,ty,tz])=>({tx,ty,tz}))});
      }
    }
    queue=queue.slice(-48);events=events.filter(e=>e.t>=queue[0].time-1);
    if(!started)sheet(name,'A preparar a câmara individual…');
    scene();
  }
  function resetView(){
    expired=finished=true;clearInterval(monitor);stage?.pause(true);
    testWatch.hidden=true;name='';document.title='Assistir • The Last Drop';
    el('watching').textContent='';el('notice').hidden=true;
    sheet('Transmissão encerrada','Volta à classificação para escolher a partida atual.','THE LAST DROP');
  }
  async function checkDraw(){
    if(document.hidden||expired)return;
    try{
      const [snap]=await get(connection.url+'&select=finished,test:board->test,draw:board->draw,session:board->>session');
      if(snap&&(snap.finished===-1||identity(snap.board??snap)!==drawKey))resetView();
    }catch{/* The live feed reports connection issues. */}
  }
  async function scoreboard(){
    const [snap]=await get(connection.url+'&select=board,finished');
    const b=snap?.board;
    if(expired)return false;
    if(drawKey!==null&&(!b||snap.finished===-1||drawKey!==identity(b))){resetView();return false}
    if(!b){sheet('A aguardar os grupos','A classificação estará disponível quando o torneio começar.','THE LAST DROP');return false}
    if(drawKey===null){
      drawKey=identity(b);testWatch.hidden=b.test!==true;
      if(b.test===true){
        monitor=setInterval(checkDraw,4000);
        document.addEventListener('visibilitychange',checkDraw);
      }
    }
    const plan=Cup.forBoard(b),group=plan.groupAt(game);
    label=plan.groups[group]+' · Partida '+plan.progress(game);
    const idx=game<plan.total&&game<=snap.finished?(b.groups[group]?.indexOf(pid)??-1):-1;
    if(idx<0){sheet('Jogador indisponível','Escolhe um participante na tabela da fase atual.');finished=true;return false}
    name=b.names[pid];document.title=name+' • The Last Drop';
    if(snap.finished>game){
      const [kills,place]=b.rounds[game][idx];
      showResult(place,kills);return false;
    }
    if(!started)sheet(name,'A aguardar o início da transmissão. A câmara abre automaticamente.');
    return true;
  }
  async function poll(){
    if(finished||renderError)return;
    let wait=1060;
    try{
      if(document.hidden){wait=2600;return}
      if(!name&&!(await scoreboard())){wait=5000;return}
      const url=baseURL+'?select=rev,packet:views->>p'+pid+'&game=eq.'+game+'&rev=gt.'+seen+'&order=rev.desc&limit='+(seen?5:1);
      const rows=await get(url);
      for(const row of rows.reverse()){
        if(row.packet)receive(await decode(row.packet));
        seen=row.rev;
        if(finished)break;
      }
      if(!rows.length&&(!lastData||performance.now()-lastData>9000)){
        wait=1900;
        if(!lastData||performance.now()-lastData>12000)await scoreboard();
      }
    }catch(e){
      if(!started)sheet(name||'A ligar…','A tentar restabelecer a ligação à partida.');
      wait=1900;
    }finally{if(!finished&&!renderError)setTimeout(poll,wait)}
  }
  if(!params.has('j')||!params.has('r')||!Number.isInteger(game)||game<0||game>=Cup.format(Cup.max,true).total||!Number.isInteger(pid)||pid<0||pid>=Cup.max){
    sheet('Escolhe um jogador','Abre a câmara a partir da classificação.','THE LAST DROP');
  }else if(!window.DecompressionStream){sheet('Navegador incompatível','Atualiza o navegador para veres a transmissão.')}
  else poll();
})();
