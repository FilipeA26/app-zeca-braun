import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const ts = require('typescript');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
function setup() {
  const values = new Map(); const cache = new Map();
  const storage = { getItem: async k => values.get(k) ?? null, setItem: async (k,v) => { values.set(k,v); } };
  function load(path) {
    path = resolve(path); if (cache.has(path)) return cache.get(path);
    const code = ts.transpileModule(readFileSync(path,'utf8'), { compilerOptions:{ module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, esModuleInterop:true } }).outputText;
    const module = {exports:{}}; cache.set(path,module.exports);
    new Function('require','module','exports',code)(source => source === '@react-native-async-storage/async-storage' ? storage : load(resolve(dirname(path),source+'.ts')),module,module.exports);
    return module.exports;
  }
  const { mockRepo } = load(resolve(root,'lib/repo-mock.ts'));
  const { getAvailableSlots, getBookableDays } = load(resolve(root,'lib/slots.ts'));
  const { UNITS } = load(resolve(root,'data/units.ts'));
  const { SERVICES } = load(resolve(root,'data/services.ts'));
  const now = new Date();
  const unit = UNITS.find(u=>u.id==='cidade-alta');
  const date = getBookableDays(unit,now).slice(1).find(d=>!d.closed).date;
  const slot = getAvailableSlots({unit,service:SERVICES[0],barberId:null,date,appointments:[],barbers:[],now})[0];
  return { repo:mockRepo, input:{unitId:unit.id,serviceId:SERVICES[0].id,barberId:null,startsAt:slot.startsAt,customerName:'Teste',customerPhone:'(33) 99999-9999'} };
}
test('reservas simultâneas locais confirmam somente uma cadeira', async () => {
  const {repo,input}=setup();
  const results=await Promise.allSettled([repo.create(input),repo.create(input)]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.find(r=>r.status==='rejected').reason.message,'SLOT_TAKEN');
});
test('consulta pessoal normaliza telefone e disponibilidade omite dados pessoais',async()=>{
  const {repo,input}=setup(); const a=await repo.create(input);
  assert.equal((await repo.listByPhone(input.customerPhone))[0].id,a.id);
  const busy=await repo.listAppointments(input.unitId,a.startsAt,a.endsAt);
  assert.equal(busy.length,1); assert.equal(busy[0].customerPhone,''); assert.equal(busy[0].customerName,'');
});
test('cancelar libera a cadeira',async()=>{const {repo,input}=setup(); const a=await repo.create(input); await repo.cancel(a.id); const b=await repo.create(input); assert.notEqual(a.id,b.id);});
test('cadastro inválido é recusado',async()=>{const {repo,input}=setup(); await assert.rejects(repo.create({...input,customerName:' '}),/INVALID_APPOINTMENT/); await assert.rejects(repo.create({...input,customerPhone:'123'}),/INVALID_APPOINTMENT/);});
