# v9 · Gestão da barbearia: caixa, comandas, vendas, como o gestor da Striva (04/12/2026)

Pedido do Filipe: "verifique como funciona o agendamento, a questão do caixa das barbearias, as vendas e tudo
mais que tem no app; quero que crie exatamente as mesmas funções para os gestores de barbearias".

O Orquestrador percorreu o gestor da Striva (`strivaapp.com/schedule`) logado na conta real do Filipe, **só
lendo**. Lá há dados reais de clientes: **não abram esse portal** (não há captura no projeto de propósito). Este
documento já traz o mapa. Regras de sempre: `AGENTS-BRIEF.md`. Design nosso (paleta, Instrument Serif, Manrope,
`src/motion.ts`), nunca a cara da Striva. Dúvida → `maestri ask "App De Barbearia"`.

## Mapa do gestor Striva (o que existe lá)
- **Agenda**: colunas por profissional, linhas de horário, dia anterior/próximo/hoje, mini calendário. Cores por
  estado: aberto, cliente confirmado, **cliente chegou**, **cliente ausente**, **finalizado**, bloqueado,
  assinatura ativa/vencida, primeiro agendamento, canal (app/iOS/balcão), pago / aguardando checkout.
  Tocar num horário abre **Detalhes do agendamento = comanda**: cliente (telefone com botão WhatsApp), colaborador,
  data/hora editável, botões Cliente confirmado / Cliente chegou / Cliente ausente, **Serviços / Produtos**
  (adicionar serviço, adicionar produto, colaborador por item), **Desconto e gorjeta**, **Métodos de pagamento**
  (vários; pago no balcão), calculadora de troco, total da comanda, total recebido, **Finalizar**, Excluir,
  Imprimir comanda; comanda finalizada mostra tudo e **Reabrir**. Histórico de movimentação.
  Topo: **Ver Caixa**, **Vender Produto** (venda sem agendamento), Aniversariantes do dia.
- **Caixa** (por dia): abertura (hora e valor), **Suprimento**, **Sangria**, **Fechar caixa**; cartões Saldo
  atual, Entradas (tickets), Descontos, Saídas, por tipo (Serviços, Produto, Pacotes, Assinatura), valor bruto e
  líquido após taxas, "saldo em dinheiro do caixa"; abas Movimentações / Caixas do dia / Resumo do dia; tabela
  Hora · Descrição · Cliente · Tipo · Método · Operador · Valor; busca por cliente/comanda.
- **Financeiro**: Detalhes de vendas (total líquido/bruto, descontos, vendas por tipo, nº de comandas, gráfico,
  tabela por item com média e % do total, filtros colaborador/tipo, exportar CSV); **Comissões completas**
  (por colaborador: comissão de serviços/produtos, gorjetas, vales, pendentes, pagas; Lançar vales, Baixar
  comissão); Minha comissão (visão do barbeiro); Ranking de colaboradores; **Contas a pagar** (Nova conta);
  Compras; Extrato financeiro.
- **Painel / Dashboard**: receita bruta, ticket médio, comissões, despesas operacionais, **lucro líquido**,
  vendas por método de pagamento, saídas, ranking de profissionais, serviços mais utilizados, lucro diário.
  **Mapa de calor** (ocupação por dia/hora). **Histórico** de atendimentos com filtros.
- **Cadastros**: Serviços, **Clientes** (nome, e-mail, celular, nascimento, cartão fidelidade, editar),
  Colaboradores, Fornecedores, **Métodos de pagamento com taxa %**, Cargos.
- **Produtos**: produtos (marca, categoria), **Estoque**, Entradas, Saídas, Vendas.
- **Marketing**: **Clientes inativos** (há N dias sem vir → enviar mensagem), **Aniversariantes**, datas
  comemorativas, inadimplentes. **Configurações**: regras da agenda, horário, cartão fidelidade, imagens.

## Banco (já feito pelo Orquestrador, migração `gestao_caixa_vendas`; não criem SQL)
- `payment_methods` (name, fee_pct, position, active) — dono escreve; leitura pública dos ativos.
- `staff.commission_service_pct`, `staff.commission_product_pct`; `profiles.birthdate`; `appointments.arrived_at`.
- `products` (name, category, price, cost, stock, min_stock, active) e `stock_moves` (kind entrada|saida|venda|ajuste,
  qty **positivo entra / negativo sai**, unit_cost, note). Um gatilho atualiza `products.stock` a cada movimento:
  **nunca** escrevam `stock` direto, lancem um movimento.
- `cash_sessions` (unit_id, opened_at, opening_amount, closed_at, counted_amount, note; **um aberto por unidade**)
  e `cash_moves` (kind suprimento|sangria, amount, description). Fechar = `update closed_at, closed_by, counted_amount`.
- `orders` (comanda: appointment_id único ou nulo para venda avulsa, customer_name/phone, staff_id, status
  open|paid|cancelled, discount, tip, subtotal, total, fees, cash_session_id, number sequencial, closed_at),
  `order_items` (kind servico|produto, service_id/product_id, name, qty, unit_price, staff_id) e
  `order_payments` (method_id, method_name, amount, fee_pct copiado do método).
  Comanda paga **não muda** (gatilho); itens e pagamentos só se apagam com a comanda aberta.
