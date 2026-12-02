import {Browser,sleep} from 'file:///C:/Users/yuzzi/.codex/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import {writeFileSync} from 'node:fs';
const b=await Browser.launch();const checks=[];const pages=[];const assert=(v,label)=>{checks.push({label,pass:!!v});if(!v)throw new Error(label);};
try{
 for(const [iso,expected,name] of [['2026-10-28T15:00:00-03:00','Aberto · fecha às 19:00','inicio-aberto'],['2026-10-31T17:00:00-03:00','Fechado · abre seg às 08:00','inicio-sabado-fechado'],['2026-11-01T12:00:00-03:00','Fechado · abre seg às 08:00','inicio-domingo']]){
 const p=await b.newPage({width:390,height:844,mobile:true,reducedMotion:true});pages.push(p);await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`{const NativeDate=Date;const time=${Date.parse(iso)};globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[time]));}static now(){return time;}};}`});await p.goto('http://localhost:8081',{settleMs:2000});assert(await p.eval(expected=>document.body.innerText.includes(expected),expected),name+' status');await p.screenshot({path:`docs/capturas/${name}.png`,format:'png'});assert(p.consoleErrors.length===0,name+' sem excecoes');await p.close();
 }
 const p=await b.newPage({width:390,height:844,mobile:true,reducedMotion:true});pages.push(p);await p.goto('http://localhost:8081/agendar',{settleMs:1500});await p.eval(()=>document.querySelector('[aria-label="Corte + Barba, 60 min · Consultar"]').click());await sleep(1000);
 const days=await p.eval(()=>[...document.querySelectorAll('[aria-label]')].map(e=>({label:e.getAttribute('aria-label'),disabled:e.getAttribute('aria-disabled')})).filter(e=>/\n\d/.test(e.label)));
 assert(days.some(d=>d.label.includes('dom')&&d.disabled==='true'),'Domingo desabilitado');
 const saturday=days.find(d=>d.label.startsWith('sab'));assert(!!saturday,'Sabado na tira');await p.eval(label=>document.querySelector(`[aria-label="${CSS.escape(label)}"]`).click(),saturday.label);await sleep(1000);
 const slotLabels=await p.eval(()=>[...document.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).filter(v=>/^\d\d:\d\d$/.test(v)));
 assert(slotLabels.at(-1)==='15:00'&&!slotLabels.includes('15:30'),'Servico 60min termina ate 16h no sabado');
 await p.eval(()=>{const el=[...document.querySelectorAll('h1')].find(e=>e.innerText==='Data');el.scrollIntoView({block:'start'});});await sleep(300);await p.screenshot({path:'docs/capturas/agendar-sabado-reduzido.png',format:'png'});
 const reduced=await p.eval(()=>({matches:matchMedia('(prefers-reduced-motion: reduce)').matches,sections:[...document.querySelectorAll('h1')].slice(1).map(e=>({opacity:getComputedStyle(e.parentElement).opacity,transform:getComputedStyle(e.parentElement).transform}))}));assert(reduced.matches&&reduced.sections.every(s=>s.opacity==='1'&&['none','matrix(1, 0, 0, 1, 0, 0)'].includes(s.transform)),'Movimento reduzido mantem secoes visiveis sem deslocamento');
 assert(await p.eval(()=>{const els=[...document.querySelectorAll('[role="button"],a')].filter(e=>!e.closest('[aria-hidden="true"]'));return els.every(e=>{const r=e.getBoundingClientRect();return r.width>=48&&r.height>=48;});}),'Toques da tela Agendar com pelo menos 48dp');
 const links=[];
 b.on(p.sessionId,'Page.frameRequestedNavigation',e=>{if(!e.url.startsWith('http://localhost')){links.push(e.url);p.send('Page.stopLoading').catch(()=>{});}});
 for(const label of ['Como chegar','WhatsApp']) {
  await p.goto('http://localhost:8081/unidades',{settleMs:2000});
  for(let i=0;i<80;i++){if(await p.eval(()=>!!document.querySelector('[aria-label="Como chegar"]')))break;await sleep(100);}
  await p.eval(label=>document.querySelector(`[aria-label="${label}"]`).click(),label);await sleep(300);
 }
 assert(links.some(v=>v==='https://www.google.com/maps/dir/?api=1&destination=-17.8610144,-41.5130459'),'Rotas usa coordenadas reais');assert(links.includes('https://wa.me/5533999315092'),'WhatsApp usa telefone real');
 writeFileSync('docs/capturas/casos-provas.json',JSON.stringify({checks,days,slotLabels,reduced,links,errors:pages.flatMap(p=>p.consoleErrors)},null,2));console.log(JSON.stringify({checks}));
}catch(e){writeFileSync('docs/capturas/casos-provas.json',JSON.stringify({checks,error:String(e)},null,2));console.error(e);process.exitCode=1;}finally{await b.close();}
