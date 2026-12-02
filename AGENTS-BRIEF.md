# AGENTS-BRIEF · App Barbershop Zeca Braun (Android)

Leia INTEIRO antes de tocar em qualquer arquivo. Versão 1 (28/10/2026). Quem escreve este arquivo é só o Orquestrador ("Barbearia").

## O pedido do Filipe
App **Android** para a Barbershop Zeca Braun: agendamento de horário (datas + horários de funcionamento) e **escolha da unidade/endereço**. Premium, moderno, minimalista. A barbearia tem **duas unidades**: a primeira está abaixo; a segunda chega depois (o app precisa aceitar N unidades só editando dados).

Ninguém pergunta nada ao Filipe. Dúvida → `maestri ask "Barbearia" "..."` (uma linha, sem acentos, sem parênteses, sem quebra de linha).

## Fatos verificados (Google Maps, 28/10/2026) — use só estes
- Nome: **Barbershop Zeca Braun** · nota 5,0 (145 avaliações)
- Unidade 1: **R. Marcelo Guedes, 93 - Lj A - Cidade Alta, Teófilo Otoni - MG, 39800-109**
- Coordenadas: -17.8610144, -41.5130459 · Plus Code 4FQP+HQ
- Telefone: (33) 99931-5092 (tel:+5533999315092)
- Horário (Maps): seg–sex 08:00–19:00 · sáb 08:00–16:00 · dom fechado. O Filipe pediu "8h às 19h": vale seg–sex; sábado segue o Maps. Tudo em `src/data/hours.ts`, fácil de mudar.

**Nada inventado:** preço, nome de barbeiro, serviço específico da casa, depoimento, número. Preço desconhecido = `null` e a tela mostra "Consultar". Barbeiros: a lista começa VAZIA e o app mostra só "Primeiro disponível" até o Filipe mandar nomes. Serviços genéricos permitidos (Corte, Barba, Corte + Barba, Sobrancelha, Pigmentação) com duração em minutos e `price: null`.

## Pilha (fixa)
- **Expo (SDK mais recente estável) + React Native + TypeScript estrito + expo-router** (rotas em `app/`).
- `react-native-reanimated` (movimento), `react-native-svg` + `lucide-react-native` (ícones; NUNCA emoji como ícone), `@expo-google-fonts/instrument-serif` + `@expo-google-fonts/manrope`, `expo-linking` (Rotas/telefone/WhatsApp), `@react-native-async-storage/async-storage`, `@supabase/supabase-js`, `date-fns` (com locale pt-BR).
- Só o **Ônix** roda `npx`/`npm install`. Os outros NÃO instalam nada: precisa de pacote → pede ao Orquestrador.
- Nenhum agente faz git, cria conta, faz deploy ou sobe outro servidor dev. Ônix pode subir **um** `npx expo start --web` na porta 8081 para capturas.
- Build Android (APK) é do Orquestrador (JDK 17 + Android SDK locais, `npx expo prebuild` + Gradle).

## Arquitetura
```
app/                      rotas expo-router
  _layout.tsx             fontes, tema, Stack
  (tabs)/_layout.tsx      abas: Início · Agendar · Meus horários · Unidades
  (tabs)/index.tsx        Início
  (tabs)/agendar.tsx      fluxo de agendamento
  (tabs)/meus.tsx         meus agendamentos
  (tabs)/unidades.tsx     unidades (endereço, Rotas, ligar)
  confirmado.tsx          tela de confirmação
src/theme.ts              tokens (cores, tipos, espaçamento, raios) — só daqui
src/motion.ts             curva/mola única + durações
src/data/units.ts         unidades (1 agora; a 2ª depois)
src/data/services.ts      SERVICES (price: null) + BARBERS ([] por enquanto)
src/data/hours.ts         horário por dia da semana + intervalo do slot (30 min)
src/lib/types.ts          Unit, Service, Barber, Appointment, Slot, DayHours
src/lib/slots.ts          gera horários livres (puro, testável)
src/lib/repo.ts           interface Repo + escolha Mock/Supabase por env
src/lib/repo-mock.ts      AsyncStorage (funciona sem internet/sem conta)
src/lib/repo-supabase.ts  Supabase (EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY)
src/components/           componentes de UI
supabase/schema.sql       tabelas, RLS, RPCs
docs/pesquisa/            pesquisa AppBarber + Maps
docs/relatorios/<nome>.md relatório de cada agente (acrescenta, não apaga)
```

### Regras de agendamento (src/lib/slots.ts)
- Slots de 30 min. Um serviço de duração D só pode começar se **terminar até o fechamento** (seg–sex até 19:00; sáb até 16:00). Domingo: sem horários.
- Dias passados não aparecem; no dia de hoje, só horários a partir de agora + 30 min.
- Janela de agendamento: hoje + 20 dias.
- Conflito: um slot ocupado por agendamento (status `confirmed`) da mesma unidade e do mesmo barbeiro some; com "Primeiro disponível", o slot só some se TODOS os barbeiros da unidade estiverem ocupados (com 0 barbeiros cadastrados, a unidade conta como **1 cadeira**).
- No Supabase o conflito é garantido no banco (constraint de exclusão / RPC `book_appointment` com checagem atômica), não só no app.

