
## 2026-10-29 — Onix — Passos 1, 2 e amostra 2b

### Entrega e limite
- Scaffold Expo SDK 58, React Native 0.88.0, TypeScript estrito e expo-router na raiz app/.
- Pacotes solicitados instalados por expo install; package-lock.json gerado.
- app.json: Zeca Braun, zeca-braun, zecabraun, com.zecabraun.app, tema escuro, fundo/splash espresso.
- src/theme.ts com cores exatas, fontes Instrument Serif e Manrope, raios e espacamento. src/motion.ts com mola unica e duracoes.
- Inicio e barra com quatro abas. As tres outras rotas mostram somente aviso de amostra; Passo 3 NAO executado.
- Inicio usa UNITS e hours existentes, status no fuso America/Sao_Paulo, Rotas e telefone reais, troca de unidade quando houver mais de uma. Nenhum agendamento foi inventado. Integracao do proximo agendamento sera feita junto ao fluxo apos aprovacao.
- Arquivos de Granito e dados do Orquestrador nao foram editados.

### Provas executadas
- npx.cmd tsc --noEmit: exit 0, sem erros.
- npx.cmd expo install --check: exit 0, Dependencies are up to date.
- Um servidor Expo web ativo em http://localhost:8081. Foi reiniciado na mesma porta apos a primeira tentativa travar durante a atualizacao de dependencias; nunca dois servidores simultaneos.
- docs/capturas/amostra-inicio.png: captura CDP Chrome 390 x 844, aberta e revisada visualmente.
- docs/capturas/amostra-inicio.json: viewport 390 x 844, scrollWidth 390, fontes loaded, errors [].
- Script reproduzivel: docs/capturas/capturar-amostra.mjs.
- Inspetor design-taste: carregou Instrument Serif e tres pesos de Manrope; contou os pesos como quatro familias. Excecao font-count justificada por serem duas familias reais. Alertas de paleta e titulo 44px sao exigencias expressas do brief. many-h1 decorre de accessibilityRole header do React Native Web nos titulos; sem impacto visual nesta amostra. Evidencia em docs/capturas/inspecao/.

### Decisoes visuais e revisao
Direcao auxiliar True-black flat, seed 1898553274, adaptada integralmente aos tokens obrigatorios Nogueira e Ambar do brief. A fachada se traduz no unico cartao navy com filete laranja, e a acao primaria usa ambar. O usuario ve onde ir e como agendar na primeira tela. Margens iguais de 24, endereco inteiro, aba rotulada e toques de pelo menos 48. Sem fotos ou fatos inventados. Captura mostra estado fechado, calculado no momento da coleta.

### Pendencias e limites conhecidos
- Aguarda avaliacao do Orquestrador; nao avancar ao Passo 3.
- A pasta temporaria _onix-scaffold ainda existe: a exclusao recursiva foi rejeitada automaticamente pela politica de execucao. Ela esta excluida do tsconfig e nenhum exemplo foi copiado para app/ nem src/. A limpeza fica registrada, sem contornar a rejeicao.
- npm informou 8 vulnerabilidades transitivas, 5 baixas e 3 altas; nao apliquei audit fix --force nem mudancas de versao fora da compatibilidade Expo.
- Somente amostra web validada; nao se afirma teste Android/APK ou fluxo de agendamento completo.

## 2026-10-29 · Ônix (Claude Code, assumiu o nó) · revisão da variante A, 00:35 e 00:40

### Feito
- **Erro Skia na variante A** (`Failed to set an indexed property [0]`): não reproduz no código atual. Testei 6 cenários (A direto, B→A no app, toque na foto da A, recarga com Palco salvo, 390 e 1440 px), com captura de exceções, `console.error` e texto de tela de erro: tudo vazio. O Granito tirou a malha Skia da miniatura (`StagePhoto` agora é só `Image` + véu SVG), o que elimina o Skia do primeiro render.
- **Defeito encontrado e repassado ao Granito**: `stage/geometry.ts` arredonda a malha com raio 20 fixo; o herói da A tem cantos retos.
- **00:40 (sem roxo nas fotos)**: miniatura feita pelo Granito em `stage/index.tsx`. Na Início removi o scrim chapado da A e pus um véu neutro `bg` 0,8→0 no topo (200 px) para a saudação ler sobre o teto claro. Roxo só na interface.
- **00:35**: `priceLabel` → "R$ 40" (centavos só quando houver). Serviço vira lista agrupada por `SERVICE_CATEGORIES` (rótulo Manrope 13 muted), preço à direita, "30 min" discreto (`ServiceChoice` em `ui.tsx`). Tira com 14 dias + "Outra data" → `src/components/CalendarSheet.tsx` (folha inferior, mês manual, domingos/fora da janela desligados via `getBookableDays`, cai para fade com reduzir movimento). Data escolhida fora da tira entra nela, selecionada.
- Saudação: 0h–5h agora diz "Boa noite." (dizia "Bom dia." à 0h30).
- Pisei por engano no `StagePhoto` enquanto o Granito editava (sumiu a linha `onLayout`); devolvi igual e avisei.

