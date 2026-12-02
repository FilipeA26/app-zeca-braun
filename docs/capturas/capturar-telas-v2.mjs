// Ônix · telas v2: Confirmado, Meus horários, Unidades e as superfícies translúcidas com o Palco ativo (390×844).
// Agenda de verdade pela interface (repo mock em AsyncStorage/localStorage do navegador de teste).
import { Browser, sleep } from 'file:///C:/Users/yuzzi/.codex/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import { writeFileSync } from 'node:fs';
const browser = await Browser.launch();
const proof = {};
try {
  const p = await browser.newPage({ width: 390, height: 844, mobile: true });
  const consoleErrors = [];
  browser.on(p.sessionId, 'Runtime.consoleAPICalled', e => { if (e.type === 'error') consoleErrors.push(e.args.map(a => a.value ?? a.description).join(' ').slice(0, 300)); });
  const click = async (test, label) => {
    const ok = await p.eval(new Function(`const e=[...document.querySelectorAll('[aria-label]')].find(e=>(${test})(e.getAttribute('aria-label'))&&!e.closest('[aria-hidden="true"]'));if(!e)return false;e.scrollIntoView({block:'center'});e.click();return true;`));
    if (!ok) throw new Error(`não achei ${label}`);
    await sleep(700);
  };
  // Aba pela barra; telas sem barra (Confirmado) navegam pela URL.
  const tab = async href => {
    const ok = await p.eval(new Function(`const a=[...document.querySelectorAll('a')].find(a=>a.getAttribute('href')===${JSON.stringify(href)}&&!a.closest('[aria-hidden="true"]'));if(!a)return false;a.click();return true;`));
    if (ok) await sleep(1500); else await p.goto(`http://localhost:8081${href}`, { settleMs: 6000 });
  };
  const fill = async (label, value) => p.eval(new Function(`const e=document.querySelector('input[aria-label=${JSON.stringify(label)}]');e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));`));
  const snap = async name => {
    await p.eval(() => window.scrollTo(0, 0));
    await sleep(700);
    await p.screenshot({ path: `docs/capturas/${name}.png`, format: 'png' });
    proof[name] = await p.eval(() => ({ url: location.pathname, scrollWidth: document.documentElement.scrollWidth, visibleHeaders: [...document.querySelectorAll('[role="heading"]')].filter(e => e.offsetParent !== null).map(e => e.textContent).slice(0, 3), text: document.body.innerText.slice(0, 600) }));
  };
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "if(!sessionStorage.getItem('zb:once')){sessionStorage.setItem('zb:once','1');localStorage.clear();}" });
  await p.goto('http://localhost:8081/agendar', { settleMs: 14000 });
  await p.eval(() => document.fonts.ready.then(() => true));
  await click("l=>l.startsWith('Corte degradê, 30 minutos')", 'serviço');
  await sleep(1500);
  await click("l=>/^\\d\\d:\\d\\d$/.test(l)", 'primeiro horário');
  await fill('Nome', 'Teste Ônix');
  await fill('Celular com DDD', '33999990000');
  await sleep(500);
  await click("l=>l==='Confirmar agendamento'", 'confirmar');
  await sleep(2500);
  await snap('v2-confirmado');
  await tab('/meus');
  await snap('v2-meus');
  await tab('/unidades');
  await snap('v2-unidades');
  await click("l=>l.startsWith('Ampliar foto de')", 'foto da unidade');
  await sleep(2500);
  await snap('v2-palco-unidades');
  await tab('/agendar');
  await snap('v2-palco-agendar');
  await tab('/meus');
  await snap('v2-palco-meus');
  proof.errors = [...p.consoleErrors, ...consoleErrors];
  writeFileSync('docs/capturas/v2-telas.json', JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(Object.fromEntries(Object.entries(proof).map(([k, v]) => [k, k === "errors" ? v : { url: v.url, scrollWidth: v.scrollWidth, h: v.visibleHeaders }]))));
} finally { await browser.close(); }
