# Direção v2 · "Ametista em P&B" (pedido do Filipe, 29/10/2026) — SUBSTITUI a paleta "Nogueira e Âmbar" do brief

O Filipe pediu: paleta **roxo + preto/branco**, **fotos reais da barbearia** para chamar atenção, **uma foto por unidade**, e ao **tocar na foto ela cresce como o Play Reel do Lusion** (site da INET) e **vira o fundo do app**, que continua funcionando por cima. Design inovador, nem simples nem "cara de IA". Usar as skills instaladas.

## Skills (leia o SKILL.md antes de codar)
- Codex: `~/.codex/skills/animate-expo/SKILL.md`, `~/.codex/skills/mobile-native/SKILL.md`, `~/.codex/skills/design-taste-frontend/SKILL.md`, `~/.codex/skills/emil-design-eng/SKILL.md`
- Antigravity: os mesmos em `~/.gemini/config/skills/`.

## Conceito
Fotos em **preto e branco tingidas de roxo** (duotone) quando pequenas; ao crescer, **voltam às cores reais** — exatamente o truque do Lusion (miniatura tingida de azul → grande em cor real). O app é P&B; o roxo é a luz.

## Tokens v2 (substituem os do brief; só em `src/theme.ts`)
| Token | Valor | Quem usa |
|---|---|---|
| `bg` | `#0C0B0E` (preto-tinta, nunca `#000`) | fundo |
| `surface` | `#16141A` | folhas, listas |
| `surfaceHi` | `#221F28` | pressionado/selecionado |
| `line` | `#2B2731` | divisórias 1 px |
| `text` | `#F4F2F6` (branco-neve, nunca `#FFF` puro) | texto |
| `muted` | `#9A93A3` | secundário |
| `violet` | `#A57CFF` | **única cor de ação**: botão principal, data/slot selecionados, aba ativa |
| `violetDeep` | `#4B2A9E` | sombra do duotone das fotos |
| `violetGlow` | `rgba(165,124,255,0.22)` | halo do selecionado |
| `danger` | `#E5626A` | cancelar |
Proibido: degradê roxo→azul, roxo em fundo de tela inteira, cartão dentro de cartão, grade de cards iguais, rótulo caixa-alta sobre título, emoji como ícone, auto-avanço de carrossel.
Fontes: manter Instrument Serif (títulos) + Manrope (UI), salvo proposta melhor justificada na amostra.

## Fotos
`assets/fotos/` (quem baixa: Âmbar). Manifesto `assets/fotos/fotos.json`: `[{ "file", "unitId", "tema": "fachada|interior|cadeira|corte|produtos", "autor": "nome no Maps ou 'proprietário'", "w", "h" }]`. Unidade 1 = `cidade-alta`. A unidade 2 ainda não existe nos dados: o código aceita `photo` por unidade e cai numa foto padrão.
> Fotos do Google Maps servem para o protótipo. Antes de publicar na Play Store, o Filipe pede os originais à barbearia.

## O efeito "Palco" (dono: Granito) — `src/components/stage/**`
1. Miniatura da unidade (cartão com foto duotone roxa, cantos 20) na Início e em Unidades.
2. Toque → a foto **sai do retângulo da miniatura e se desdobra até a tela cheia**: cada canto com seu tempo (o canto tocado chega antes; o plano "entorta" no caminho e endireita ao chegar), leve pêndulo de rotação, tinta roxa → cor real ao longo do caminho. Implementação preferida: `@shopify/react-native-skia` (malha/shader com a fórmula do Lusion: `peso = 1 - (|x|^0,75 + (1-y)^1,5)/2`, `s = smoothstep(peso·0,3, 0,7 + peso·0,3, show)`); alternativa aceitável se Skia travar: Reanimated com `perspective` + `rotateY/skewY` + overlay de tinta, mantendo os cantos com atraso diferente.
3. Ao chegar: a foto **fica como fundo do app** (escurecida ~55% + leve desfoque), todas as abas por cima continuam funcionando. Botão discreto "Recolher" (ou toque longo na foto) volta à miniatura com o caminho reverso. A escolha persiste (AsyncStorage `zb:stage`).
4. Reduzir movimento: sem desdobramento; troca por fade.
5. API: `<StageProvider>` em `app/_layout.tsx`; `useStage()` → `{ open(photo, fromRect), close(), active }`; `<StageBackground/>` renderizado atrás do Stack/abas; `<StagePhoto photo unitId/>` = miniatura tocável que mede o próprio retângulo.
Só o Ônix instala pacotes: Granito pede `npx expo install @shopify/react-native-skia` ao Ônix via `maestri ask "Onix #2" ...`.

## Telas (dono: Ônix) — redesenho
- **Início**: a foto da unidade é o herói (StagePhoto grande, 4:5, duotone), nome em Instrument Serif sobre a foto, abaixo status "Aberto · fecha às 19:00", Rotas/Ligar; próximo horário; botão Agendar. Com mais de uma unidade: miniaturas lado a lado, rolagem horizontal **manual** com snap.
- **Unidades**: cada unidade com SUA foto (StagePhoto), endereço, horário da semana, Rotas/Ligar/WhatsApp.
- Agendar/Meus/Confirmado: nova paleta; quando o Palco estiver ativo, as superfícies ficam translúcidas (`surface` com 78% + blur) para a foto aparecer por trás.

## Amostra antes de tudo (lição 14 do cofre)
Ônix faz **2 variantes da Início** com a paleta v2 e a foto (A: herói em tela cheia; B: editorial com foto 4:5 e tipografia grande), capturas 390×844 em `docs/capturas/v2-inicio-a.png` e `-b.png`, e avisa o Orquestrador. Nada além disso até o OK.
