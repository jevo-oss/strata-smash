// prestige + save/load + export/import + migration + boss screenshot
const {chromium}=require('playwright');
const [url,out]=process.argv.slice(2);
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'});
  const p=await ctx.newPage(); const E=[]; p.on('pageerror',e=>E.push('pageerror:'+String(e))); p.on('console',m=>{if(m.type()==='error')E.push(m.type()+':'+m.text())});
  const R={};
  await p.goto(url); await p.waitForFunction(()=>window.__game); await p.tap('#modal [data-x="go"]');
  // fast-forward a realistic mid-game run: simulate helpers + set some progress through the core API
  await p.evaluate(()=>{const {G}=window.__game; const s=G.s; s.grit=5e4; for(let i=0;i<400;i++){ G.tap(i%7===0); G.tick(0.05);} });
  // jump to a warden at depth 30 for a screenshot
  await p.evaluate(()=>{const {G}=window.__game; const s=G.s; s.depth=29; s.block=3; s.maxDepth=Math.max(s.maxDepth,29); s.bestDepth=Math.max(s.bestDepth,29); s.upg.pick=40; s.craft.tier=2; s.helpers[0]=30; s.helpers[1]=12; s.helpers[2]=5; s.hp=1; G.tap(false); G.checkUnlocks();});
  const box=await p.locator('#stage').boundingBox();
  for(let k=0;k<25;k++){ await p.touchscreen.tap(box.x+box.width/2+(Math.random()-0.5)*60, box.y+box.height/2+(Math.random()-0.5)*60); await p.waitForTimeout(50);} 
  await p.screenshot({path:out+'/03_warden.png'});
  // reach resurface depth and prestige via the UI
  await p.evaluate(()=>{const {G}=window.__game; const s=G.s; s.depth=44; s.block=0; s.maxDepth=44; s.bestDepth=Math.max(s.bestDepth,44); s.hp=-1; s.farming=false; G.ensureBlock(); G.checkUnlocks();});
  await p.waitForTimeout(400);
  await p.evaluate(()=>document.querySelector('.tab[data-tab="ascend"]').click()); await p.waitForTimeout(300);
  R.before=await p.evaluate(()=>{const {G}=window.__game; return {echoes:G.s.echoes, gain:G.echoGain(), depth:G.s.depth, tap:G.tapDmg()};});
  await p.evaluate(()=>document.querySelector('[data-act="resurface"]').click()); await p.waitForTimeout(300);
  await p.screenshot({path:out+'/04_resurface_confirm.png'});
  await p.evaluate(()=>document.querySelector('#modal [data-x="yes"]').click()); await p.waitForTimeout(800);
  R.after=await p.evaluate(()=>{const {G}=window.__game; return {echoes:G.s.echoes, depth:G.s.depth, resurfaces:G.s.resurfaces, echoMult:G.echoMult(), tap:G.tapDmg(), grit:G.s.grit, chalUnl:!!G.s.unl.chal};});
  await p.waitForTimeout(3000);
  await p.screenshot({path:out+'/05_ascend.png'});
  // save → reload → verify
  await p.evaluate(()=>window.__game.save());
  const savedEcho=R.after.echoes;
  // pretend we've been away 2 hours (set save timestamp back)
  const mod=await p.evaluate(()=>{const {G}=window.__game; G.s.helpers[0]=50; G.s.helpers[1]=30; window.__game.save(); const j=JSON.parse(localStorage.getItem('strataSmash.save')); j.t=Date.now()-2*3600*1000; return JSON.stringify(j);});
  await p.addInitScript(j=>{ if(!sessionStorage.getItem('inj')){ sessionStorage.setItem('inj','1'); localStorage.setItem('strataSmash.save', j); } }, mod);
  await p.reload(); await p.waitForFunction(()=>window.__game); await p.waitForTimeout(800);
  R.reload=await p.evaluate(()=>{const {G}=window.__game; return {echoes:G.s.echoes, resurfaces:G.s.resurfaces, modal:document.getElementById('modalCard').innerText.slice(0,120), modalOpen:!document.getElementById('modal').classList.contains('hide')};});
  await p.screenshot({path:out+'/06_offline.png'});
  R.reloadOk = R.reload.echoes===savedEcho && R.reload.resurfaces===1;
  // export / import roundtrip
  R.exportImport=await p.evaluate(()=>{const {G,SS}=window.__game; const str=G.exportStr(); const ns=SS.parseExport(str); return str.slice(0,12)+'... len '+str.length+' ok='+(ns.echoes===G.s.echoes && ns.resurfaces===G.s.resurfaces);});
  // migration from a v1 save
  R.migrate=await p.evaluate(()=>{const {SS}=window.__game; const old={v:1,bestDepth:33,grit:500,ores:[5,2],depth:12,block:1,upg:{pick:10},helpers:[3,1,0,0,0,0,0],craft:{tier:1},cd:{},act:{},skills:{},relics:{lantern:2},echoes:7,eshop:{},chal:{active:null,done:{}},stats:{taps:9,blocks:3,bosses:0,crits:0,geodes:0,play:0,bombs:0},opt:{sound:1}}; const m=SS.migrate(old); const g=new SS.Game(m); g.tap(); g.tick(0.1); return {v:m.v, helpers:m.helpers.length, ores:m.ores.length, upgKeys:Object.keys(m.upg).length, opt:m.opt, bossFirst:typeof m.bossFirst, depth:g.s.depth};});
  // challenge start
  R.chal=await p.evaluate(()=>{const {G}=window.__game; const ok=G.startChal('butter'); const t=G.tapDmg(); G.abandonChal(); return {ok, tapInChal:t, tapAfter:G.tapDmg()};});
  console.log(JSON.stringify(R,null,1)); console.log('ERRORS',JSON.stringify(E));
  await b.close();
})();
