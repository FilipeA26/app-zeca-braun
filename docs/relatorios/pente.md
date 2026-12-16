# Pente · Hora Marcada v4 · 02/12/2026

## Entrega

- `app/explorar.tsx` lista negócios publicados pelo Supabase com logo ou inicial, nome, segmento e cidade disponível. Busca por nome ignora caixa e acentos. O filtro é por segmento, a seleção atual é identificada e o toque abre o negócio no Início.
- `app/contato.tsx` reúne os canais do negócio aberto. O WhatsApp leva uma mensagem pronta. Instagram aparece quando cadastrado. Cada unidade exibe endereço, telefone quando disponível, rota, horário semanal e situação atualizada durante a exibição. A rota usa coordenadas quando disponíveis e endereço nos demais casos.
- `app/novo-negocio.tsx` preserva o destino no redirecionamento para login, valida o formulário e registra a primeira unidade. Após o cadastro, atualiza as permissões, seleciona o negócio e abre o painel com `boasVindas=1`. O cadastro exige WhatsApp com DDD e nome da unidade. O bairro é opcional.

## Provas

- `npx.cmd --no-install tsc --noEmit` terminou com código 0 e saída vazia após os módulos do painel ficarem disponíveis.
- `maestri portal resize "Zeca Mobile" 390 844` retornou `390x844`. Após navegação, `snapshot` e `info` registraram viewport efetivo de `390x836`. O Expo servido na porta 8081 foi reutilizado. O Orquestrador reiniciou a instância existente para atualizar as rotas. Durante a implementação do painel, houve HTTP 500 por módulo ausente. O problema deixou de ocorrer com o módulo disponível e o bundle recompilado.
- No portal, a busca por `zEcA` combinada com Barbearia mostrou a Zeca Braun. Salão de beleza exibiu o estado vazio para a mesma busca. Após a criação de Teste Pente, Explorar marcou o negócio novo como atual. Tocar na Zeca Braun voltou ao Início (`/`) e gravou `zeca-braun` como slug aberto.
- Contato exibiu Centro e Cidade Alta, status “Aberto agora”, horários semanais e telefones. “Como chegar” abriu o Maps pelo endereço no Centro e pelas coordenadas `-17.8610144,-41.5130459` na Cidade Alta. WhatsApp abriu com o número cadastrado e a mensagem preenchida. A mensagem ficou sem envio.
- Acesso sem sessão a `/novo-negocio` levou a `/entrar?depois=novo-negocio`. Criei a conta pelo app e o formulário abriu em seguida. Ao enviar sem endereço e cidade, a tela exibiu “Preencha o endereço e a cidade.” Com os campos preenchidos, o app abriu `/painel?negocio=ae7f4735-f36b-4f47-a94c-641fbb5e9025&boasVindas=1`. O botão “Cadastre seus serviços” abriu a aba Serviços.
- `maestri portal logs-start` e `maestri portal logs` registraram buffer vazio nos trechos validados do app. As medições de Explorar, Contato e painel registraram `innerWidth=390` e `scrollWidth=390`.
- Capturas do Zeca Mobile abertas e inspecionadas visualmente em `docs/capturas/v4/`: `pente-explorar.png`, `pente-contato.png`, `pente-contato-horarios.png`, `pente-novo-negocio-login.png`, `pente-novo-negocio.png`, `pente-novo-negocio-unidade.png` e `pente-novo-negocio-painel.png`.

## Dados para limpeza

- Conta de teste **Teste Pente**, celular **(33) 90000-0076** (`5533900000076`). Sessão encerrada no portal depois da validação.
- Negócio publicado **Teste Pente**, slug `teste-pente`, ID `ae7f4735-f36b-4f47-a94c-641fbb5e9025`, com a unidade **Unidade de teste**. O RPC criou também o vínculo de dono e o profissional inicial. Nenhum serviço ou agendamento foi criado.

## Limites da validação

- Validação em Expo Web via Zeca Mobile. O discador nativo ficou sem teste. A Zeca Braun veio sem Instagram cadastrado no cenário observado, então a abertura desse canal ficou sem teste.

## 02/12/2026 · Clube v5 com Pix

### Entrega

