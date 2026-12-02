import { Browser, sleep } from 'file:///C:/Users/yuzzi/.codex/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
const browser = await Browser.launch();
mkdirSync('docs/capturas/palco-frames', { recursive: true });
try {
 const page = await browser.newPage({ width:390,height:844,mobile:true });
 await page.goto('http://localhost:8081/?variant=b',{settleMs:7000});
 await page.eval(()=>document.fonts.ready.then(()=>true));
 await page.eval(()=>localStorage.removeItem('zb:stage'));
 await page.goto('http://localhost:8081/?variant=b',{settleMs:3500});
 await page.screenshot({path:'docs/capturas/palco-miniatura.png',format:'png'});
 const rect = await page.eval(()=>{
   const el=document.querySelector('[data-testid="stage-photo-cidade-alta"]');
   if(!el)throw new Error('Miniatura nao encontrada: '+document.body.innerText);
   const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,canvases:document.querySelectorAll('canvas').length};
 });
 const frames=[];
 const off=browser.on(page.sessionId,'Page.screencastFrame',event=>{
   frames.push({data:event.data,timestamp:event.metadata.timestamp});
   void page.send('Page.screencastFrameAck',{sessionId:event.sessionId});
 });
 await page.send('Page.startScreencast',{format:'png',everyNthFrame:1,maxWidth:390,maxHeight:844});
 await sleep(200);
 const start=Date.now()/1000;
 const point={x:rect.x+rect.width*.25,y:rect.y+rect.height*.25};
 await page.send('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
 await page.send('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
 await sleep(1800);
 await page.send('Page.stopScreencast');off();
 for(let i=0;i<frames.length;i++)writeFileSync(`docs/capturas/palco-frames/${String(i).padStart(3,'0')}.png`,Buffer.from(frames[i].data,'base64'));
 const during=frames.map((f,i)=>({i,elapsedMs:Math.round((f.timestamp-start)*1000)}));
 // This is a candidate only: inspect the frame and correct the selection in proof if loading shifts it.
 const target=Number(process.env.PALCO_MIDDLE_MS??470);
 const mid=during.filter(f=>f.elapsedMs>50&&f.elapsedMs<1400).sort((a,b)=>Math.abs(a.elapsedMs-target)-Math.abs(b.elapsedMs-target))[0];
 if(!mid)throw new Error('Sem quadro intermediario: '+JSON.stringify(during));
 writeFileSync('docs/capturas/palco-meio.png',Buffer.from(frames[mid.i].data,'base64'));
 await page.screenshot({path:'docs/capturas/palco-aberto.png',format:'png'});
 const opened=await page.eval(()=>({background:!!document.querySelector('[data-testid="stage-background"]'),transition:!!document.querySelector('[data-testid="stage-transition"]'),stored:localStorage.getItem('zb:stage'),text:document.body.innerText,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>innerWidth}));
 const tabs=[];
 for(const name of ['Agendar','Meus horários','Unidades']){
  await page.eval(label=>{const link=[...document.querySelectorAll('a')].find(a=>a.innerText.trim()===label);if(!link)throw new Error('Aba ausente '+label);link.click();},name);
  await sleep(700);
  tabs.push(await page.eval(()=>({url:location.pathname,background:!!document.querySelector('[data-testid="stage-background"]'),width:innerWidth,scrollWidth:document.documentElement.scrollWidth})));
 }
 await page.goto('http://localhost:8081/unidades',{settleMs:3000});
 const restored=await page.eval(()=>({background:!!document.querySelector('[data-testid="stage-background"]'),text:document.body.innerText}));
 await page.goto('http://localhost:8081/?variant=b',{settleMs:2500});
 await page.eval(()=>document.querySelector('[aria-label="Recolher foto de fundo"]').click());
 await sleep(1000);
 const closed=await page.eval(()=>({background:!!document.querySelector('[data-testid="stage-background"]'),transition:!!document.querySelector('[data-testid="stage-transition"]'),stored:localStorage.getItem('zb:stage')}));
 const reduced=await browser.newPage({width:390,height:844,mobile:true,reducedMotion:true});
 await reduced.goto('http://localhost:8081/?variant=b',{settleMs:3500});
 await reduced.eval(()=>document.querySelector('[data-testid="stage-photo-cidade-alta"]').click());
 await sleep(600);
 const reducedProof=await reduced.eval(()=>({media:matchMedia('(prefers-reduced-motion: reduce)').matches,background:!!document.querySelector('[data-testid="stage-background"]'),transition:!!document.querySelector('[data-testid="stage-transition"]')}));
 await reduced.screenshot({path:'docs/capturas/palco-reduced.png',format:'png'});
 const proof={rect,frames:during,middle:mid,opened,tabs,restored,closed,reduced:reducedProof,errors:[...page.consoleErrors,...reduced.consoleErrors]};
 writeFileSync('docs/capturas/palco-prova.json',JSON.stringify(proof,null,2));
 console.log(JSON.stringify(proof,null,2));
}finally{await browser.close();}
