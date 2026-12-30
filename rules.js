'use strict';
const Cup = (() => {
  const groups=['Grupo A','Grupo B','Grupo C','Grupo D','Grupo E','Semifinal','Grande Final'];
  const cut=g=>g===6?1:g===5?50:20;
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
  return {groups,cut,points,rank};
})();
if(typeof module!=='undefined')module.exports=Cup;
