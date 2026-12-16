# v10 · Serviços por barbeiro, soma do dia por colaborador, troca de serviço (16/12/2026)

Pedido do Filipe:
- "nas configurações, nos colaboradores, colocar cada serviço que cada um faz, ex. selagem ou pigmentação
  somente com o Pedro; quem configura a barbearia muda isso no perfil de cada cortador";
- "uma soma de cada colaborador: quantas comandas pegou no dia, quanto fez no dia";
- "o cliente poder alterar o serviço: agendou corte e barba, chegou e quis sobrancelha; ele solicita a
  alteração e quem pegar a comanda autoriza ou não".

Regras de sempre: `AGENTS-BRIEF.md`. Design nosso (paleta, Instrument Serif, Manrope, `src/motion.ts`).
Não criar SQL: o Orquestrador aplica o contrato abaixo. **O Supabase do projeto está fora do ar agora (erro
526 / senha recusada no banco)**: escrevam o código contra o contrato, `npx tsc --noEmit` limpo, e testem
assim que o Orquestrador avisar "banco v10 aplicado". Dúvida → `maestri ask "App De Barbearia"`.

## Contrato do banco (migração `v10_servicos_troca`, aplicada pelo Orquestrador)
- **`staff_service_off`** (`staff_id`, `service_id`, `business_id`; PK `staff_id, service_id`): linha = **esse
  barbeiro NÃO faz esse serviço**. Sem linha = faz (serviço novo vale para todos). Leitura pública; só o dono
  escreve (`insert` / `delete` direto). Na tela isso é uma lista "Serviços que faz" com marcação: desmarcar =
  inserir a linha; marcar = apagar a linha.
- **`book(...)`** (mesma assinatura): com barbeiro escolhido que não faz algum serviço → erro
  `STAFF_CANNOT_SERVICE`; com "qualquer profissional" só escolhe quem faz todos; ninguém faz → `NO_STAFF_FOR_SERVICE`.
- **`change_requests`** (id, business_id, appointment_id, customer_id, service_ids uuid[], service_names text,
  duration_min, price numeric nulo = "Consultar", note ≤ 200, status `pending|approved|rejected|cancelled`,
  decided_by, decided_at, created_at). Um `pending` por agendamento. Leitura: o cliente as suas, membros as do
  negócio. Grava **só** por RPC. Realtime ligado.
  - `request_change(p_appointment uuid, p_service_ids uuid[], p_note text default null) → uuid` (cliente).
    Erros: `LOGIN_REQUIRED`, `NOT_YOUR_APPOINTMENT`, `NOT_CHANGEABLE` (não confirmado ou já terminou),
    `INVALID_SERVICE`, `SAME_SERVICES`, `ALREADY_PENDING`, `STAFF_CANNOT_SERVICE`.
  - `cancel_change_request(p_id uuid)` (cliente, só `pending`).
  - `decide_change(p_id uuid, p_approve boolean) → jsonb` (dono/equipe). Aprovar troca os serviços, a duração,
    o preço e o fim do agendamento; se já existe comanda **aberta**, troca os itens de serviço do agendamento
    pelos novos (os de preço "Consultar" **não** entram: voltam em `needsPrice: [{serviceId, name}]` para a
    tela pedir o valor). Erros: `NOT_PENDING`, `SLOT_TAKEN` (o horário seguinte do barbeiro está ocupado),
    `STAFF_CANNOT_SERVICE`, `ORDER_CLOSED` (comanda já paga). Retorno: `{appointment, needsPrice}`.

## NAVALHA — painel (dono e equipe)
1. **Colaboradores → perfil do barbeiro** (`src/components/painel/Staff.tsx`): bloco **"Serviços que faz"**
   com todos os serviços ativos marcáveis (por padrão todos marcados), atalhos "Todos" / "Nenhum", salvar.
   Na lista de colaboradores, um resumo ("Faz todos" ou "Faz 4 de 7").
2. **Soma por colaborador** no Caixa (e um resumo compacto no topo da Agenda do gestor): para o dia escolhido,
   por barbeiro: **comandas** (pagas, em que ele é o colaborador da comanda ou de algum item), **produzido**
   (Σ qty × unit_price dos itens dele, item sem colaborador conta para o da comanda), **gorjetas** (da comanda
   dele), **comissão do dia** (com o `commission_pct` congelado), e atendimentos do dia (agendamentos
   confirmados/finalizados). Tocar no barbeiro lista as comandas dele. A equipe vê só a própria linha; o dono
   vê todas. Sem dado → zero, nunca inventado.
3. **Pedidos de troca** na Agenda do gestor e na comanda: selo "Pedido de troca" no horário (ao vivo, realtime),
   e na comanda o cartão "Cliente pediu: Corte + Barba → Corte + Barba + Sobrancelha (+15 min, +R$ 20)" com
   **Autorizar** / **Recusar** → `decide_change`. Erros com mensagem humana. Se voltar `needsPrice`, peça o valor
   desses serviços e adicione o item.

## PENTE — cliente
1. **Agendar**: no passo do profissional, mostre só quem faz **todos** os serviços escolhidos (ler
   `staff_service_off`); "Qualquer profissional" continua. Se o cliente escolheu o barbeiro antes, os serviços
   que ele não faz aparecem desabilitados com "Não faz com <nome>". Trate `STAFF_CANNOT_SERVICE` e
   `NO_STAFF_FOR_SERVICE`.
2. **Página do negócio → aba Equipe**: em cada barbeiro, os serviços que ele faz (ou "Faz todos os serviços").
3. **Agendamentos → Próximos** (confirmado e ainda não terminado): botão **"Pedir troca de serviço"** →
   escolher os serviços (só os que o barbeiro do horário faz), ver diferença de tempo e preço, observação
   opcional → `request_change`. O cartão mostra o estado ao vivo: aguardando o barbeiro / autorizado / recusado,
   e "Cancelar pedido" enquanto pendente.

## Pronto =
`npx tsc --noEmit` limpo; testado no web (Teste Dono 33 90000-0090 / `painel-teste-90`; Teste Cliente Navalha
33 90000-0091 / `navalha-teste-91`; Segundo Teste 33 99562-0658 / `pente-teste-58`) **no Teste Painel** (o
Orquestrador publica para o teste; nada na Zeca Braun). Capturas 390 px e 1440 px **olhadas** em
`docs/capturas/v10/`; relatório em `docs/relatorios/<nome>.md` (seção v10) com tudo o que criou no banco;
avise `maestri ask "App De Barbearia" "<nome> terminou v10"`.
