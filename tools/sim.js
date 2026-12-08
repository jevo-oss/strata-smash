// pacing bot: node sim.js [minutes] [tapsPerSec]
const S=require('../core.js');
const MIN=+process.argv[2]||60, TPS=+(process.argv[3]||5), NOP=process.env.NOP; if(process.env.TUNE)Object.assign(S.T,JSON.parse(process.env.TUNE));
const g=new S.Game(); const s=g.s; let log=[]; let t=0; const dt=0.1; let tapAcc=0, weakT=0;
g.on=(e,d)=>{ if(['unlock','relic','resurface','bossfail','collapse','chaldone'].includes(e)) log.push(`${(t/60).toFixed(1)}m ${e} ${d&&d.id||d&&d.r&&d.r.id||d&&d.g||''} d${s.depth}`); };
function shop(){
  for(let k=0;k<50;k++){
    for(const id of ['tier','core','casing']) if(g.canCraft(id)) g.craft(id);
    while(g.skillSpent()<g.skillPoints()){ const av=S.SKILLS.filter(x=>(s.skills[x.id]||0)<x.max&&g.skillAvail(x)); if(!av.length)break; g.buySkill(av[0].id); }
    // candidate value: dps gain per cost; tap dps = tapDmg*TPS*combo
    const tapK=TPS*g.comboMult()*(1+g.critChance()*2);
    let best=null,bv=0;
    {const c=g.upgCost('pick');const L=s.upg.pick;const gain=((2+2*(L+1))*2**Math.floor((L+1)/25)-g.tapBase())*g.tapMult()*tapK; const v=gain/c; if(v>bv){bv=v;best=['u','pick',c];}}
    S.HELPERS.forEach((h,i)=>{ if(!g.helperVisible(i))return; const c=g.helperCost(i); const gain=(g.helperDps1(i,s.helpers[i]+1)-g.helperDps1(i))*g.helperMult(); const v=gain/c*1.0; if(v>bv){bv=v;best=['h',i,c];}});
    for(const id of ['crit','prosp','rhythm','bomb']){ if(id==='bomb'&&!s.unl.bomb)continue; if(s.upg[id]>=S.UPG[id].max)continue; const c=g.upgCost(id); if(c<s.grit*0.25) {g.buyUpg(id,1);} }
    if(!best||best[2]>s.grit)break;
    if(best[0]==='u')g.buyUpg('pick',1); else g.buyHelper(best[1],1);
  }
}
let lastMax=0,lastMaxT=0; let geodeT=40, lastD=0, nextRep=0;
while(t<MIN*60){
  tapAcc+=TPS*dt; weakT+=dt;
  while(tapAcc>=1){tapAcc--; let w=false; if(weakT>3){weakT=0;w=true;} g.tap(w);}
  for(const a of ['bomb','frenzy','magnet','quake']) if(g.abilReady(a)) g.useAbil(a);
  g.tick(dt); t+=dt;
  if(s.unl.geode){geodeT-=dt; if(geodeT<=0){geodeT=g.geodeInterval(); g.collectGeode();}}
  if(Math.round(t*10)%10===0) shop();
  if(s.farming && Math.round(t*10)%300===0) g.fightBoss();
  if(s.maxDepth>lastMax){lastMax=s.maxDepth;lastMaxT=t;}
  if(!NOP && g.canResurface() && (t-lastMaxT>(+process.env.STALL||90)) ) { lastMax=0; lastMaxT=t; g.resurface(); for(let k=0;k<20;k++) for(const e of S.ECHO_SHOP){ const L=s.eshop[e.id]||0; if(L<e.max && e.cost(L)<s.echoes*0.25) g.buyEcho(e.id);} }
  if(g.singGain()>=1){ g.collapse(); }
  if(t>=nextRep){ nextRep+=+(process.env.REP||MIN*2); console.log(`${(t/60).toFixed(1)}m depth ${s.depth} best ${s.bestDepth} grit ${S.fmt(s.grit)} tap ${S.fmt(g.tapDmg())} dps ${S.fmt(g.helperDps())} pick${s.upg.pick} tier${s.craft.tier} core${s.craft.core} ech${S.fmt(s.echoes)} sing${s.sing} far${s.farming?1:0} hp ${S.fmt(g.curMaxHp())} arm ${S.fmt(g.curArmor())}`); }
}
console.log(log.filter(l=>!l.includes('resurface')).slice(0,40).join('\n')); console.log('resurfaces',s.resurfaces,'collapses',s.collapses);