## Direção visual — "Nogueira e Âmbar" (tirada das fotos reais da loja)
Interior: parede de ripas de madeira escura, LED âmbar quente atrás dos espelhos, cadeiras de couro preto, cromado. Fachada: placa azul-marinho com faixa laranja e letreiro vintage com navalha.

| Token | Valor | Quem usa |
|---|---|---|
| `bg` | `#14100D` (espresso, nunca preto puro) | fundo de todas as telas |
| `surface` | `#1D1712` | superfícies (listas, folha inferior) |
| `surfaceHi` | `#28201A` | item pressionado / selecionado |
| `line` | `#33291F` | divisórias de 1 px |
| `text` | `#F3ECE2` | texto principal |
| `muted` | `#A3937F` | texto secundário |
| `amber` | `#E9A84C` | **única cor de ação**: botão principal, slot selecionado, aba ativa |
| `amberGlow` | `rgba(233,168,76,0.18)` | brilho "LED" atrás do slot/data selecionados |
| `navy` | `#14223B` | **só** o cartão da unidade na Início e o cabeçalho da tela Unidades (eco da fachada) |
| `stripe` | `#F07F1E` | **só** um filete de 2 px no topo do cartão navy (eco da faixa laranja) |
| `danger` | `#E0654F` | cancelar |

- Títulos: **Instrument Serif** (grande, 34–44, tracking levemente negativo). Corpo/UI: **Manrope** (400/500/700). Nunca Inter, nunca título em caixa-alta com rótulo em cima.
- Minimalismo: listas com divisória de 1 px em vez de grade de cards iguais; **sem cartão dentro de cartão**; sem degradê roxo/azul; no máximo um cartão "de destaque" por tela.
- Raio 14 (botões/slots 12). Toque mínimo 48 dp. Espaçamento base 4.
- Movimento (`src/motion.ts`): uma mola única `{ damping: 22, stiffness: 140, mass: 1 }`, entradas por fade + 12 px, nada de auto-avanço. Respeitar "reduzir movimento" do sistema (`useReducedMotion`).
- Assinatura: o slot/data selecionados ganham o **brilho âmbar** (sombra/halo âmbar suave), como o LED dos espelhos.
- Textos em português do Brasil com acentos. Datas com `date-fns` pt-BR ("qui, 30 out").

## Telas
1. **Início** — saudação curta, marca "Zeca Braun" em Instrument Serif, cartão navy da unidade selecionada (endereço, "aberto agora/fecha às 19:00", botões Rotas e Ligar) com troca de unidade, próximo agendamento (se houver), botão principal "Agendar horário".
2. **Agendar** — uma tela, passos verticais que se revelam: Unidade (se >1) → Serviço → Profissional ("Primeiro disponível" + lista) → Data (tira horizontal de dias, domingo desabilitado com "Fechado") → Horário (grade de chips por período Manhã/Tarde/Noite) → Seus dados (nome + celular com máscara) → "Confirmar". Resumo fixo embaixo.
3. **Confirmado** — resumo, "Adicionar à agenda" opcional (pode ficar fora da v1), "Como chegar".
4. **Meus horários** — próximos e passados, cancelar com confirmação. Identifica o cliente pelo celular salvo no aparelho.
5. **Unidades** — lista de unidades: endereço, horário da semana, Rotas (abre Google Maps por coordenadas), Ligar, WhatsApp.

## Propriedade de arquivos — cada um edita SÓ os seus
| Agente | IA | Arquivos |
|---|---|---|
| **Barbearia** (Orquestrador) | Claude Code | este brief, `src/lib/types.ts`, `src/data/*`, revisão, build APK, git (só com o Filipe), Obsidian |
| **Ônix** | Codex | scaffold Expo, `package.json`, `app.json`, `app/**`, `src/theme.ts`, `src/motion.ts`, `src/components/**` |
| **Granito** | Codex | `src/lib/slots.ts`, `src/lib/repo*.ts`, `src/lib/__tests__/**`, `supabase/schema.sql`, `docs/supabase.md` |
| **Âmbar** | Antigravity (Claude Opus) | `docs/pesquisa/**` (pesquisa) e depois revisão read-only em `docs/revisao-ambar.md` |

## Como reportar
Relatório em `docs/relatorios/<seu-nome>.md` (o que fez, arquivos, provas: comandos e saídas), depois:
`maestri ask "Barbearia" "Onix terminou X relatorio em docs/relatorios/onix.md"` (sem acentos, sem parênteses, uma linha).
"Pronto" = `npx tsc --noEmit` sem erro + sua parte funcionando. Não diga que testou se não rodou.
