// smarter real-browser player for N minutes: taps, aims at weak spot, grabs geodes, buys cheapest affordable, uses abilities
const {chromium}=require('playwright');
const [url,out,mins]=process.argv.slice(2);
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'});
  const p=await ctx.newPage(); const E=[]; p.on('pageerror',e=>E.push('pageerror:'+String(e))); p.on('console',m=>{if(m.type()==='error')E.push(m.type()+':'+m.text())});
  await p.goto(url); await p.waitForFunction(()=>window.__game); await p.tap('#modal [data-x="go"]');
  const sb=await p.locator('#stage').boundingBox();
  const t0=Date.now(), log=[], ev=[]; let shot=0;
  await p.exposeFunction('logEv', s=>ev.push(((Date.now()-t0)/60000).toFixed(1)+'m '+s));
  await p.evaluate(()=>{const {G}=window.__game; const o=G.on; G.on=(e,d)=>{ if(['unlock','relic','boss','bossfail','craft','chaldone','resurface'].includes(e)) window.logEv(e+' '+(d&&(d.id||d.r&&d.r.name)||'')+' d'+G.s.depth); o(e,d); };});
  const tabs=['pick','crew','forge','skills','ascend'];
  let i=0; const end=t0+mins*60000; let nextLog=t0;
  while(Date.now()<end){
    i++;
    const st=await p.evaluate(()=>{const u=window.__game.ui; return {g:u.geode&&[u.geode.x,u.geode.y], w:u.weak, modal:!document.getElementById('modal').classList.contains('hide')};});
    if(st.modal){ await p.evaluate(()=>{const b=document.querySelector('#modal [data-x="ok"],#modal [data-x="go"],#modal [data-x="no"]'); if(b) b.click();}); }
    if(st.g){ await p.touchscreen.tap(sb.x+st.g[0], sb.y+st.g[1]); }
    for(let k=0;k<5;k++){ const w = (k===0 && st.w) ? st.w : null; await p.touchscreen.tap(sb.x+(w?w[0]:sb.width/2+(Math.random()-0.5)*90), sb.y+(w?w[1]:sb.height/2+(Math.random()-0.5)*90)); await p.waitForTimeout(70); }
    if(i%4===0){ await p.evaluate(t=>{const b=document.querySelector(`.tab[data-tab="${t}"]`); if(b) b.click();}, tabs[(i/4)%tabs.length|0]); await p.waitForTimeout(150);
      await p.evaluate(()=>{ for(let n=0;n<4;n++){ const btns=[...document.querySelectorAll('#panel .buy[data-buy]:not(.no):not(.max)')]; if(!btns.length) break; btns[Math.floor(Math.random()*btns.length)].click(); }
        const ab=document.querySelector('.ab.ready'); if(ab) ab.click(); }); }
    if(Date.now()>=nextLog){ nextLog+=30000; log.push(await p.evaluate(()=>{const {G,SS}=window.__game; const s=G.s; return `depth ${s.depth} best ${s.bestDepth} grit ${SS.fmt(s.grit)} tap ${SS.fmt(G.tapDmg())} crew ${SS.fmt(G.helperDps())}/s fps ${window.__fps.toFixed(0)} parts ${window.__game.ui.parts}`;})); console.log(((Date.now()-t0)/60000).toFixed(1)+'m', log[log.length-1]); }
  }
  await p.evaluate(()=>document.querySelector('.tab[data-tab="pick"]').click()); await p.waitForTimeout(200);
  await p.screenshot({path:out+'/07_after_play.png'});
  console.log(ev.join('\n')); console.log('ERRORS',JSON.stringify(E.slice(0,10)), E.length);
  await b.close();
})();
