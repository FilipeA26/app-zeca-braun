# Granito — entrega de regras e persistência

## 2026-10-28 — implementação

Arquivos criados, dentro da propriedade atribuída:

- `src/lib/slots.ts`: funções puras, fuso fixo UTC-03, janela inclusiva hoje +20, slots a cada 30 minutos, duração até fechamento, antecedência mínima, períodos, conflito por profissional e cadeira virtual. `isOpenNow` inclui `nextOpenAt` com ISO -03:00, buscando até sete dias adiante. Se a unidade não abre em nenhum desses dias, o campo fica ausente.
- `src/lib/repo.ts`: contrato Repo e seleção por duas variáveis Expo.
- `src/lib/repo-mock.ts`: AsyncStorage em `zb:appointments`, fila de mutações para impedir dupla confirmação dentro do processo, validação de horários e cliente, consulta, cancelamento e telefone normalizado. Disponibilidade omite nome e telefone.
- `src/lib/repo-supabase.ts`: cliente com AsyncStorage e URL polyfill, RPCs, tradução de conflito em `SLOT_TAKEN`, cache do telefone após create/listByPhone para cancelamento.
- `src/lib/__tests__/slots.test.mjs` e `repo-mock.test.mjs`: testes Node sem instalação. O teste local substitui apenas AsyncStorage por armazenamento em memória e executa o código do repositório real.
- `supabase/schema.sql`: tabelas, seed fiel aos dados atuais, RLS, privacidade da consulta de disponibilidade, RPCs, trava por unidade e exclusão GiST. Primeiro disponível atribui um profissional livre, ou cadeira virtual sem nomes cadastrados. Reserva legada da cadeira virtual continua bloqueando o intervalo ao adicionar profissionais.
- `docs/supabase.md`: configuração, contrato, sincronização de dados e verificação remota.

### Provas executadas

`node --test src/lib/__tests__/slots.test.mjs src/lib/__tests__/repo-mock.test.mjs`

```text
tests 19
pass 19
fail 0
cancelled 0
skipped 0
```

Inclui domingo vazio, sábado até 16h, serviço de 60 minutos até 18h, agora+30, conflito, uma cadeira sem barbeiros, dois profissionais, cancelamento, períodos, fuso, janela e concorrência local. Inclui explicitamente sábado 2026-10-31 às 17h retornando `2026-11-02T08:00:00-03:00`, além de domingo e antes da abertura. Node 24 emitiu somente aviso experimental de `stripTypeScriptTypes` no runner puro.

`npx.cmd --no-install tsc --noEmit`: exit code 0, sem saída. Executado novamente após adicionar nextOpenAt. Não executei npm install, git, servidor ou build Android. Não alterei contratos, dados ou arquivos do Ônix.

### Limites e integração

- Não havia PostgreSQL/psql ou Docker disponível no PATH. SQL não foi executado em banco; testes de RPC, RLS e concorrência remota permanecem pendentes e estão descritos em docs/supabase.md. Não confundir testes locais com prova remota.
- Identificação por celular segue o contrato v1, mas não autentica o cliente: quem conhece o número pode consultar e cancelar pelas RPCs. Documentei a necessidade de OTP/Auth antes de publicação pública.
- Mock é local a cada aparelho; a fila evita disputa no mesmo processo, sem prometer coordenação entre aparelhos.
- Para cancelamento remoto, carregar listByPhone após reiniciar o app, antes de chamar cancel.
- Tentei o aviso solicitado `maestri ask "Onix #2" ...`: falhou com `No connection to 'Onix #2'. Connect terminals first in the canvas.` Não repeti, conforme instrução global. O único agente conectado listado era Barbearia. O Orquestrador deve repassar ao Ônix que nextOpenAt já está pronto.

## 2026-10-29 ~01:00 — Palco (Granito #2, Claude Code, assumiu do Codex)

