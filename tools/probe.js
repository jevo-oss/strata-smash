const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message, e.stack&&e.stack.split('\n')[1]));p.on('console',m=>console.log('C',m.type(),m.text()));
await p.goto(process.argv[2]);await p.waitForTimeout(2000);console.log(await p.evaluate(()=>!!window.__game));await b.close();})();
