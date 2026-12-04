# v7 · Área logada no nível da Striva (04/12/2026)

Pedido do Filipe: "continue o app, vamos fazer login no Striva para você ver como funcionaria uma tela do app
de verdade". O Orquestrador percorreu a Striva logada (conta do Filipe, só leitura) e o nosso app com a conta
Teste Dono. Capturas: `docs/referencias/striva/*.png` (Striva) e `docs/referencias/nosso/*.png` (nosso).
Regras de sempre: `AGENTS-BRIEF.md`. **Copiar o jeito de usar, nunca a aparência** (nossa paleta violeta,
Instrument Serif nos títulos, Manrope, `src/motion.ts`). Dúvida → `maestri ask "App De Barbearia"`.
**Não use o portal Striva para nada além de olhar**: a conta é real do Filipe; não agende, não assine, não edite.

## O que a Striva faz melhor
1. **Agendamentos**: abas segmentadas **Próximos (n) | Passados (n)** com contagem; vazio = "Nenhum horário
   marcado." O nosso empilha Próximos + Histórico numa lista longa.
2. **Perfil**: cabeçalho "Olá, <nome>!", avatar com botão de câmera para trocar foto, **Editar perfil**,
   bloco "Contrato ativo" (o plano do cliente), seções em cartões agrupados, "Sair da conta" em vermelho no fim.
   O nosso não tem editar perfil nem foto do cliente e não mostra o plano ativo.
3. **Assinatura**: título "Minha assinatura" com o negócio em cima; estado claro "Você ainda não tem um plano
   ativo." e depois "Escolha um plano". O nosso Clube lista os planos direto, sem dizer o estado do cliente.

## PENTE — Agenda e Clube do cliente
- `app/(tabs)/agenda.tsx`: abas **Próximos (n) / Passados (n)** (segmentado nosso, não cópia), lista só da aba;
  manter "Agendar de novo", cancelar/remarcar como já existe; vazio com botão Agendar horário.
- `app/(tabs)/clube.tsx`: topo "Minha assinatura" + negócio; primeiro o **estado do cliente** (sem plano /
  aguardando Pix / ativo até dd/mm com x de N cortes / vencido), depois "Escolha um plano" com a lista.
  Sem login: convite para entrar antes da lista.

## NAVALHA — Perfil
- `app/(tabs)/perfil.tsx`: cabeçalho "Olá, <primeiro nome>", avatar (iniciais se sem foto) com botão para
  **trocar a foto** (expo-image-picker, upload em `midia/<user_id>/avatar-<ts>.<ext>` (a 1ª pasta TEM de ser o id do usuário)), **Editar perfil**
  (nome e e-mail opcional; celular só leitura). Bloco **Meu plano** com a assinatura do negócio aberto
  (reuse `src/lib/clube.ts`). Manter "Seu negócio → Meu painel", unidade preferida, ajuda; "Sair" no fim.
- Banco (já feito pelo Orquestrador, migração `perfil_foto_cliente`): `profiles` tem `name`, `phone`, `email`,
  `photo_url`; policy `profiles_own_update` deixa o cliente gravar o próprio perfil; Storage `midia` aceita
  insert/update do cliente em `<user_id>/...` (policies `midia_self_write/update`). Não crie SQL.

## Pronto =
`npx tsc --noEmit` limpo; testado no web com Teste Dono (33 90000-0090 / `painel-teste-90`) e/ou sua conta
de teste; **não** agendar nem mexer na Zeca Braun; capturas 390 px olhadas em `docs/capturas/v7/`; relatório
em `docs/relatorios/<nome>.md`; avise `maestri ask "App De Barbearia" "<nome> terminou v7"`.
