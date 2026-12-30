'use strict';
const Cup = (() => {
  // [maximum roster, opening groups, direct places each, repechage groups, places each].
  // The optional last column is one extra qualifying place for the best next finisher.
  const formats=[
    [260,3,20,2,20],
    [306,3,21,3,12,1],
    [364,4,16,3,12],
    [400,4,15,4,10],
    [460,5,12,4,10],
    [500,5,12,5,8],
    [560,6,10,5,8],
    [670,7,10,6,5]
  ];
  const min=200,max=formats.at(-1)[0];
  function format(size=305,legacy=false,lowerGames=legacy?3:2){
    if(!Number.isInteger(size)||size<min||size>max)throw Error('Indica entre '+min+' e '+max+' personagens.');
    const [,u,direct,l,retry,extra=0]=formats.find(row=>size<=row[0]&&!(legacy&&row[5]));
    const range=(n,start=0)=>Array.from({length:n},(_,i)=>start+i);
    const upper=range(u),lower=range(l,u),semi=u+l,final=semi+1;
    const groups=[...range(semi).map(i=>'Grupo '+String.fromCharCode(65+i)),'Semifinal','Grande Final'];
    const cut=g=>g<u?direct:g<semi?retry:g===semi?50:1;
    const games=groups.map((_,g)=>g>=u&&g<semi?lowerGames:3);
    const starts=[],schedule=[];
    games.forEach((count,g)=>{
      starts.push(schedule.length);
      for(let j=0;j<count;j++)schedule.push(g);
    });
    const groupAt=n=>schedule[n]??final;
    const progress=n=>(n-starts[groupAt(n)]+1)+'/'+games[groupAt(n)];
    const retrySize=size-u*direct-extra;
    const sizes=groups.map((_,g)=>g<u?Math.ceil((size-g)/u):g<semi?Math.ceil((retrySize-(g-u))/l):g===semi?100:50);
    return {upper,lower,semi,final,groups,cut,total:schedule.length,direct,retry,extra,games,starts,groupAt,progress,sizes};
  }
  // Saved draws keep the schedule that was used to record their results.
  const forBoard=board=>format(board?.names.length,!!board&&!board.formatVersion,board&&!(board.formatVersion>=3)?3:2);
  const compare=(a,b)=>b.pts-a.pts||b.wins-a.wins||b.kills-a.kills||a.best-b.best||a.last-b.last;
  const points=p=>!p||p>40?0:p<=5?13-p:9-Math.ceil(p/5);
  const sum=a=>a.reduce((x,y)=>x+y,0);
  function rank(board,g,live=null){
    if(!board?.groups[g])return [];
    const plan=forBoard(board),start=plan.starts[g];
    const games=board.rounds.slice(start,start+plan.games[g]);
    const ongoing=!!live&&board.rounds.length<plan.total&&plan.groupAt(board.rounds.length)===g;
    if(ongoing)games.push(live);
    const rows=board.groups[g].map((id,i)=>{
      const r=games.map(game=>game[i]);
      const scores=r.map(([k,p])=>k+points(p||live.filter(x=>!x[1]).length));
      const places=r.map(x=>x[1]||Infinity);
      return {id,name:board.names[id],scores,pts:sum(scores),kills:sum(r.map(x=>x[0])),
        wins:places.filter(p=>p===1).length,best:Math.min(...places),last:places.at(-1)||Infinity,
        alive:ongoing&&!r.at(-1)[1]};
    });
    return rows.sort((a,b)=>compare(a,b)||a.name.localeCompare(b.name,'pt'));
  }
  return {min,max,format,forBoard,compare,points,rank};
})();
if(typeof module!=='undefined')module.exports=Cup;