- `src/lib/clube.ts` oferece chamadas tipadas para catálogo, assinatura, ações do painel e dados Pix. `getPix(businessId)` lê `businesses.pix_key` e `businesses.pix_name`, e `savePix(businessId, pix)` atualiza os mesmos campos. Contrato confirmado com Navalha antes da integração.
- `app/(tabs)/clube.tsx` mostra planos ativos do negócio selecionado, login com retorno ao Clube, solicitação de assinatura, pagamento no app do banco, chave copiável, recebedor, aviso por WhatsApp, cancelamento da solicitação e situação da assinatura. Realtime e consulta periódica atualizam confirmação e cortes usados. O status também considera o fim do período.
- `app/(tabs)/index.tsx` acrescenta Planos ao lado de Serviços e abre o plano escolhido no mesmo fluxo do Clube. `src/components/ClubPlans.tsx` compartilha a consulta e a apresentação do catálogo. Sem chave cadastrada, o plano permanece visível com a ação desabilitada “Pagamento ainda não configurado”. A chave tem origem exclusiva no cadastro do negócio.

### Verificação

- `npx.cmd --no-install tsc --noEmit` terminou com código 0. Reutilizei o Expo Web da porta 8081.
- Zeca Mobile mediu `390x836` após navegar. A largura do documento e do viewport foi 390 px. O console do app registrou buffer vazio nas janelas verificadas.
- Na Zeca Braun, Clube e vitrine exibiram “Planos em breve”. Ao selecionar Teste Painel em Explorar, a vitrine exibiu Plano QA Navalha por R$ 25,50, com 2 cortes por mês. “Ver plano” navegou ao Clube com os identificadores do negócio e do plano.
- Sem sessão, “Assinar plano” abriu Entrar. Após criar a conta de teste, o app retornou ao plano escolhido. A assinatura exibiu “Aguardando confirmação”, o valor e os dados Pix fictícios salvos pelo Navalha. Ao clicar em Copiar, a tela exibiu “Chave copiada”.
- Com a tela do cliente aberta, Navalha confirmou o pagamento simulado e usou um corte pelo painel. Sem recarga manual, o Clube mostrou “Ativo até 01/01” e “1 de 2 cortes usados”, para o período que termina em 01/01/2027.
- Para o estado sem Pix, simulei no navegador somente a resposta da leitura de `pix_key` e `pix_name` como nulos. O plano permaneceu visível e a ação de pagamento ficou desabilitada. A resposta real foi restaurada e o banco ficou sem alterações nesse teste.
- Abri e inspecionei seis capturas em `docs/capturas/v5/`: `pente-vitrine-planos.png`, `pente-vitrine-em-breve.png`, `pente-vitrine-sem-pix.png`, `pente-clube-em-breve.png`, `pente-clube-pix.png` e `pente-clube-ativo.png`.
- O acionamento externo do WhatsApp, o cancelamento pelo cliente, a transição para vencida e a cópia em dispositivo nativo ficaram sem teste de ponta a ponta. Nenhum Pix real foi feito.

### Registros de teste para limpeza

- Conta cliente **Teste Pente Clube**, celular **(33) 90000-0077**, usuário `8ad5a546-d8b5-4c95-9a07-ee79adc9f130`.
- Assinatura **10618cb2-b661-4fd1-bb9a-e357e50a6b15**, ativa no Teste Painel (`teste-painel`, ID `a6de6914-4653-45ab-a79d-839f69a9944f`), com 1 de 2 cortes usados.
- Plano QA Navalha, ID `d434208a-338c-4ad8-93f2-27559c9356ed`, e Pix fictício foram preparados pelo Navalha. O Orquestrador publicou temporariamente o Teste Painel. A Zeca Braun ficou sem alterações.

## 02/12/2026 · v6 · Dono e cadastro

