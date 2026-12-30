'use strict';
const Cup = (() => {
  // [maximum roster, opening groups, direct places each, repechage groups, places each].
  // Each format gives exactly 100 semifinalists without comparing groups of different sizes.
  const formats=[
    [260,3,20,2,20],
    [364,4,16,3,12],
    [400,4,15,4,10],
    [460,5,12,4,10],
    [500,5,12,5,8],
    [560,6,10,5,8],
    [670,7,10,6,5]
  ];
  const min=200,max=formats.at(-1)[0];
  function format(size=305){
    if(!Number.isInteger(size)||size<min||size>max)throw Error('Indica entre '+min+' e '+max+' personagens.');
    const [,u,direct,l,retry]=formats.find(row=>size<=row[0]);
    const range=(n,start=0)=>Array.from({length:n},(_,i)=>start+i);
    const upper=range(u),lower=range(l,u),semi=u+l,final=semi+1;
    const groups=[...range(semi).map(i=>'Grupo '+String.fromCharCode(65+i)),'Semifinal','Grande Final'];
    const cut=g=>g<u?direct:g<semi?retry:g===semi?50:1;
    return {upper,lower,semi,final,groups,cut,total:groups.length*3,direct,retry};
  }
  const points=p=>!p||p>40?0:p<=5?13-p:9-Math.ceil(p/5);
  const sum=a=>a.reduce((x,y)=>x+y,0);
  function rank(board,g,live=null){
    if(!board?.groups[g])return [];
    const games=board.rounds.slice(g*3,g*3+3);
    const ongoing=!!live&&Math.floor(board.rounds.length/3)===g;
    if(ongoing)games.push(live);
    const rows=board.groups[g].map((id,i)=>{
      const r=games.map(game=>game[i]);
      const scores=r.map(([k,p])=>k+points(p||live.filter(x=>!x[1]).length));
      const places=r.map(x=>x[1]||101);
      return {id,name:board.names[id],scores,pts:sum(scores),kills:sum(r.map(x=>x[0])),
        wins:places.filter(p=>p===1).length,best:Math.min(101,...places),last:places.at(-1)||101,
        alive:ongoing&&!r.at(-1)[1]};
    });
    return rows.sort((a,b)=>b.pts-a.pts||b.wins-a.wins||b.kills-a.kills||a.best-b.best||a.last-b.last||a.name.localeCompare(b.name,'pt'));
  }
  return {min,max,format,points,rank};
})();
if(typeof module!=='undefined')module.exports=Cup;
