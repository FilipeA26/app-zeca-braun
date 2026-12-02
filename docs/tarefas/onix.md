# Tarefa · Ônix (Codex) — scaffold + telas

Leia `AGENTS-BRIEF.md` inteiro antes. Seus arquivos: `package.json`, `app.json`, `tsconfig.json`, `app/**`, `src/theme.ts`, `src/motion.ts`, `src/components/**`. NÃO edite `src/lib/**` nem `src/data/**` (já existem; são contratos). `src/lib/slots.ts` e `src/lib/repo*.ts` são do Granito e chegam em paralelo.

## Passo 1 — scaffold (só você instala)
1. A pasta já tem `AGENTS-BRIEF.md`, `docs/` e `src/`. Crie o projeto Expo TypeScript com expo-router numa pasta temporária (ex.: `npx create-expo-app@latest _tmp --template default`), mova o conteúdo para a raiz SEM apagar `src/lib`, `src/data`, `docs`, `AGENTS-BRIEF.md`, e remova o exemplo que não for usar (telas de demonstração, componentes do template).
2. Instale com `npx expo install`: react-native-reanimated, react-native-svg, lucide-react-native, @expo-google-fonts/instrument-serif, @expo-google-fonts/manrope, expo-font, expo-linking, @react-native-async-storage/async-storage, @supabase/supabase-js, react-native-url-polyfill, date-fns, react-native-web, react-dom, @expo/metro-runtime.
3. `app.json`: name "Zeca Braun", slug "zeca-braun", scheme "zecabraun", `android.package` "com.zecabraun.app", `userInterfaceStyle` "dark", fundo `#14100D`, splash com fundo `#14100D`.
4. Avise: `maestri ask "Barbearia" "Onix scaffold pronto"`.

## Passo 2 — tema e movimento
`src/theme.ts` com os tokens EXATOS da tabela do brief (cores, fontes, raios, espaçamento). `src/motion.ts` com a mola única e as durações. Nenhuma cor literal fora do `theme.ts`.

## Passo 2b — AMOSTRA (pare aqui)
Faça só a aba **Início** + a barra de abas, suba o web na 8081, capture a 390×844 em `docs/capturas/amostra-inicio.png` e avise: `maestri ask "Barbearia" "Onix amostra pronta em docs/capturas/amostra-inicio.png"`. Espere o OK do Orquestrador antes do Passo 3.

## Passo 3 — telas (ver "Telas" no brief)
Abas: Início · Agendar · Meus horários · Unidades (ícones lucide, aba ativa âmbar, barra em `surface` com divisória `line`). Telas usam `UNITS`, `SERVICES`, `BARBERS` de `src/data/*` e, para horários e agendamentos, as funções do Granito:
- `import { getAvailableSlots } from '@/src/lib/slots'` → `getAvailableSlots({ unit, service, barberId, date, appointments, barbers, now }): Slot[]`
- `import { repo } from '@/src/lib/repo'` → `repo.listAppointments(unitId, fromISO, toISO)`, `repo.create(NewAppointment)`, `repo.listByPhone(phone)`, `repo.cancel(id)` (todas Promise).
Se os arquivos do Granito ainda não existirem quando você chegar nas telas, faça as telas contra essas assinaturas e confira depois; NÃO crie esses arquivos você mesmo.

Detalhes que contam:
- Tira de datas horizontal (20 dias): dia da semana curto + número; domingo esmaecido com "Fechado"; selecionado com fundo âmbar + `amberGlow`.
- Grade de horários em 3 colunas, agrupada por Manhã/Tarde/Noite; sem horários → texto "Sem horários livres neste dia".
- Celular com máscara "(33) 99999-9999"; botão Confirmar desabilitado até tudo estar preenchido.
- Rotas: `https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`. Ligar: `tel:+55...`. WhatsApp: `https://wa.me/55...`.
- Movimento com Reanimated, mola do `motion.ts`, `useReducedMotion`.
- Acessibilidade: `accessibilityRole`/`accessibilityLabel` nos toques, alvos ≥ 48 dp.

## Da pesquisa do Âmbar (docs/pesquisa/appbarber.md) — obrigatório
- Início: próximo agendamento com **data e hora visíveis** na própria linha, sem abrir detalhe.
- Agendar: sem carrinho; horários livres na própria tela; **o estado do fluxo se mantém** ao trocar de aba e voltar.
- Seus dados: só nome + celular, sem login; nome com acento aceito.
- Meus horários: hora e unidade na linha; cancelar = 1 toque + confirmação.
- Sem pedido de avaliação, sem notificação de propaganda, sem pagamento na v1.

## Provas antes de dizer pronto
- `npx tsc --noEmit` sem erros.
- `npx expo start --web --port 8081` sobe e as 5 telas abrem sem erro no console. Capturas a 390×844 em `docs/capturas/` (use o navegador headless que tiver: Edge `--headless --screenshot`).
- Relatório em `docs/relatorios/onix.md` e `maestri ask "Barbearia" "Onix terminou as telas relatorio em docs/relatorios/onix.md"`.