### Provas
- `npx tsc --noEmit`: exit 0.
- **O watcher do Metro não pega edições nesta pasta do OneDrive** (o Granito notou primeiro). Reiniciei um único `expo start --web --port 8081 --clear` antes de cada captura e conferi por `grep` no bundle servido que as mudanças estavam lá.
- Capturas 390×844 olhadas: `v2-inicio-a.png`, `v2-inicio-b.png` (cor real, scrollWidth 390, errors []); `v2-agendar-servicos.png`, `v2-agendar-calendario.png`, `v2-agendar-outra-data.png` + `v2-agendar.json` (scrollWidth 390, errors [], 30/nov escolhido no calendário aparece selecionado na tira). Script: `docs/capturas/capturar-agendar-v2.mjs`.

### Pendências
- **Erro novo no Palco** (área do Granito, já avisado): ao tocar na foto, `TypeError: Cannot read properties of undefined (reading 'MakeImageFromEncoded')`. O `useImage` do Skia está rodando antes do CanvasKit carregar no web. Aparece em `v2-palco-aberto.json`.
- Não medi a 1440 px nem no Android. Os rótulos dos dias na tira ficam alinhados à esquerda dentro do chip (já era assim antes).
- Telas Agendar/Meus/Unidades/Confirmado na paleta v2 com superfícies translúcidas: esperando o OK do Orquestrador.

## 2026-10-29 · Ônix · telas v2 após o OK (Meus horários, Unidades, Confirmado)

### Feito
- **Textos**: Início B "Barbershop em Teófilo Otoni"; Agendar "Escolha serviço, data e horário.". A e B mantidas.
- **Tira de datas**: data vinda do calendário entra em ordem cronológica.
- **Superfície translúcida com Palco**: `useSurface()` em `ui.tsx` (`surfaceGlass` 78% quando ativo) no resumo fixo, chips de dia/horário e na folha do calendário. Sem blur nas superfícies: `expo-blur` não está instalado; o fundo do Palco já vem desfocado.
- **Defeito corrigido**: com o Palco ativo, as abas fora de foco (montadas pelo navegador) apareciam todas sobrepostas, porque o fundo ficou transparente. `useStageScene()` em `ui.tsx` (usa `useIsFocused` do expo-router) esconde a tela fora de foco só quando o Palco está ativo. Usado em `Page` e na Início.
- **Unidades**: foto de cada unidade (StagePhoto 4:5 com o nome em serif), status aberto/fechado, endereço selecionável, horário agrupado ("Segunda a sexta · hoje 08:00–19:00") com divisórias, botão principal "Como chegar" + links Ligar/WhatsApp/Mapa. Saiu o cartão com frase genérica.
- **Meus horários**: data em serif + hora à direita, serviço · preço · unidade, status com ponto (violeta, cinza ou vermelho, e riscado se cancelado), e o diálogo de cancelar agora fica sobre um véu, não sobre um fundo opaco.
- **Confirmado**: selo violeta com halo, data grande, lista rótulo/valor (Serviço, Valor, Profissional, Unidade).

### Provas
- `npx tsc --noEmit`: exit 0. Metro reiniciado com `--clear`; bundle conferido (`useStageScene`, `skia.then`).
- `docs/capturas/capturar-telas-v2.mjs` agenda pela interface → `v2-confirmado`, `v2-meus`, `v2-unidades`, `v2-palco-unidades`, `v2-palco-agendar`, `v2-palco-meus` (+ `v2-telas.json`): scrollWidth 390 em todas, errors [] (exceções e console.error). Todas olhadas.
- Também rodei de novo `capturar-v2.mjs` e `capturar-agendar-v2.mjs`: errors [].

### Limites
- Uma rodada antes da correção final produziu `v2-palco-agendar` mostrando a Início com a URL /agendar; na repetição e num teste isolado de 4 trocas de aba, ficou certo. Pode ter sido instabilidade de tempo na captura; fica anotado.
- Só web 390 px. Sem 1440 px, sem Android.
