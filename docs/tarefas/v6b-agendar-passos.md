# v6b · Agendar em passos, como a Striva (02/12/2026)

Pedido do Filipe: "deixe a parte de agendar parecida com a Striva, assim o cliente não precisa rolar a tela
toda para baixo para conseguir continuar com o agendamento". Dono: **PENTE** (depois da parte dele da v6).

## Como a Striva faz (olhado no portal "Striva" agora)
1. Na vitrine, ao tocar **+** num serviço, surge uma **barra flutuante fixa** acima das abas:
   `[1]  Barba · R$ 35,00 · 40 min   [Agendar >]` (contador, nome/total, botão). Some quando nada está escolhido.
2. Ao tocar Agendar abre um fluxo **em passos**, um assunto por tela:
   cabeçalho com voltar, logo + nome do negócio, "Passo 2 de 4 · Escolha o profissional", **barra de progresso
   em 4 segmentos**, X para fechar. Passos: Serviços → Profissional (com "Qualquer profissional" e o
   **próximo horário livre** de cada um, ex. "Hoje, 18:00") → Data e horário → Confirmar.
3. **Rodapé fixo** em todo passo: resumo ("1 serviço · 40 min", "R$ 35,00") + botão do próximo passo
   ("Ver horários", "Continuar", "Confirmar agendamento"), desabilitado enquanto falta escolha.

## O nosso hoje
`app/agendar.tsx` é uma página longa (Unidade → Serviços → Profissional → Dia → Horário) e o cliente rola até
o fim. O rodapé fixo já existe, mas só confirma no final.

## O que fazer
- Reescrever `app/agendar.tsx` como **4 passos na mesma rota** (estado `step`, sem novas rotas):
  1 Serviços (unidade no topo, só se houver mais de uma) · 2 Profissional · 3 Dia e horário · 4 Revisar e confirmar.
  Cada passo cabe na tela; só a lista interna rola. Voltar do aparelho/cabeçalho volta um passo (no passo 1 sai).
- Progresso em 4 segmentos + "Passo N de 4 · <assunto>". Rodapé fixo com resumo e botão do passo.
- Passo 2: "Qualquer profissional" + cada profissional com foto e o **próximo horário livre** real (use
  `busy_slots`/a lógica que já existe no BookingContext; nada inventado — sem horário livre hoje, mostre o dia).
- Vitrine (`app/(tabs)/index.tsx`): barra flutuante igual à da Striva quando houver serviço escolhido,
  levando ao passo 2 com os serviços já marcados. Se `?plano`/Clube interferir, não quebre.
- **Design nosso, não copiar a Striva**: manter paleta violeta, Instrument Serif nos títulos, Manrope, curvas de
  `src/motion.ts`, transição entre passos suave (fade/slide curto, respeitando reduzir movimento).
- Não mexer no SQL nem nas regras de reserva (`book`).

## Pronto =
`npx tsc --noEmit` limpo; agendamento real completo no web no **teste-painel** (peça ao Orquestrador para
publicá-lo se precisar; não agende na Zeca) e cancele depois; capturas 390 px de cada passo + barra da vitrine
olhadas em `docs/capturas/v6/`; teste de voltar entre passos e de 2 serviços; relatório em
`docs/relatorios/pente.md`; avise `maestri ask "App De Barbearia" "Pente terminou agendar em passos"`.