### O que mudou
- **Sem roxo nas fotos** (atualização 00:40): `StageMesh.tsx` sem `ColorMatrix`/duotone; `StagePhoto` sem a camada `ink` e sem a malha Skia na miniatura. A foto aparece em cor real; legibilidade por um véu neutro `bg` 70% → 0% de baixo para cima (react-native-svg, já instalado). O desdobramento e o fundo escurecido/desfocado continuam.
- **Raio real da miniatura**: `StageRect.radius` (types.ts) vem de `StyleSheet.flatten([thumbnail, style]).borderRadius`; `geometry.ts` usa esse raio em vez de 20 fixo. Corrige os cantos de baixo arredondados no herói reto da variante A (aviso do Ônix).
- `StageMesh` só monta a malha com a imagem decodificada (as coordenadas de textura nunca são calculadas com o tamanho falso 1×1).
- `MeshLoader.web.tsx` pré-carrega CanvasKit e o pedaço da malha ao importar: sem a malha na miniatura, o wasm só carregava no primeiro toque.
- **Seed `services`** (atualização 00:35): coluna `category` com check das 5 categorias; 17 linhas geradas por script a partir de `src/data/services.ts` (nada digitado à mão). `docs/supabase.md` passo 6 atualizado.

### Provas
- `npx tsc --noEmit`: exit 0. `node --test` slots + repo-mock: 19/19 pass.
- `node docs/capturas/granito-palco.mjs` (390×844, variante B): `errors: []`, sem rolagem horizontal, fundo ativo nas 4 abas, restaurado após recarregar, Recolher limpa `zb:stage`, reduzir movimento troca por fade.
- `palco-miniatura.png` (cor real + véu), `palco-meio.png` = quadro 005 (≈653 ms; escolhido olhando: foto fora do retângulo, plano entortado), `palco-aberto.png` (foto real escurecida/desfocada atrás do conteúdo). Olhei os três.

### Lições / ressalvas
- **O Metro da 8081 serviu bundle velho** (o watcher não viu edições no OneDrive) até o Ônix reiniciar com `--clear`. Antes disso, três rodadas minhas de "correção" do flash foram medidas em código velho. Conferir o bundle servido (`curl` + `grep` de uma string nova) antes de acreditar numa captura.
- O quadro lilás chapado (≈370 ms) era o canvas duotone da miniatura; sumiu com a remoção do duotone (`canvases: 0` antes do toque).
- Entre o toque e o primeiro quadro há ~350–450 ms (já existia no bundle antigo). Não investiguei: na web parte é o carregamento do Skia; no Android não medi.
- Em 1 de 2 rodadas o Recolher não terminou em 1 s (máquina carregada, quadros espaçados); na outra terminou. Fica para observar.
- Variante A com cantos retos: código corrigido, mas **não capturei** (o script usa a variante B).
- Não testei no aparelho Android nem no build nativo.

### Correção ~01:15 — erro `MakeImageFromEncoded` (achado pelo Ônix)
- Causa: a pré-carga que acrescentei em `MeshLoader.web.tsx` importava o `StageMesh` (e o Skia) antes do CanvasKit existir; o Skia ficava ligado a `undefined` e `useImage` quebrava ao abrir o Palco. Minhas duas rodadas anteriores não pegaram (corrida de carregamento) e eu reportei "sem erros" cedo demais.
- Correção: `load = () => LoadSkiaWeb(opts).then(() => import('./StageMesh'))`; a pré-carga usa o mesmo encadeamento.
- Prova: bundle servido conferido com `skia.then` (o watcher perdeu a edição de novo, mesmo com `touch`; o Ônix reiniciou com `--clear`). 5 rodadas do `granito-palco.mjs`: 4 chegaram ao toque e todas com `errors: []` (o coletor registra `Runtime.exceptionThrown`); a 3ª parou antes do toque com a página ainda vazia aos 3,5 s, sem erro registrado, provável recompilação. `palco-meio.png` = quadro 004 da última rodada, olhado. tsc exit 0.