- Em `app/novo-negocio.tsx`, a conta com vínculo de dono vê “Sua conta já tem um negócio cadastrado” e “Abrir meu painel”, sem formulário. Se o servidor retornar `ALREADY_OWNER` antes de o vínculo estar disponível, o app oculta o formulário, atualiza os vínculos e oferece nova consulta se precisar.
- Em `app/(tabs)/perfil.tsx`, a ação do dono é “Meu painel”, na seção “Seu negócio”. O Perfil mantém o acesso aos negócios em que a pessoa trabalha como equipe e oferece cadastro a quem ainda não possui negócio.
- Zeca Mobile a `390x836`. Entrei com a conta existente do Teste Painel pela rota de cadastro. O formulário foi substituído pela ação de abrir painel. O Perfil abriu o mesmo painel `a6de6914-4653-45ab-a79d-839f69a9944f`. Validei a recuperação de `ALREADY_OWNER` com resposta simulada no navegador e constatei que a tela buscou o vínculo real e retirou o formulário. O RPC de criação ficou sem execução real nesse cenário.
- A vitrine do Teste Painel exibiu a foto da unidade Principal depois de recarregar. Antes, mostrou a foto padrão local. Depois, a imagem do Storage carregou com dimensões naturais de 480 × 600, na largura de 390 px, sem estouro horizontal. Arquivo do Navalha no bucket `midia`: `a6de6914-4653-45ab-a79d-839f69a9944f/unidades/62b93dba-5ca5-4580-b149-d079bc7b1ea8-1796235618296.jpg`. O console da conferência final da vitrine ficou vazio.
- Capturas abertas e inspecionadas em `docs/capturas/v6/`: `pente-dono-cadastro.png`, `pente-dono-perfil.png`, `pente-foto-antes.png` e `pente-foto-depois.png`.
- `npx.cmd --no-install tsc --noEmit` passou. Nesta etapa, Pente não criou registro no banco ou arquivo no Storage. A Zeca Braun ficou sem alterações.

## 02/12/2026 · v6b · Agendamento em quatro passos

- Consultei a referência Striva em portal a 390 px. Reaproveitei a divisão da tarefa e o rodapé fixo com a linguagem visual do Hora Marcada.
- `app/agendar.tsx` apresenta Serviços, Profissional, Data e horário, e Revisão na mesma rota. O cabeçalho mantém marca, Voltar, Fechar e quatro segmentos de progresso. Só o conteúdo interno rola. O resumo fixo mostra quantidade, duração e valor. As consultas de próximos horários e de horários do dia usam `busy_slots` e as funções existentes de disponibilidade. A confirmação usa o mesmo RPC `book`.
- `app/(tabs)/index.tsx` mostra contador, seleção, duração, total e botão Agendar acima das abas. A ação vai ao passo 2 preservando a seleção. A reserva rápida preserva o horário escolhido e abre o passo 3. Planos permanece na vitrine.
- No Zeca Mobile a `390x836`, selecionei Corte (teste) e Barba (teste) na vitrine do Teste Painel. A barra abriu direto no passo 2. O navegador voltou ao passo 1 e o botão Voltar do cabeçalho voltou da revisão à data, com os serviços e o horário preservados. Os próximos horários reais apareceram em cada opção de profissional. O rodapé exibiu 2 serviços, 1 h e Consultar, pois um serviço não tem preço cadastrado.
- Confirmei, pela conta existente do Teste Painel, o horário de **03/12/2026 às 09:00** em São Paulo, unidade Principal, agendamento `509b2ccb-5e25-490d-922e-4a32ed2ec899`. Cancelei pela Agenda e reabri a mesma confirmação, que mostrou “Horário cancelado”. Nenhum agendamento foi feito na Zeca Braun.
- `npx.cmd --no-install tsc --noEmit` terminou com código 0. Console vazio nas janelas verificadas. Revisão mediu `innerWidth=390` e `scrollWidth=390`. Conferi visualmente as capturas `pente-agendar-barra.png`, `pente-agendar-1-servicos.png`, `pente-agendar-2-profissional.png`, `pente-agendar-3-horario.png`, `pente-agendar-4-revisao.png`, `pente-agendar-confirmado.png` e `pente-agendar-cancelado.png` em `docs/capturas/v6/`.
- O botão físico Voltar no Android, a remarcação e a etapa de login durante a revisão ficaram sem teste de ponta a ponta nesta rodada.

## 04/12/2026 · v8 · Pente

