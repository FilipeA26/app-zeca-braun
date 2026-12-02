# v4 · Plataforma "Hora Marcada" — telas que faltam (02/12/2026)

Leia também `AGENTS-BRIEF.md` (regras gerais, gosto visual) e `docs/pesquisa/striva-plataforma.md`
(o que estamos copiando da Striva, e o que fica para depois). Quem escreve este arquivo: o Orquestrador
("App De Barbearia"). Ninguém pergunta nada ao Filipe: dúvida → `maestri ask "App De Barbearia" "..."`
(uma linha, sem acentos, sem parênteses).

## Onde estamos
O app deixou de ser só da Zeca Braun: virou uma plataforma de agendamento para vários negócios
(barbearias, salões, estúdios), com a Zeca Braun já cadastrada. Backend pronto e aplicado no Supabase
(projeto `jgknsoykexicndmknfoi`, sa-east-1):
- Esquema e RPCs: `supabase/plataforma.sql` (leia inteiro). RLS: cliente vê os próprios horários, membro
  (`dono`/`equipe`) vê os do negócio; dono edita negócio, unidades, serviços e equipe.
- Cliente do app: `src/lib/supabase.ts`, `src/lib/api.ts` (todas as chamadas já existem: `listBusinesses`,
  `agenda`, `setStatus`, `cancel`, `createBusiness`, `addMember`, `allServices`, `saveService`, `allStaff`,
  `saveStaff`, `saveUnit`, `saveBusiness`).
- Contextos: `AuthContext` (sessão, perfil, `memberships`), `BusinessContext` (negócio aberto, `setSlug`),
  `BookingContext`. Já ligados em `app/_layout.tsx`, onde as rotas novas também já estão registradas.
- UI pronta para reusar: `src/components/ui.tsx` (Page, Section, Row, Button, Choice, Avatar, Notice, Tap,
  `ui`, `c`, `maskPhone`), `Segmented`, `Reveal`, `src/motion.ts`, `src/theme.ts`, `src/lib/haptics.ts`,
  `src/lib/links.ts`. Copie o padrão de `app/entrar.tsx`, `app/(tabs)/perfil.tsx` e `app/(tabs)/agenda.tsx`.

## Telas que faltam (já chamadas pelo código; hoje dão 404)

### Agente NAVALHA — `app/painel.tsx` (e componentes em `src/components/painel/**`)
Painel do negócio, aberto pelo Perfil com `router.push({ pathname: '/painel', params: { negocio: businessId } })`.
Só para quem tem `membership` naquele negócio; sem permissão → mensagem e voltar.
1. **Agenda ao vivo** (aba padrão): tira de dias (hoje + 13), lista dos horários do dia com hora, cliente,
   celular (toque → WhatsApp/ligar), serviços, profissional, preço; ações "Concluído", "Não veio",
   "Cancelar" (com confirmação) via `api.setStatus`/`api.cancel`. **Ao vivo**: assinar o Realtime do
   Supabase em `appointments` filtrado por `business_id` e recarregar; quando chegar INSERT novo, mostrar
   um aviso no topo ("Novo horário: Fulano, sex 10:30") + `haptic`. Equipe (`role = equipe`) vê só o
   próprio profissional (`staffId`) por padrão, com opção "Todos".
2. **Serviços** (só dono): listar `allServices`, criar/editar (nome, duração em min, preço ou vazio =
   "Consultar", categoria), ativar/desativar.
3. **Equipe** (só dono): listar `allStaff`, adicionar profissional (nome + unidade), ativar/desativar,
   "Ligar à conta" pelo celular (`addMember`; erro `USER_NOT_FOUND` já tem mensagem em `errorMessage`).
4. **Horários e dados** (só dono): por unidade, horário de cada dia (aberto/fechado + abre/fecha, passos
   de 30 min) → `saveUnit`; dados do negócio (nome, sobre, WhatsApp, Instagram) → `saveBusiness`.
Depois de salvar, chamar `reload()` do `BusinessContext` se for o negócio aberto.

### Agente PENTE — `app/explorar.tsx`, `app/contato.tsx`, `app/novo-negocio.tsx`
1. **Explorar**: lista de negócios publicados (`api.listBusinesses`) com logo/inicial, nome, segmento
   (`SEGMENT_LABEL`), cidade; busca por nome; filtro por segmento. Toque → `setSlug(slug)` e
   `router.navigate('/')`. O negócio aberto aparece marcado.
2. **Contato** (o pedido do Filipe: "uma função para entrar em contato com o próprio salão"): do negócio
   aberto — WhatsApp (com mensagem pronta), Ligar, Instagram (se houver), e por unidade: endereço,
   "Como chegar" (Maps por coordenada; sem coordenada, por endereço), telefone da unidade, horário da
   semana e "aberto agora / abre às". Use `src/lib/links.ts` e o `openStatus` que já existe (procure).
3. **Novo negócio**: exige sessão (sem sessão → `/entrar?depois=novo-negocio`). Formulário: nome,
   segmento (chips), WhatsApp, nome da unidade, endereço, bairro, cidade → `api.createBusiness` →
   `auth.refresh()` → `setSlug(slug)` → abrir `/painel` do negócio novo com texto "Cadastre seus serviços".

## Regras
- **Cada um edita só os próprios arquivos.** Precisa mudar arquivo comum (`api.ts`, `ui.tsx`, contextos,
  `_layout.tsx`, SQL)? Peça ao Orquestrador. Não instalar pacote, não mexer no Supabase por SQL, não git,
  não deploy, não criar conta em serviço nenhum.
- Visual: o tema atual (`src/theme.ts`), Instrument Serif nos títulos, Manrope no resto, ícones
  `lucide-react-native` (nunca emoji), listas com divisória de 1 px, sem cartão dentro de cartão, sem
  rótulo em caixa-alta acima de título, toque mínimo 48. Texto em português do Brasil **com acentos**.
- Nada inventado: nenhum preço, nome, número ou avaliação que não venha do banco.
- Testes no banco real: pode criar contas de teste pelo app (nome começando com "Teste", celular
  `(33) 90000-00xx`) e agendamentos de teste; **anote no relatório tudo o que criou** para o Orquestrador
  apagar depois.

## Pronto =
- `npx tsc --noEmit` sem erro.
- Tela funcionando no `expo start --web` (porta 8081 — se já estiver no ar, use o que está; não suba outro
  na mesma porta) e conferida com o portal do Maestri a 390 px: capturas em `docs/capturas/v4/`
  (`navalha-*.png` / `pente-*.png`), **olhadas** por você. Console sem erro.
- Relatório em `docs/relatorios/navalha.md` ou `pente.md`: o que fez, arquivos, provas (comandos e
  saídas), o que criou no banco, o que não conseguiu.
- Avisar: `maestri ask "App De Barbearia" "Navalha terminou o painel relatorio em docs/relatorios/navalha.md"`.
