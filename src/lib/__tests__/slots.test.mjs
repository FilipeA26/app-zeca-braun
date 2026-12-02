import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

// Node 24: transpila apenas os módulos puros em memória, sem instalar runner.
const cache = new Map();
function load(path) {
  path = resolve(path);
  if (cache.has(path)) return cache.get(path);
  const code = stripTypeScriptTypes(readFileSync(path, 'utf8')).replace(/import\s*\{([^}]+)\}\s*from\s*'([^']+)'\s*;/g, (_, names, source) => `const {${names}} = require('${source}');`).replace(/export (const|function)/g, '$1');
  const names = [...stripTypeScriptTypes(readFileSync(path, 'utf8')).matchAll(/export (?:const|function) (\w+)/g)].map(m => m[1]);
  const exports = new Function('require', `${code}\nreturn {${names.join(',')}};`)(source => load(resolve(dirname(path), source + '.ts')));
  cache.set(path, exports); return exports;
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const { getAvailableSlots, getBookableDays, isOpenNow, bundleServices, findNextFreeSlot } = load(resolve(root, 'lib/slots.ts'));
const { UNITS } = load(resolve(root, 'data/units.ts'));
const { SERVICES } = load(resolve(root, 'data/services.ts'));
const unit = UNITS.find(u => u.id === 'cidade-alta');
const now = new Date('2026-10-28T07:00:00-03:00');
const base = { unit, service: SERVICES.find(s => s.durationMin === 30), barberId: null, date: new Date('2026-10-30T12:00:00-03:00'), appointments: [], barbers: [], now };
const slots = (extra={}) => getAvailableSlots({ ...base, ...extra });
const busy = (extra={}) => ({ id:'a', unitId:unit.id, serviceId:'corte', barberId:null, startsAt:'2026-10-30T08:00:00-03:00', endsAt:'2026-10-30T08:30:00-03:00', customerName:'Teste', customerPhone:'33999999999', status:'confirmed', createdAt:now.toISOString(), ...extra });
test('domingo sem horários', () => assert.deepEqual(slots({ date:new Date('2026-11-01T12:00:00-03:00') }), []));
test('sábado termina às 16h', () => assert.equal(slots({ date:new Date('2026-10-31T12:00:00-03:00') }).at(-1).label,'15:30'));
test('60 minutos não começa 18h30', () => assert.equal(slots({service:SERVICES.find(s=>s.durationMin===60)}).at(-1).label,'18:00'));
test('hoje aplica agora + 30 minutos exatos', () => assert.equal(slots({date:now,now:new Date('2026-10-28T08:01:00-03:00')})[0].label,'09:00'));
test('zero barbeiros equivale a uma cadeira', () => assert.equal(slots({appointments:[busy()]})[0].label,'08:30'));
test('cancelado não bloqueia e intervalos adjacentes são livres', () => assert.equal(slots({appointments:[busy({status:'cancelled'})]})[0].label,'08:00'));
const barbers = [{id:'b1',unitId:unit.id,name:'Teste 1'},{id:'b2',unitId:unit.id,name:'Teste 2'}];
test('primeiro disponível usa outra cadeira', () => assert.equal(slots({barbers,appointments:[busy({barberId:'b1'})]})[0].label,'08:00'));
test('todas cadeiras ocupadas removem horário', () => assert.equal(slots({barbers,appointments:barbers.map(b=>busy({barberId:b.id}))})[0].label,'08:30'));
test('profissional específico ocupado', () => assert.equal(slots({barbers,barberId:'b1',appointments:[busy({barberId:'b1'})]})[0].label,'08:30'));
test('outra unidade não interfere', () => assert.equal(slots({appointments:[busy({unitId:'outra'})]})[0].label,'08:00'));
test('janela inclui hoje e hoje +90, exclui passado e +91', () => { assert.equal(getBookableDays(unit,now).length,91); assert.equal(slots({date:new Date('2026-10-27T12:00:00-03:00')}).length,0); assert.ok(slots({date:new Date('2027-01-26T12:00:00-03:00')}).length>0); assert.equal(slots({date:new Date('2027-01-29T12:00:00-03:00')}).length,0); });
test('fuso independe do fuso do processo e fechamento é exclusivo', () => { assert.equal(isOpenNow(unit,new Date('2026-10-30T21:59:00Z')).open,true); assert.equal(isOpenNow(unit,new Date('2026-10-30T22:00:00Z')).open,false); });
test('períodos corretos', () => { const all=slots(); assert.equal(all.find(s=>s.label==='11:30').period,'manha'); assert.equal(all.find(s=>s.label==='12:00').period,'tarde'); assert.equal(all.find(s=>s.label==='18:00').period,'noite'); });
test('sábado às 17h aponta próxima abertura na segunda às 08h', () => assert.equal(isOpenNow(unit,new Date('2026-10-31T17:00:00-03:00')).nextOpenAt,'2026-11-02T08:00:00-03:00'));
test('domingo e antes de abrir retornam próxima abertura', () => {
  assert.equal(isOpenNow(unit,new Date('2026-11-01T12:00:00-03:00')).nextOpenAt,'2026-11-02T08:00:00-03:00');
  assert.equal(isOpenNow(unit,now).nextOpenAt,'2026-10-28T08:00:00-03:00');
});

test('pacote soma duração e preço; "Consultar" anula o preço', () => {
  const corte = SERVICES.find(s => s.id === 'corte'), barba = SERVICES.find(s => s.id === 'barba');
  const pack = bundleServices([corte, barba]);
  assert.equal(pack.durationMin, 80); assert.equal(pack.price, 75);
  assert.equal(bundleServices([corte, { ...barba, price: null }]).price, null);
  assert.equal(bundleServices([]), undefined);
});
test('pacote de 80 min não começa depois das 17h40 num dia que fecha às 19h', () => {
  const pack = bundleServices([SERVICES.find(s => s.id === 'corte'), SERVICES.find(s => s.id === 'barba')]);
  assert.equal(slots({ service: pack }).at(-1).label, '17:30');
});
test('próximo livre pula o domingo fechado e acha segunda 08:00', () => {
  const slot = findNextFreeSlot({ unit, service: base.service, barberId: null, appointments: [], barbers: [], now: new Date('2026-10-31T16:30:00-03:00') });
  assert.equal(slot.startsAt, '2026-11-02T08:00:00-03:00');
});
test('Centro abre domingo até 18h e dias úteis até 20h', () => {
  const centro = UNITS.find(u => u.id === 'centro');
  assert.equal(slots({ unit: centro, date: new Date('2026-11-01T12:00:00-03:00') }).at(-1).label, '17:30');
  assert.equal(slots({ unit: centro }).at(-1).label, '19:30');
});
