// Prova do backend real (Supabase): node supabase/testar-backend.mjs
// Cria um cliente de teste com celular aleatório, agenda, testa conflito, remarca e cancela.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { createClient } = require('@supabase/supabase-js');

const URL = 'https://jgknsoykexicndmknfoi.supabase.co';
const KEY = 'sb_publishable_yAZSbrkFzh7aAvl36B666Q_6ijNhq7T';
const ok = (cond, msg) => { console.log(`${cond ? 'OK ' : 'FALHOU'}  ${msg}`); if (!cond) process.exitCode = 1; };
const client = () => createClient(URL, KEY, { auth: { persistSession: false } });

const anon = client();
const { data: biz } = await anon.from('businesses').select('id,name,units(id,name,hours),services(id,name,duration_min,price),staff(id,name,unit_id)').eq('slug', 'zeca-braun').single();
ok(biz?.services?.length === 19 && biz.units.length === 2 && biz.staff.length === 3, `vitrine pública: ${biz?.services?.length} serviços, ${biz?.units?.length} unidades, ${biz?.staff?.length} profissionais`);
const centro = biz.units.find(u => u.name === 'Centro');
const corte = biz.services.find(s => s.name === 'Corte');
const barba = biz.services.find(s => s.name === 'Barba');
const pedro = biz.staff.find(s => s.name === 'Pedro');

const { data: leak } = await anon.from('appointments').select('*');
ok(Array.isArray(leak) && leak.length === 0, 'anônimo não lê agendamentos');

const phone = '3399' + String(Math.floor(1e7 + Math.random() * 8e7)).slice(0, 7);
const { data: login, error: regErr } = await anon.rpc('register_customer', { p_name: 'Cliente Teste', p_phone: phone, p_password: 'teste123' });
ok(!regErr && /@tel\.horamarcada\.app$/.test(login), `cadastro por celular (${regErr?.message ?? login})`);
const { error: dupErr } = await anon.rpc('register_customer', { p_name: 'Outro', p_phone: phone, p_password: 'teste123' });
ok(dupErr?.message === 'PHONE_TAKEN', 'mesmo celular duas vezes é recusado');

const user = client();
const { error: badPw } = await user.auth.signInWithPassword({ email: login, password: 'errada' });
ok(!!badPw, 'senha errada é recusada');
const { data: sess, error: inErr } = await user.auth.signInWithPassword({ email: login, password: 'teste123' });
ok(!inErr && !!sess.session, `login com celular + senha (${inErr?.message ?? 'sessão aberta'})`);

// próxima segunda às 10:00 (Centro abre 08:00)
const d = new Date(); d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7));
const day = d.toISOString().slice(0, 10);
const at = `${day}T10:00:00-03:00`;
const { data: a1, error: e1 } = await user.rpc('book', { p_unit: centro.id, p_service_ids: [corte.id, barba.id], p_staff: pedro.id, p_starts_at: at });
ok(!e1 && a1?.durationMin === 80 && Number(a1?.price) === 75, `agendar Corte + Barba com Pedro: ${e1?.message ?? `${a1.durationMin} min, R$ ${a1.price}`}`);
const { error: e2 } = await user.rpc('book', { p_unit: centro.id, p_service_ids: [corte.id], p_staff: pedro.id, p_starts_at: `${day}T10:30:00-03:00` });
ok(e2?.message === 'SLOT_TAKEN', 'horário sobreposto com o mesmo profissional é recusado');
const { data: a2, error: e3 } = await user.rpc('book', { p_unit: centro.id, p_service_ids: [corte.id], p_staff: null, p_starts_at: `${day}T10:30:00-03:00` });
ok(!e3 && a2.barberId !== pedro.id, `"primeiro disponível" escolhe outro profissional (${e3?.message ?? 'ok'})`);
const { error: e4 } = await user.rpc('book', { p_unit: centro.id, p_service_ids: [corte.id], p_staff: null, p_starts_at: `${day}T10:15:00-03:00` });
ok(e4?.message === 'INVALID_TIME', 'horário fora da grade de 30 min é recusado');
const { error: e5 } = await user.rpc('book', { p_unit: centro.id, p_service_ids: [corte.id], p_staff: null, p_starts_at: `${day}T19:40:00-03:00` });
ok(e5?.message === 'INVALID_TIME', 'serviço que passa do fechamento é recusado');

const { data: busy } = await anon.rpc('busy_slots', { p_unit: centro.id, p_from: `${day}T00:00:00-03:00`, p_to: `${day}T23:59:00-03:00` });
ok(busy.length >= 2 && busy.every(b => !('customerName' in b)), `ocupados públicos sem dados do cliente (${busy.length})`);

const { data: r, error: e6 } = await user.rpc('book', { p_unit: centro.id, p_service_ids: [barba.id], p_staff: pedro.id, p_starts_at: `${day}T14:00:00-03:00`, p_reschedule: a1.id });
ok(!e6 && r.id, `remarcar (${e6?.message ?? 'novo criado'})`);
const { data: mine } = await user.from('appointments').select('id,status').order('starts_at');
ok(mine.find(x => x.id === a1.id)?.status === 'cancelled', 'o horário antigo virou cancelado');

const { error: e7 } = await user.rpc('set_appointment_status', { p_id: r.id, p_status: 'done' });
ok(e7?.message === 'APPOINTMENT_NOT_FOUND', 'cliente não marca o próprio horário como concluído');

for (const id of [a2.id, r.id]) await user.rpc('cancel_appointment', { p_id: id });
const { data: after } = await user.from('appointments').select('status');
ok(after.every(x => x.status === 'cancelled'), 'cancelar os horários de teste');

const other = client();
const login2 = (await anon.rpc('register_customer', { p_name: 'Segundo Teste', p_phone: phone.replace(/.$/, c => String((+c + 1) % 10)), p_password: 'teste123' })).data;
await other.auth.signInWithPassword({ email: login2, password: 'teste123' });
const { data: seen } = await other.from('appointments').select('id');
ok(seen.length === 0, 'outro cliente não vê os horários do primeiro');
console.log(`\ncontas de teste: ${login} / ${login2}`);