- RPC `close_order(p_order) → orders`: soma no servidor (subtotal − desconto + gorjeta), exige pagamentos ≥ total
  (`PAYMENT_MISSING`, `ORDER_EMPTY`, `ORDER_NOT_OPEN`), congela a comissão do colaborador em cada item, baixa o
  estoque dos produtos, liga ao caixa aberto da unidade e marca o agendamento como `done`. Testado.
  `reopen_order(p_order)` (só dono) devolve o estoque e reabre. `mark_arrived(p_id, p_arrived)` = cliente chegou.
  Ausente/finalizado: `set_appointment_status(p_id, 'no_show'|'done'|'confirmed')` (já existia).
- `expenses` (contas a pagar: description, category, supplier, amount, due_date, paid_at, method_name) e
  `commission_payouts` (staff_id, kind vale|pagamento, amount, note) — só dono.
- RPC `business_customers(p_business)` → customer_id, name, phone, visits, no_shows, last_visit, next_visit,
  spent, birthdate (clientes de quem agendou no negócio).
- RLS: equipe e dono operam comanda, caixa e estoque; dinheiro do negócio (métodos, produtos, despesas,
  pagamentos de comissão) só o dono. Realtime em `orders` e `cash_moves`.
- Contas: lucro = receita líquida (total − taxas) − comissões − despesas pagas. Comissão do item =
  `qty*unit_price*commission_pct/100` (desconto da comanda não reduz comissão; gorjeta vai 100% ao colaborador da comanda).

## NAVALHA — operação do dia (painel)
1. Navegação do painel em seções (o painel vai crescer): **Agenda · Caixa · Vendas · Gestão · Configurações**
   (Gestão é a seção do Pente). No web largo use menu lateral; no celular, abas/lista. Mantenha o que existe.
2. **Agenda do gestor**: dia em **colunas por profissional** (rolagem horizontal no celular), cores/legenda dos
   estados, dia anterior/próximo/hoje. Tocar abre a **comanda** do agendamento (cria a `orders` na primeira vez):
   cliente com WhatsApp/ligar, Cliente chegou / Ausente, itens (serviços do agendamento já entram; adicionar
   serviço/produto; colaborador por item), desconto, gorjeta, pagamentos em vários métodos com taxa, **troco**
   para dinheiro, Finalizar (`close_order`), comanda paga mostra recibo e **Reabrir** (dono).
3. **Vender produto** (comanda avulsa sem agendamento) acessível pelo topo da Agenda e pelo Caixa.
4. **Caixa**: abrir com valor inicial, suprimento, sangria, movimentações do dia (comandas pagas + suprimentos/
   sangrias, com hora, descrição, cliente, tipo, método, operador, valor), resumo por método e por tipo,
   bruto/líquido/taxas, dinheiro esperado na gaveta, **fechar caixa** com valor contado e diferença.
   Sem caixa aberto, Finalizar avisa "abra o caixa" (o RPC aceita, mas o caixa fica sem a venda).

## PENTE — gestão (cadastros, relatórios, marketing) em `src/components/gestao/`
1. **Cadastros**: Métodos de pagamento com taxa % (se o negócio não tiver nenhum, ofereça criar Pix, Dinheiro,
   Débito, Crédito com taxa 0 para o dono ajustar); **comissão %** serviço/produto por colaborador (em Staff);
   **Produtos** (categoria, preço, custo, estoque mínimo) com **Estoque**: entradas e saídas com motivo, alerta
   de estoque baixo; histórico de movimentos.
2. **Clientes** (`business_customers`): busca, visitas, faltas, última e próxima visita, gasto total,
   aniversário; abrir mostra o histórico e WhatsApp/ligar.
3. **Relatórios** com filtro de período: Dashboard (receita bruta, ticket médio, comissões, despesas, lucro
   líquido, vendas por método, por tipo, ranking de profissionais, serviços mais vendidos), **Detalhes de vendas**
   (tabela por item, exportar CSV no web / compartilhar no Android), **Comissões** por colaborador (a pagar,
   vales, pagas; Lançar vale, Registrar pagamento), **Contas a pagar** (nova, marcar paga, vencidas em destaque),
   **Mapa de calor** de ocupação (dia da semana × hora, dos agendamentos).
4. **Marketing**: Clientes inativos (há 15/30/60/90 dias, escolha) e Aniversariantes do dia/mês com botão
   WhatsApp que abre mensagem pronta editável (sem envio automático; nada de API paga).
5. **Perfil do cliente**: campo opcional "Data de nascimento" no Editar perfil (combine com o Navalha, que fez a tela).

## Pronto =
`npx tsc --noEmit` limpo; tudo testado no web com Teste Dono (33 90000-0090 / `painel-teste-90`) **no Teste
Painel** (publicado para o teste; **nada na Zeca Braun**); fluxo completo: abrir caixa → comanda de agendamento
com serviço + produto + desconto + gorjeta + 2 métodos → finalizar → aparece no caixa, estoque baixa, comissão
calculada, dashboard bate a conta → fechar caixa. Capturas 390 px e 1440 px **olhadas** em `docs/capturas/v9/`;
relatório em `docs/relatorios/<nome>.md` listando tudo o que criou no banco (para a limpeza); avise
`maestri ask "App De Barbearia" "<nome> terminou v9"`. Contas de teste: Teste Cliente Navalha (33 90000-0091 /
`navalha-teste-91`), Segundo Teste (33 99562-0658 / `pente-teste-58`).
