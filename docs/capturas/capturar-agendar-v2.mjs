// Ônix · prova do Agendar v2: serviços por categoria com preço, tira de 14 dias + "Outra data", calendário mensal.
import { Browser, sleep } from 'file:///C:/Users/yuzzi/.codex/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import { writeFileSync } from 'node:fs';
const browser = await Browser.launch();
// Clica no elemento cujo aria-label começa com `label` (rótulos do RN Web podem conter quebra de linha).
const click = async (p, label) => {
  const r = await p.eval(new Function(`const e=[...document.querySelectorAll('[aria-label]')].find(e=>e.getAttribute('aria-label').startsWith(${JSON.stringify(label)}));if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};`));
  if (!r) throw new Error(`não achei ${label}`);
  for (const type of ['mousePressed', 'mouseReleased']) await p.send('Input.dispatchMouseEvent', { type, ...r, button: 'left', clickCount: 1 });
  await sleep(700);
};
try {
  const p = await browser.newPage({ width: 390, height: 844, mobile: true });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "try { localStorage.removeItem('zb:stage'); } catch {}" });
  await p.goto('http://localhost:8081/agendar', { settleMs: 14000 });
  await p.eval(() => document.fonts.ready.then(() => true));
  await p.screenshot({ path: 'docs/capturas/v2-agendar-servicos.png', format: 'png' });
  const services = await p.eval(() => ({ text: document.body.innerText, scrollWidth: document.documentElement.scrollWidth }));
  await click(p, 'Corte degradê, 30 minutos');
  await click(p, 'Outra');
  await sleep(600);
  await p.screenshot({ path: 'docs/capturas/v2-agendar-calendario.png', format: 'png' });
  const calendar = await p.eval(() => ({
    enabled: [...document.querySelectorAll('[aria-label]')].filter(e => /de \w+$/.test(e.getAttribute('aria-label')) && e.getAttribute('aria-disabled') !== 'true').length,
    labels: [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label')).filter(l => /fechado|indisponível/.test(l)).slice(0, 6),
  }));
  await click(p, 'Próximo mês');
  // Último dia aberto do mês seguinte: fora da tira de 14 dias.
  const target = await p.eval(() => [...document.querySelectorAll('[aria-label]')].filter(e => /^\S+, \d+ de \S+$/.test(e.getAttribute('aria-label')) && e.getAttribute('aria-disabled') !== 'true').at(-1)?.getAttribute('aria-label'));
  await click(p, target);
  await sleep(1500);
  await click(p, 'Outra');
  await click(p, 'Fechar');
  await p.eval(() => { const s = [...document.querySelectorAll('div')].find(d => d.scrollWidth > d.clientWidth + 20 && getComputedStyle(d).overflowX !== 'visible'); if (s) s.scrollLeft = s.scrollWidth; });
  await sleep(500);
  await p.screenshot({ path: 'docs/capturas/v2-agendar-outra-data.png', format: 'png' });
  const picked = await p.eval(() => ({ selected: [...document.querySelectorAll('[aria-pressed="true"]')].map(e => e.getAttribute('aria-label')), summary: document.body.innerText.split('\n').slice(-4), scrollWidth: document.documentElement.scrollWidth }));
  const proof = { services, calendar, target, picked, errors: p.consoleErrors };
  writeFileSync('docs/capturas/v2-agendar.json', JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof).slice(0, 2500));
} finally { await browser.close(); }