- A navegação tem cinco abas: Início, Buscar, Favoritos, Agendamentos e Perfil. O Início mostra a marca Barber Shop, saudação, categorias presentes entre os negócios publicados, favoritos, próximo horário e entrada para cadastro ou painel do dono.
- Início, Buscar e Favoritos usam os mesmos cartões, com foto e logo cadastradas, cidade, avaliação da view `business_ratings` e aberto/fechado calculado das unidades ativas. Buscar aceita nomes e cidades sem depender de acentos e combina os filtros de funcionamento, planos ativos e avaliações.
- A vitrine anterior passou para `/negocio/[slug]`, com contexto de negócio sincronizado, voltar, compartilhar e favoritar. Mantém o agendamento, contatos, barra de serviços e cinco abas. Planos abre o detalhe em `/clube`, agora fora da barra. `/explorar` redireciona para Buscar. O esquema Android segue `zecabraun`.
- Agenda consulta todos os negócios e separa Próximos e Passados com contadores. Agendar de novo e Remarcar carregam o negócio e recuperam o serviço do atendimento. Consulto os IDs já avaliados e abro a tela do Navalha apenas para um atendimento confirmado, terminado e elegível. A vitrine usa o export nomeado `Reviews` do Navalha.
- Consultei as 11 capturas em `docs/referencias/striva` e fiz apenas snapshot do portal Striva da conta real. Validei a aplicação pelo portal separado **Pente v8**, em `http://localhost:8081`, a **390 × 836**. Observei acesso direto aos slugs de Zeca Braun e Teste Painel, redirecionamento de Explorar, cópia do link da vitrine, detalhe de plano, busca por nome e cidade e filtros. A largura do documento mediu 390 px em Buscar e na vitrine. As seis capturas `pente-*-390.png` em `docs/capturas/v8/` foram abertas e inspecionadas.
- Com Segundo Teste, confirmei que favoritar sem sessão pede login e retorna à vitrine. Após login, salvei Teste Painel, vi a lista persistida em Favoritos e removi o registro. A lista apresentou o convite de estado vazio. Agenda mostrou Próximos (0) e Passados (1). Agendar de novo abriu o Corte (teste) selecionado e avançou para a escolha do profissional. Publiquei a avaliação de teste e, ao voltar, o botão Avaliar desapareceu.
- Com Teste Dono, o botão Meu painel do Início abriu Teste Painel. A nova avaliação apareceu na vitrine e no painel do dono, com a média conjunta de **4,5 em 2 avaliações** durante o teste.
- **Registros criados**: um favorito de Segundo Teste para Teste Painel, removido pelo próprio app no mesmo teste. Uma avaliação pendente da limpeza combinada com o Orquestrador, para o agendamento `58a049b3-9f10-48f3-85bb-73e2a8c66d81`, negócio Teste Painel `a6de6914-4653-45ab-a79d-839f69a9944f`, 4 estrelas, etiqueta Corte, comentário **QA Pente v8**. O Orquestrador preparou a conta e o atendimento. Nenhuma gravação na Zeca Braun, na Striva ou no Storage.
- `node_modules/.bin/tsc.cmd --noEmit` passou. O console do portal ficou vazio na rodada de filtros. O deep link foi conferido pela rota web equivalente, sem teste de abertura por esquema em Android. Nesta rodada, parei antes de criar ou cancelar uma reserva e antes de contratar um plano.

## 04/12/2026 · v9 · Gestão (Pente)

### Entrega

- O painel do Navalha monta `Gestao id={businessId}` para o dono. A seção tem Relatórios, Cadastros, Clientes e Marketing. Usa os tokens violeta, Instrument Serif e Manrope do app. Em 390 px os relatórios passam para um seletor e as linhas de vendas empilham os detalhes. Em 1440 px os relatórios têm menu visível e tabela com colunas.
- Métodos com taxa percentual, ativação e oferta de quatro métodos a 0% quando o negócio não tem cadastro. Produtos com categoria, preço, custo e mínimo, alerta, entradas e saídas com motivo e histórico do gatilho, incluindo vendas e estornos. A edição de Equipe grava os percentuais de serviço e produto por profissional.
- Clientes usa `business_customers`, busca por nome ou celular e mostra visitas, faltas, última e próxima visita, gasto, aniversário, histórico e atalhos WhatsApp/ligar. Histórico mostra o total da comanda paga quando existe, com o preço do agendamento como referência nos demais casos. Marketing filtra inativos de 15/30/60/90 dias sem horário futuro e aniversários do dia/mês. WhatsApp preenche um rascunho. O campo de nascimento do Perfil é opcional e valida o calendário.
- Relatórios aceitam Hoje, Últimos 7 dias, Este mês e intervalo personalizado. Dashboard tem receita, taxa, ticket, comissões, despesas, lucro, distribuição por método/tipo e rankings. Vendas por item filtra tipo/colaborador e exporta CSV no web, com compartilhamento do conteúdo CSV no Android. Comissões usa percentuais congelados e gorjetas das comandas pagas, deduz vales e pagamentos do saldo acumulado. Contas a pagar registra vencimento e pagamento. O mapa de calor conta atendimentos confirmados/finalizados que passam por cada faixa de hora em BRT.

