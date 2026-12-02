# Passagem Codex → Claude (29/10/2026, 00:25) — a cota de 5 h do Codex acabou

Você assume o nó do agente com o mesmo nome. Leia, nesta ordem: `AGENTS-BRIEF.md`, `docs/tarefas/v2-direcao.md` (paleta v2 substitui a do brief), e o relatório do seu antecessor em `docs/relatorios/<onix|granito>.md`. Mesma tabela de propriedade de arquivos. Não pergunte nada ao Filipe; dúvidas → `maestri ask "Barbearia" "..."`.

## Ônix (telas, tema, componentes fora de stage; único que instala pacotes)
Revisão pendente do Orquestrador:
1. **Variante A quebra no web**: `Uncaught Error: Failed to set an indexed property [0] on 'CSSStyleDeclaration'` vindo de `@shopify/react-native-skia/lib/module/Platform/Platform.web.js`. Causa provável: array de estilos passado a um componente Skia no web (achatar com `StyleSheet.flatten`) ou Skia renderizado antes de `LoadSkiaWeb`. Corrija.
2. Duotone: foto em P&B com sombras `violetDeep` e luzes quase brancas; roxo só nas sombras (o Granito já ajustou parte disso no stage — confira antes de mexer).
3. O servidor Expo web caiu com a troca: suba **um** `npx expo start --web --port 8081` (confira antes com `Get-NetTCPConnection -LocalPort 8081`).
4. Recapture `docs/capturas/v2-inicio-a.png` e `v2-inicio-b.png` (390×844) e avise.
Depois do OK do Orquestrador: telas Agendar, Meus horários, Unidades e Confirmado na paleta v2 (superfícies translúcidas quando o Palco está ativo).

## Granito (src/components/stage/**, src/lib/**)
O antecessor achou a malha entortada em `docs/capturas/palco-frames/025.png` (473 ms), corrigiu a espera do `onReady` do Skia, a miniatura translúcida quando ativo e o duotone com luzes quase brancas, e estava **refazendo a prova final**. Termine: escolha visualmente um quadro do meio que mostre a foto saindo do retângulo e entortada → `docs/capturas/palco-meio.png`; Palco aberto com a foto em cor real ocupando a tela atrás do conteúdo → `palco-aberto.png`; `npx tsc --noEmit` limpo. Relatório e aviso.

## Atualização 00:35 (Orquestrador)
- **Preços reais**: `src/data/services.ts` agora tem 17 serviços com preço (R$) e `category` (novo campo opcional em `types.ts`) + `SERVICE_CATEGORIES`. Durações são estimativa.
  - Ônix: a escolha de serviço vira lista agrupada por categoria (rótulo da categoria em Manrope 13 muted, sem caixa-alta), preço à direita "R$ 40" (formato pt-BR, vírgula quando houver centavos) e duração discreta "30 min". Resumo fixo mostra o preço.
  - Granito: atualize o seed de `services` em `supabase/schema.sql` (coluna category + price) a partir de `services.ts`.
- **Outras datas**: `BOOKING_WINDOW_DAYS` = 90. Ônix: tira horizontal mostra os próximos 14 dias + um último item "Outra data" que abre um **calendário mensal** (folha inferior, navegação de mês manual, domingos e dias fora da janela desabilitados, `getBookableDays`). Data escolhida no calendário aparece selecionada na tira.

## Atualização 00:40 — pedido do Filipe: "Não precisa colocar o roxo na imagem"
- **Fotos sem tinta roxa e sem duotone**, em todo lugar (miniatura, herói, Palco). A foto aparece em **cor real**.
- Para o texto sobre a foto continuar legível: só um véu escuro neutro embaixo (preto-tinta `bg` de 0% → ~70%, de baixo para cima). Nada de roxo no véu.
- O roxo `violet` continua só na interface (botão, seleção, aba ativa).
- Palco: mantém o desdobramento (malha entortando) e o fundo escurecido/desfocado; só some a interpolação de cor.
