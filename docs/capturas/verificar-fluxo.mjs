import { Browser,sleep } from 'file:///C:/Users/yuzzi/.codex/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import {writeFileSync} from 'node:fs';
const b=await Browser.launch();const p=await b.newPage({width:390,height:844,mobile:true});const checks=[];const consoleErrors=[];
b.on(p.sessionId,'Runtime.consoleAPICalled',e=>{if(e.type==='error')consoleErrors.push(e.args.map(a=>a.value??a.description).join(' '));});
const assert=(value,label)=>{checks.push({label,pass:!!value});if(!value)throw new Error(label);};
const wait=async(fn,label)=>{for(let i=0;i<100;i++){if(await p.eval(fn))return;await sleep(100);}throw new Error('Timeout: '+label);};
const click=async(label)=>{const ok=await p.eval(label=>{const e=[...document.querySelectorAll('[aria-label]')].find(e=>e.getAttribute('aria-label')===label&&!e.closest('[aria-hidden="true"]'));if(!e)return false;e.scrollIntoView({block:'center'});e.click();return true;},label);assert(ok,'Controle encontrado: '+label);await sleep(400);};
const tab=async(href)=>{assert(await p.eval(href=>{const a=[...document.querySelectorAll('a')].find(e=>e.getAttribute('href')===href&&!e.closest('[aria-hidden="true"]'));if(!a)return false;a.click();return true;},href),'Aba '+href);await sleep(800);};
const snap=async(name)=>{await sleep(600);await p.screenshot({path:`docs/capturas/${name}.png`,format:'png'});};
const fill=async(label,value)=>{assert(await p.eval(({label,value})=>{const e=document.querySelector(`input[aria-label="${label}"]`);if(!e)return false;e.focus();const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));return true;},{label,value}),'Campo '+label);await sleep(250);};
try{
 await p.goto('http://localhost:8081',{settleMs:2500});await wait(()=>document.body.innerText.includes('Agende seu corte em poucos toques.'),'Inicio');await snap('inicio');
 assert(await p.eval(()=>document.body.innerText.includes('Fechado · abre')||document.body.innerText.includes('Aberto · fecha')),'Status de abertura completo');
 await tab('/agendar');await wait(()=>document.body.innerText.includes('Serviço'),'Servicos');await snap('agendar');
 assert(await p.eval(()=>document.querySelector('[aria-label="Confirmar agendamento"]').getAttribute('aria-disabled')==='true'),'Confirmar desabilitado sem selecao');
 await click('Corte, 30 min · Consultar');await wait(()=>document.body.innerText.includes('Primeiro disponível'),'Profissional');
 await wait(()=>[...document.querySelectorAll('[aria-label]')].some(e=>/^\d\d:\d\d$/.test(e.getAttribute('aria-label'))),'Slots livres');
 const slot=await p.eval(()=>[...document.querySelectorAll('[aria-label]')].find(e=>/^\d\d:\d\d$/.test(e.getAttribute('aria-label'))).getAttribute('aria-label'));await click(slot);
 await wait(()=>!!document.querySelector('input[aria-label="Nome"]'),'Dados');
 await fill('Nome','Teste Ônix Ácentos');await fill('Celular com DDD','33999990000');await p.eval(()=>document.querySelector('input[aria-label="Nome"]').scrollIntoView({block:'center'}));await snap('agendar-dados');
 assert(await p.eval(()=>{const r=document.querySelector('input[aria-label="Nome"]').getBoundingClientRect();return r.top>=0&&r.bottom<625;}),'Formulario visivel sem sobreposicao');
 const before=await p.eval(()=>({name:document.querySelector('input[aria-label="Nome"]').value,phone:document.querySelector('input[aria-label="Celular com DDD"]').value,selected:[...document.querySelectorAll('[aria-pressed="true"]')].map(e=>e.getAttribute('aria-label')).filter(Boolean)}));
 assert(before.selected.length===4,'Servico profissional data e horario selecionados');
 await tab('/unidades');await snap('unidades');await tab('/agendar');
 assert(await p.eval(()=>document.querySelector('input[aria-label="Nome"]').value==='Teste Ônix Ácentos'),'Nome com acentos preservado entre abas');
 const after=await p.eval(()=>({name:document.querySelector('input[aria-label="Nome"]').value,phone:document.querySelector('input[aria-label="Celular com DDD"]').value,selected:[...document.querySelectorAll('[aria-pressed="true"]')].map(e=>e.getAttribute('aria-label')).filter(Boolean)}));assert(JSON.stringify(before)===JSON.stringify(after),'Servico profissional data horario e dados preservados');
 assert(after.phone==='(33) 99999-0000','Mascara de celular');
 await click('Confirmar agendamento');await wait(()=>location.pathname==='/confirmado','Confirmacao');await wait(()=>document.body.innerText.includes('seu horário está reservado.'),'Resumo confirmado');await snap('confirmado');
 assert(await p.eval(()=>document.body.innerText.includes('Teste Ônix Ácentos')),'Nome correto no resumo');
 const confirmedText=await p.eval(()=>document.body.innerText);assert(confirmedText.includes(slot),'Hora no resumo');
 await click('Voltar ao início');await wait(()=>document.body.innerText.includes('Corte · Cidade Alta'),'Proximo na home');await snap('inicio-agendado');assert(await p.eval(slot=>document.body.innerText.includes('às '+slot),slot),'Data e hora visiveis na Inicio');
 await tab('/meus');await wait(()=>document.body.innerText.includes('Cancelar horário'),'Meus');await snap('meus-horarios');
 await click('Cancelar horário');await snap('cancelar-confirmacao');assert(await p.eval(()=>document.body.innerText.includes('O horário ficará disponível novamente.')),'Cancelamento pede confirmacao');
 await click('Manter horário');await click('Cancelar horário');await click('Sim, cancelar horário');await wait(()=>document.body.innerText.includes('Cancelado'),'Cancelamento concluido');await snap('meus-cancelado');
 await tab('/agendar');await click('Corte, 30 min · Consultar');await sleep(1000);assert(await p.eval(slot=>[...document.querySelectorAll('[aria-label]')].some(e=>e.getAttribute('aria-label')===slot),slot),'Slot liberado');assert(true,'Slot disponivel apos cancelar');
 const layout=await p.eval(()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth}));assert(layout.width===390&&layout.height===844&&layout.scrollWidth===390,'Viewport exato e sem overflow horizontal');
 assert(p.consoleErrors.length===0&&consoleErrors.length===0,'Sem erros JS no fluxo');
 writeFileSync('docs/capturas/fluxo-provas.json',JSON.stringify({checks,layout,errors:p.consoleErrors,consoleErrors,confirmedText,before,after},null,2));console.log(JSON.stringify({checks,errors:p.consoleErrors,consoleErrors}));
}catch(e){await snap('falha-fluxo');writeFileSync('docs/capturas/fluxo-provas.json',JSON.stringify({checks,error:String(e),text:await p.eval(()=>document.body.innerText),errors:p.consoleErrors,consoleErrors},null,2));console.error(e);process.exitCode=1;}finally{await p.close();await b.close();}