### Evidência

- Portal próprio **Pente v9** em localhost:8081. Contas Teste Dono e Segundo Teste, somente Teste Painel. O portal Striva Gestor não foi aberto. Onze imagens do Pente em `docs/capturas/v9/` foram abertas e inspecionadas, a 390 e 1440 px, incluindo Dashboard nas duas larguras, estoque, clientes, marketing, comissões, venda filtrada, mapa e caixa fechado. O documento mediu 390/390 e 1440/1440, sem estouro horizontal. Fonte Manrope carregada e console sem saída nas rodadas verificadas. `node_modules/.bin/tsc.cmd --noEmit` passou.
- Testei no navegador nascimento inválido e válido, busca por nome/celular, histórico e aniversariantes do teste, faixa de 90 dias, cadastro e edição de produto/método, desativação, taxa decimal, estoque mínimo, saída −1 e entrada +1, edição de percentuais em Equipe, despesa vencida e pagamento, vale e baixa de comissão. A seleção de datas rejeitou período invertido e o mapa de 04/12 marcou sexta às 16h e 17h. Via Blob do navegador verifiquei o CSV filtrado de Teste/Produtos (1 produto a R$ 20,00, 100% do resultado).
- Fluxo integrado: Navalha abriu o caixa Principal em R$ 50,00. Pente finalizou a comanda #3 de Segundo Teste 16h pelo painel: Corte R$ 40,00 e Pomada R$ 20,00, desconto R$ 5,00, gorjeta R$ 3,00, Pix R$ 28,00 e Crédito R$ 30,00 com R$ 0,60 de taxa. O recibo fechou em R$ 58,00 e apareceu no caixa. O produto ficou com 8 unidades após as duas vendas de teste. A comissão da #3 foi R$ 15,00, sendo R$ 10,00 por serviço, R$ 2,00 por produto e R$ 3,00 de gorjeta. Após vale de R$ 2,00 e pagamento de R$ 3,00, o saldo do Teste foi R$ 10,00. A comanda #2 do Navalha teve R$ 79,00 e R$ 0,98 de taxa.
- Dashboard concilia R$ 137,00 brutos − R$ 1,58 de taxas = R$ 135,42 líquidos. Menos R$ 36,00 de comissões e gorjetas e R$ 5,00 de despesa paga = **R$ 94,42** de lucro. Ticket médio R$ 68,50. Depois de reabrir e refinalizar a comanda #2, Navalha fechou o caixa compartilhado. Conferi no portal do Pente o caixa fechado: esperado R$ 85,00, contado R$ 84,50, diferença −R$ 0,50. O Dashboard manteve a conciliação.
- A inserção dos quatro métodos iniciais como preparação do teste foi feita via API do banco, antes da integração da navegação, e a edição pela interface foi validada. O botão de criação em lote não foi clicado com catálogo vazio no web. Os atalhos foram conferidos na interface sem iniciar chamada ou enviar WhatsApp. O compartilhamento Android não foi executado em dispositivo.

### Registros para limpeza

Todos no Teste Painel `a6de6914-4653-45ab-a79d-839f69a9944f`, salvo o campo restaurado de Segundo Teste. Nenhuma migração criada.

