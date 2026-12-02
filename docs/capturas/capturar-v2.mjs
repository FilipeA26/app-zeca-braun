import { Browser, sleep } from 'file:///C:/Users/yuzzi/.codex/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import {writeFileSync} from 'node:fs';
const browser=await Browser.launch();
try {
 for (const variant of ['a','b']) {
  const p=await browser.newPage({width:390,height:844,mobile:true});
  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:"try { localStorage.removeItem('zb:stage'); } catch {}"});
  await p.goto(`http://localhost:8081/?variant=${variant}`,{settleMs:14000});
  await p.eval(()=>document.fonts.ready.then(()=>true));
  await p.screenshot({path:`docs/capturas/v2-inicio-${variant}.png`,format:'png'});
  const proof=await p.eval(()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,text:document.body.innerText,fonts:document.fonts.status,images:[...document.images].map(i=>({src:i.currentSrc,loaded:i.complete&&i.naturalWidth>0,width:i.naturalWidth,height:i.naturalHeight})),buttons:[...document.querySelectorAll('[role="button"]')].map(e=>({label:e.getAttribute('aria-label')||e.textContent,rect:{width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}}))}));
  writeFileSync(`docs/capturas/v2-inicio-${variant}.json`,JSON.stringify({...proof,errors:p.consoleErrors},null,2));
  console.log(JSON.stringify({variant,...proof,errors:p.consoleErrors}));
  if(variant==='b' && !p.consoleErrors.length && proof.images.length){
   const rect=await p.eval(()=>{const r=document.querySelector('[data-testid="stage-photo-cidade-alta"]').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
   await p.send('Input.dispatchMouseEvent',{type:'mousePressed',...rect,button:'left',clickCount:1});
   await p.send('Input.dispatchMouseEvent',{type:'mouseReleased',...rect,button:'left',clickCount:1});
   await sleep(2200);
   const opened=await p.eval(()=>({background:!!document.querySelector('[data-testid="stage-background"]'),text:document.body.innerText,stored:localStorage.getItem('zb:stage'),width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
   await p.screenshot({path:'docs/capturas/v2-palco-aberto.png',format:'png'});
   writeFileSync('docs/capturas/v2-palco-aberto.json',JSON.stringify({...opened,errors:p.consoleErrors},null,2));
   console.log(JSON.stringify({stage:opened,errors:p.consoleErrors}));
   await p.eval(()=>document.querySelector('[aria-label="Agendar hor\u00e1rio"]')?.click());
   await sleep(1200);
   const functional=await p.eval(()=>({url:location.href,background:!!document.querySelector('[data-testid="stage-background"]'),text:document.body.innerText,width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
   await p.screenshot({path:'docs/capturas/v2-palco-agendar.png',format:'png'});
   writeFileSync('docs/capturas/v2-palco-agendar.json',JSON.stringify({...functional,errors:p.consoleErrors},null,2));

  }

 }
} finally {await browser.close();}
