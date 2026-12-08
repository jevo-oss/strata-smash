// usage: NODE_PATH=/workspace/pwtest/node_modules node play.js <url> <outdir>
const {chromium}=require('playwright');
const [url,out]=process.argv.slice(2);
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'});
  const p=await ctx.newPage(); const E=[]; p.on('pageerror',e=>E.push('pageerror:'+String(e))); p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')E.push(m.type()+':'+m.text())});
  await p.goto(url,{waitUntil:'load'}); await p.waitForFunction(()=>window.__game);
  await p.waitForTimeout(500);
  await p.screenshot({path:out+'/00_intro.png'});
  await p.tap('#modal [data-x="go"]');
  const box=await p.locator('#stage').boundingBox();
  const cx=box.x+box.width/2, cy=box.y+box.height/2;
  const log=[]; const t0=Date.now();
  // simulated player: ~6 taps/sec, hits weak spot sometimes, buys best affordable items, uses abilities, taps geodes
  async function playSeconds(sec){
    const end=Date.now()+sec*1000;
    while(Date.now()<end){
      const info=await p.evaluate(()=>{const {G}=window.__game; const s=G.s; const st=document.getElementById('stage').getBoundingClientRect(); const R=Math.min(st.width*0.36, st.height*0.33)*(G.curBoss()?1.18:1); return {d:s.depth}; });
      for(let k=0;k<6;k++){ await p.touchscreen.tap(cx+(Math.random()-0.5)*80, cy+(Math.random()-0.5)*80); await p.waitForTimeout(60); }
      await p.evaluate(()=>{ // a "smart player" buy pass via the real UI buttons
        const btns=[...document.querySelectorAll('#panel .buy:not(.no):not(.max)')].filter(b=>b.dataset.buy); if(btns.length) btns[0].click();
        const ab=[...document.querySelectorAll('.ab.ready')]; if(ab.length) ab[0].click();
        const fb=document.getElementById('fightBtn'); if(!fb.classList.contains('hide') && Math.random()<0.05) fb.click();
      });
    }
  }
  const tabsCycle=['pick','crew','forge','skills','pick','crew'];
  for(let m=0;m<12;m++){
    const tab=tabsCycle[m%tabsCycle.length];
    await p.evaluate(t=>{const b=document.querySelector(`.tab[data-tab="${t}"]`); if(b) b.click();}, tab);
    await playSeconds(10);
    const st=await p.evaluate(()=>{const {G,SS}=window.__game; const s=G.s; return {depth:s.depth,best:s.bestDepth,grit:SS.fmt(s.grit),tap:SS.fmt(G.tapDmg()),dps:SS.fmt(G.helperDps()),unl:Object.keys(s.unl).join(','),relics:Object.keys(s.relics).length,parts:window.__game.ui.parts};});
    log.push(((Date.now()-t0)/1000).toFixed(0)+'s '+JSON.stringify(st));
    if(m===5) await p.screenshot({path:out+'/01_gameplay.png'});
  }
  await p.evaluate(()=>{const b=document.querySelector('.tab[data-tab="crew"]'); if(b) b.click();});
  await p.waitForTimeout(300); await p.screenshot({path:out+'/02_crew.png'});
  console.log(log.join('\n')); console.log('ERRORS', JSON.stringify(E));
  await b.close();
})();