- Métodos iniciais: Pix `65548fad-abae-46e6-9f60-a9e510063377`, Dinheiro `cf480a54-ebb2-4c48-9106-fedcca8b04f6`, Débito `0eda4b3d-f8b0-4f03-8623-a13277f30ee2` (salvo a 1,5% pela tela), Crédito `e5bd2363-02fb-48a9-a07e-e65cb664d33a` (2%). Método adicional inativo Vale cadastro QA v9 `291afec6-13c9-426b-8dce-2081095b480f`.
- Produtos: Pomada QA v9 Pente `a2d0f3c4-2821-409c-8fe5-cca2132cffac` e Pente cadastro QA v9 inativo `1fb77f57-9716-445a-9c1c-cb475d6ccb74`. Movimentos da Pomada: carga +10 `d24093e7-53bc-40d1-814e-1dccae0c912a`, saída −1 `53898326-bb4d-4c0f-a198-5e08bfe8f174`, entrada +1 `97ddabf0-1779-4ae2-8e1c-0112873ae349`, venda −1 da comanda #3 `7e5cbd60-8893-478a-b998-06fad29ab338`. Outros movimentos de venda/estorno pertencem à comanda do Navalha.
- Comanda #3 `a4e29267-93c6-452e-8924-d41eb5e667f8`, ligada ao agendamento de teste `5cbf71a8-d135-4d9a-9794-d98e28a70880` (agora `done`), no caixa compartilhado `e6ea8601-c922-46e4-ae2f-0ae7b57da84e` criado/fechado pelo Navalha. Itens `58fbb644-a119-4616-879b-2e5aa4d7a143` e `7b44144e-280b-4b89-ac6a-78c0e28d4dc0`. Pagamentos `85589f78-5b12-4751-bcda-81ba4cebce7e` e `b1afbad2-31ae-4867-a3ac-e15bbfb9cf52`.
- Despesa paga R$ 5,00 `4c401e54-e951-4720-99d6-99637b10377e`. Vale R$ 2,00 `45271c8b-9d1d-4d17-87da-f7f7066aa7fe`. Pagamento de comissão R$ 3,00 `53a36f4a-7f4a-40e3-a131-b30befbf0843`.
- Percentuais de Teste `c173d1d9-0a9a-4100-91db-d90c1cf4223b` e Teste Profissional Navalha `121d4eb4-9bf9-4f7a-81b9-5419ebb61360` ajustados a 25%/10% para o teste e restaurados a 0%/0% após fechamento. A data de nascimento em Segundo Teste `175c3b17-425a-4f51-8f6c-574a0311d781` foi preenchida para Marketing e restaurada para vazio. Os percentuais das comandas pagas seguem congelados.

## 16/12/2026 · v10 · Pente

- app/agendar.tsx, app/negocio/[slug].tsx, src/components/ServiceList.tsx e src/lib/customerServices.ts aplicam staff_service_off à equipe, à seleção e aos horários, inclusive ao próximo horário da vitrine. Tratados STAFF_CANNOT_SERVICE e NO_STAFF_FOR_SERVICE.
- app/(tabs)/agenda.tsx e src/components/CustomerChange.tsx consultam o catálogo por negócio, permitem solicitar e cancelar, comparam duração e preço, aceitam observação até 200 caracteres e atualizam o cartão por Realtime.
- npx.cmd --no-install tsc --noEmit terminou com código 0 sem saída antes e após o teste. Chrome no Metro compartilhado localhost:8081. Apenas Teste Painel a6de6914-4653-45ab-a79d-839f69a9944f. Sem alteração na Zeca Braun.
- Teste Dono via Supabase inseriu temporariamente staff_service_off para Teste c173d1d9-0a9a-4100-91db-d90c1cf4223b e Barba 20d9585b-5bc4-4572-b8cd-270746c729a1. Equipe mostrou apenas Corte para Teste e todos para Teste Profissional Navalha. Barba desabilitada com Teste. Com ambos os serviços, apenas Navalha e Qualquer profissional apareceram. Removi a linha após reservar, com retorno da chave no delete.
- Segundo Teste 175c3b17-425a-4f51-8f6c-574a0311d781 reservou por Qualquer profissional em 23/12 às 13h30 com Teste Profissional Navalha. Agendamento 7f4e4863-9341-4fca-9c82-9732ff93a2fe cancelado pelo app ao final, status cancelled verificado no banco.
- Troca para Corte com nota QA Pente v10 e diferença de −30 min, preço anterior Consultar. Pedidos 41401782-2fad-4906-aa47-934bc4a02bd1 cancelado no app, 0c662cba-bfcb-48b0-9bd0-4ca7bea4cf02 recusado, 945515a5-3104-4e24-b57d-f2f4d4aa7282 autorizado. Decisões via decide_change como Teste Dono. Cartão atualizado sem recarregar. Banco confirmou 30 min, R$ 40 e fim às 14h locais. Histórico permanece.
- Inspecionei docs/capturas/v10/pente-{bloqueio390,profissionais390,equipe1440,troca390,troca1440,aprovado390}.png. A captura de Equipe pegou o cabeçalho em transição. Sem teste Android, diferença entre dois preços conhecidos ou erros forçados das RPCs.
