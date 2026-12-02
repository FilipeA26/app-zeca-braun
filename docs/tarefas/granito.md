# Tarefa · Granito (Codex) — regras de horário, dados e Supabase

Leia `AGENTS-BRIEF.md` inteiro antes. Seus arquivos: `src/lib/slots.ts`, `src/lib/repo.ts`, `src/lib/repo-mock.ts`, `src/lib/repo-supabase.ts`, `src/lib/__tests__/**`, `supabase/schema.sql`, `docs/supabase.md`. NÃO edite `src/lib/types.ts` nem `src/data/**` (contratos do Orquestrador). NÃO rode `npm install`: o Ônix está montando o projeto Expo em paralelo; se precisar de pacote, peça ao Orquestrador.

## 1. `src/lib/slots.ts` (puro, sem React)
```ts
export function getAvailableSlots(args: {
  unit: Unit; service: Service; barberId: string | null; date: Date;
  appointments: Appointment[]; barbers: Barber[]; now: Date;
}): Slot[]
export function getBookableDays(unit: Unit, now: Date): { date: Date; closed: boolean }[]  // BOOKING_WINDOW_DAYS
export function isOpenNow(unit: Unit, now: Date): { open: boolean; closesAt?: string; opensAt?: string }
```
Regras: seção "Regras de agendamento" do brief, constantes de `src/data/hours.ts`. Fuso America/Sao_Paulo (UTC-03:00 fixo; sem horário de verão desde 2019). `period`: manhã < 12:00, tarde < 18:00, noite ≥ 18:00.

## 2. Repositório
- `repo.ts`: interface `Repo { listAppointments(unitId, fromISO, toISO); create(NewAppointment): Promise<Appointment>; listByPhone(phone); cancel(id) }` e `export const repo` = Supabase se `process.env.EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` existirem, senão Mock.
- `repo-mock.ts`: AsyncStorage, chave `zb:appointments`; `create` recusa conflito (mesma regra do slots) com erro `SLOT_TAKEN`.
- `repo-supabase.ts`: `createClient` com AsyncStorage + `import 'react-native-url-polyfill/auto'`; `create` chama a RPC `book_appointment`; erro de conflito vira `SLOT_TAKEN`.

## 3. `supabase/schema.sql`
Tabelas `units`, `services`, `barbers`, `appointments` (com `tstzrange` + constraint de exclusão `btree_gist` impedindo sobreposição por unidade+barbeiro quando `status='confirmed'`). Para "primeiro disponível" com 0 barbeiros, a unidade conta como 1 cadeira: trate na RPC. RLS ligado: anon pode ler units/services/barbers e só as colunas de horário de appointments (via view ou RPC `busy_slots(unit_id, from, to)` sem nome/telefone); insert só pela RPC `book_appointment` (security definer, valida horário de funcionamento); `my_appointments(phone)` e `cancel_appointment(id, phone)`. Seed com a unidade e os serviços de `src/data/*` (price null). `docs/supabase.md`: passo a passo para o Filipe criar o projeto, colar o SQL e preencher o `.env`.

## 4. Testes
Testes de `slots.ts` (Node puro: `node --test` com `tsx`, ou script `.mjs` que você conseguir rodar SEM instalar nada — se não houver runner disponível, escreva os casos e peça ao Orquestrador para instalar). Casos mínimos: domingo vazio; sábado termina 16:00; serviço de 60 min não começa às 18:30; hoje respeita now+30; conflito some; 0 barbeiros = 1 cadeira.

## Provas
`npx tsc --noEmit` (assim que o Ônix terminar o scaffold) + saída dos testes no relatório `docs/relatorios/granito.md`. Depois: `maestri ask "Barbearia" "Granito terminou relatorio em docs/relatorios/granito.md"`.
