## 02/12/2026 · Painel v4

Implementei a rota `app/painel.tsx` e os componentes `LiveAgenda.tsx`, `Services.tsx`, `Staff.tsx`, `Settings.tsx` e `shared.tsx` sob `src/components/painel/`.

- A rota exige sessão e vínculo com o negócio indicado em `negocio`. O dono vê as quatro abas. A equipe abre a agenda filtrada pelo próprio profissional e pode escolher Todos. O parâmetro `boasVindas=1` mostra “Cadastre seus serviços” e leva à aba Serviços.
- A agenda exibe hoje e os 13 dias seguintes no fuso de São Paulo, com dados do atendimento e ações de contato e de status. INSERT e UPDATE de `appointments` recarregam a consulta via Realtime filtrado pelo negócio. INSERT mostra um aviso e aciona o feedback háptico em dispositivo nativo.
- Serviços permite cadastro, edição e ativação. Preço vazio aparece como Consultar. Equipe permite cadastrar profissionais por unidade, ativar, desativar e vincular conta por celular. Horários e dados permite editar a semana de cada unidade em passos de 30 minutos e salvar os dados do negócio. Após salvar, o painel chama `BusinessContext.reload()` quando o negócio do painel é o aberto no contexto.

### Verificação

- `npx.cmd tsc --noEmit` concluiu com código 0 e saída vazia. Usei o Metro existente na porta 8081. O Orquestrador reiniciou o processo com a observação de arquivos ativa e o bundle voltou a responder HTTP 200.
- No portal App Zeca Braun, o snapshot confirmou largura de 390 px. O documento mediu `clientWidth=390` e `scrollWidth=390`. Validei acesso pelo Perfil, bloqueio sem vínculo, abertura do formulário via boas-vindas, edição de serviço, cadastro e vínculo de profissional, filtro Meus horários/Todos como equipe, mudança de horário em 30 minutos e gravação de Sobre. Também conferi a expansão dos botões WhatsApp e Ligar.
- Com o portal parado na agenda do dono, registrei uma reserva por outra sessão usando o mesmo RPC do app. O aviso “Novo horário: Teste Cliente Navalha, qui 09:00” apareceu sem recarga manual. “Ver dia” abriu a data correta, e confirmei o cancelamento pelo painel. A linha passou para Cancelado.
- Corrigi o aviso React Native Web `Unexpected text node` dos formulários. Já com o bundle atualizado, o painel abriu os formulários sem LogBox e `maestri portal logs "App Zeca Braun"` retornou vazio nas sessões finais.
- Abri e inspecionei as capturas em `docs/capturas/v4/navalha-*.png`. Agenda e bloqueio mostram a tela inteira. O portal recortou parte das capturas de seções internas. A captura Realtime foi feita antes do ajuste de navegação das abas.
- A confirmação de Concluído e Não veio, os botões de ativação e desativação, a abertura de aplicativos externos e o feedback háptico nativo ficaram sem teste de ponta a ponta. Os testes de edição foram feitos com o Teste Painel fora da vitrine aberta, portanto a atualização do negócio atual pelo contexto foi verificada pelo código.

### Banco de teste

Usei somente o negócio não publicado **Teste Painel** (`a6de6914-4653-45ab-a79d-839f69a9944f`), fornecido pelo Orquestrador. Registros para limpeza:

- Conta **Teste Cliente Navalha**, celular **(33) 90000-0091**, usuário `d65f0eda-6e75-4fd4-a8ef-97297eb2bac3`, criada pelo app e depois vinculada como equipe.
- Profissional **Teste Profissional Navalha**, unidade Principal, ID `121d4eb4-9bf9-4f7a-81b9-5419ebb61360`, criado pelo painel e vinculado à conta acima.
- Agendamento **03/12/2026 às 09:00** em São Paulo, ID `19e16907-821a-4b84-8838-4888d8356cba`, criado por `book` e cancelado pelo painel. O agendamento mantém o nome do serviço no momento da reserva.
- Restaurei **Corte (teste)**, a abertura de segunda-feira às **09:00** e o campo Sobre vazio. Uma consulta confirmou o nome do serviço e o funcionamento de segunda-feira das 09:00 às 18:00. A Zeca Braun real ficou sem alterações.


## 02/12/2026 · Clube v5

Adicionei a aba Clube ao painel do dono em `app/painel.tsx` e implementei `src/components/painel/Clube.tsx` sobre a API do Pente. A aba começa pela configuração da chave Pix e do nome do recebedor. Os planos começam inativos e a ativação exige os dois dados preenchidos e salvos. O painel consulta os dados Pix persistidos novamente antes de ativar. A lista de assinaturas recebe eventos Realtime do negócio, mostra pendências primeiro, identifica períodos vencidos e permite confirmar pagamento, registrar corte e cancelar com confirmação.

### Verificação

- `npx.cmd tsc --noEmit` saiu com código 0 e sem erros. Usei o Metro da porta 8081.
- Portal App Zeca Braun a 390 px, largura do documento também 390 px, console vazio no fluxo final. Conferi visualmente os arquivos `docs/capturas/v5/navalha-*.png`. As capturas das assinaturas focam as linhas e parte da interface fica fora do recorte. 
- Cadastrei e editei um plano, confirmei o bloqueio de ativação sem Pix, salvei a chave e o recebedor e ativei o plano. Cancelei uma assinatura de teste separada. A assinatura Teste Pente Clube chegou como pendente sem recarga manual. Confirmei o pagamento simulado e registrei um corte. Uma leitura autenticada do banco confirmou `active`, `cuts_used=1`, `cuts_per_month=2` e vencimento em 01/01/2027. O Pente verificou a tela de Pix e o botão Copiar no fluxo cliente.
- Desativação de plano e apresentação de um período já vencido ficaram sem teste no portal. Nenhum Pix real foi enviado.

### Banco de teste

Tudo no **Teste Painel**, ID `a6de6914-4653-45ab-a79d-839f69a9944f`. A publicação temporária foi feita pelo Orquestrador. A Zeca Braun real ficou sem alterações.

- Configuração fictícia gravada no Teste Painel. Chave `qa-navalha@example.invalid` e recebedor `Recebedor QA Navalha`.
- **Plano QA Navalha**, ID `d434208a-338c-4ad8-93f2-27559c9356ed`, ativo, dois cortes por mês, R$ 25,50.
- **Teste Cliente Navalha**, conta reaproveitada da v4, criou a assinatura `b39ed541-18e6-43b7-a9e5-d8c08da5edb7`, cancelada no painel.
- **Teste Pente Clube**, assinatura `10618cb2-b661-4fd1-bb9a-e357e50a6b15` criada pelo Pente, com confirmação de pagamento e um corte registrados pelo Navalha. Deixei ativa para o Pente conferir o estado no cliente.


## 02/12/2026 · Configuração do dono v6

- `src/components/painel/Settings.tsx` e `PhotoField.tsx` adicionam prévia e troca da logo e da foto de topo por unidade. A galeria usa Expo Image Picker. No web, a imagem vira JPEG com qualidade 0,82. No Android, a imagem passa pelo recorte e os bytes determinam se o upload usa PNG ou JPEG. O painel mostra as etapas de envio e permite tentar gravar novamente a URL se o upload concluir e o cadastro falhar.
- O painel grava a logo em `businesses.logo_url` e a foto em `units.photo_url`. Atualiza o contexto da vitrine após salvar quando o negócio editado é o negócio aberto. Uma nova abertura da vitrine lê a URL pelo carregamento normal. As políticas de escrita de dono para as duas tabelas e de upload para o Storage constam em `supabase/plataforma.sql`.
- `Settings.tsx` e `Staff.tsx` carregam e editam endereço, bairro, cidade, telefone e formas de pagamento da unidade, preservando a edição do funcionamento. `LiveAgenda.tsx` mantém a consulta dos clientes do negócio por dia e acrescenta filtro por unidade. O aviso Realtime abre o dia e a unidade do agendamento.

### Verificação

- `npx.cmd tsc --noEmit` saiu com código 0. Usei o Metro em 8081. O portal App Zeca Braun mediu 390 px de viewport e 390 px de largura do documento. O console ficou vazio na leitura final da Agenda.
- No portal, selecionei PNGs fictícios pela galeria web. Foto e logo apareceram no painel com dimensões naturais de 480 × 600 e 256 × 256. O Pente confirmou no Teste Painel, a 390 px, que a vitrine mostrou a nova foto do topo pela mesma URL. Abri e conferi `docs/capturas/v6/pente-foto-depois.png` e as quatro capturas `navalha-*.png`.
- Alterei endereço, bairro, cidade, telefone e Pix da unidade Principal. A leitura direta confirmou os cinco campos gravados. Restaurei os valores originais e confirmei a restauração.
- Criei uma reserva em outra sessão e observei o aviso chegar ao painel sem recarga manual. “Ver dia” selecionou 03/12 e Principal. Conferi o nome, telefone, corte, profissional e horário. Alternei entre Todas as unidades e Principal e cancelei a reserva de teste. O Teste Painel tinha uma única unidade, portanto a exclusão de registros da segunda unidade ficou sem teste por interface.
- O upload em galeria Android ficou sem execução em dispositivo. Nenhuma imagem ou dado da Zeca Braun real foi alterado.

### Banco e Storage de teste

Negócio **Teste Painel**, ID `a6de6914-4653-45ab-a79d-839f69a9944f`, unidade **Principal**, ID `62b93dba-5ca5-4580-b149-d079bc7b1ea8`. Deixei as duas imagens fictícias referenciadas no cadastro para revisão:

- Bucket `midia`, chave `a6de6914-4653-45ab-a79d-839f69a9944f/unidades/62b93dba-5ca5-4580-b149-d079bc7b1ea8-1796235618296.jpg`.
- Bucket `midia`, chave `a6de6914-4653-45ab-a79d-839f69a9944f/logo-1796235642032.jpg`.
- Agendamento `559dc4ae-f533-41c3-88b4-71897e5c2a0e`, 03/12/2026 às 10:00 no fuso de São Paulo, da conta de teste reaproveitada da v4. Cancelado ao final.


## 04/12/2026 · Barber Shop v8 · Navalha

- Perfil com saudação pelo primeiro nome, avatar com iniciais, envio de foto ao bucket `midia`, edição de nome e e-mail, celular somente leitura, assinaturas de todos os negócios, acesso ao painel ou cadastro, ajuda e saída.
- `mySubscriptions()` em `src/lib/clube.ts` inclui o negócio associado e preserva as consultas anteriores. A navegação usa `/negocio/[slug]?tab=planos`, combinada com o Pente.
- `src/lib/reviews.ts` consulta avaliações e média do banco. `Reviews` lista as avaliações e oferece o formulário quando há atendimento confirmado, terminado e ainda sem avaliação. A tela `/avaliar?appointment=<id>` usa o mesmo formulário. O Pente integrou a vitrine e o atalho em Agendamentos.
- O painel do dono ganhou a aba Avaliações e o bloco Link da sua página na Agenda. O link usa a origem do app no web e o esquema `zecabraun://` no Android.

### Verificação

- `npx.cmd --no-install tsc --noEmit` saiu com código 0. Conferi as capturas `docs/capturas/v8/navalha-*.png`, feitas no portal próprio a 390 px. Perfil e vitrine mediram 390 px de largura de documento. Revisei as 11 referências da Striva e consultei seu portal em leitura.
- Teste Cliente Navalha (33 90000-0091) entrou com a senha de teste redefinida pelo Orquestrador e enviada pelo Maestri. Validei edição salvando os valores originais, estado sem assinatura, saída e publicação da avaliação. Reabrir o mesmo atendimento mostrou “Este atendimento já foi avaliado”.
- Teste Dono (33 90000-0090) abriu Meu painel. Validei o retorno “Link copiado.” e a aba Avaliações. Vitrine pública e painel exibiram a média e os registros reais. A nota passou de 5,0 com uma avaliação para 4,5 com duas após o teste paralelo do Pente.
- O envio de avatar web foi validado injetando um PNG de teste na entrada de arquivo gerada pelo Expo, pois o portal não abriu o seletor nativo. O upload persistiu a URL e a imagem carregou. Restaurei `profiles.photo_url` para nulo.
- A conta usada não tinha assinaturas. Os estados com registros foram conferidos no código, e a rota de Planos foi combinada com o Pente. O compartilhamento nativo e os fluxos em Android ficaram sem teste em dispositivo.

### Registros para limpeza

- Avaliação criada: `5a617081-a3c5-4e24-9567-4738d099d67e`, 5 estrelas, etiqueta Corte, comentário “Avaliacao de teste Navalha v8”. Atendimento `fb5cf185-17b3-4430-b112-a04dd9b7872c` do Teste Painel. Mantida para a limpeza do Orquestrador, conforme instrução.
- Avatar: `midia/d65f0eda-6e75-4fd4-a8ef-97297eb2bac3/avatar-1796407051815.jpg`. O DELETE com a conta cliente retornou lista vazia e o objeto continuou retornando HTTP 200. A referência foi removida do perfil. A remoção do objeto requer a conta administrativa do Orquestrador.
- Nenhuma conta, assinatura, reserva, migração ou dado da Zeca Braun real foi criado ou alterado nesta tarefa.


## 04/12/2026 · Barber Shop v9 · Navalha

- O painel tem Agenda, Caixa e Vendas para a operação. Gestão e Configurações ficam disponíveis ao dono. O menu fica à esquerda no web largo e vira abas no celular. Página, Serviços, Equipe, Horários e dados, Clube e Avaliações continuam acessíveis em Configurações. O Pente fornece `Gestao` e o painel integra o componente por `id`.
- A Agenda tem colunas de profissionais, faixa de horários, legenda por estado, navegação diária, filtro por unidade e aviso de nova reserva em tempo real. O toque abre a comanda. Usei os preços do catálogo para preencher os serviços conhecidos. Para serviço com preço a consultar, a comanda pede o valor. O app normaliza nomes de agendamento gravados com a representação textual de array do Postgres.
- A comanda tem presença, contato, itens e colaboradores, desconto, gorjeta, pagamentos divididos, taxa e troco. A finalização exige caixa aberto no app e usa a RPC existente. O recibo permite reabertura pelo dono. Vendas lista comandas e oferece venda avulsa. A Agenda e o Caixa também oferecem venda avulsa.
- O Caixa opera por unidade, com abertura, suprimento, sangria, busca nas movimentações, resumo por método e por tipo, valor esperado em dinheiro e conferência de fechamento. A gaveta soma abertura, pagamentos em Dinheiro e suprimentos, menos sangrias. O histórico recompõe a diferença a partir das movimentações ligadas à sessão.
- Arquivos principais: `app/painel.tsx`, `src/components/painel/{LiveAgenda,OrderDesk,CashDesk,SalesDesk,operationShared}.tsx` e `src/lib/operation.ts`, com suporte em `src/lib/{api,types}.ts`. Nenhuma alteração de SQL.

### Verificação

- `npx.cmd --no-install tsc --noEmit` saiu com código 0. Teste Dono executou o fluxo no portal próprio Navalha v9, exclusivamente no Teste Painel. Conferi as capturas `docs/capturas/v9/navalha-*.png` em 390 e 1440 px. O documento mediu 390 e 1440 px, respectivamente. A grade móvel rolou por dentro do painel e a segunda coluna ficou acessível. O console final lido no portal estava vazio.
- Abri o caixa com R$ 50,00. A comanda #2 abriu do atendimento das 17h. Marquei Cliente chegou, conferi o corte preenchido, lancei o valor de R$ 20,00 na barba sem preço e adicionei a pomada do Pente. Subtotal R$ 80,00, desconto R$ 5,00, gorjeta R$ 4,00 e total R$ 79,00. Recebi R$ 30,00 em Dinheiro e R$ 49,00 em Crédito. Para R$ 50,00 entregues, a tela mostrou R$ 20,00 de troco. O recibo mostrou R$ 0,98 de taxas.
- A comanda apareceu no caixa e os itens gravaram 25% para serviços e 10% para produto, somando R$ 17,00 em comissões mais R$ 4,00 em gorjeta. Reabrir restituiu uma unidade à pomada e removia a venda dos totais enquanto aberta. Finalizar novamente baixou uma unidade. Estoque final das duas vendas de teste: 8.
- Com a comanda #3 do Pente, Caixa e Dashboard bateram em R$ 137,00 brutos, R$ 1,58 de taxas e R$ 135,42 líquidos. O Dashboard mostrou R$ 36,00 em comissões e gorjetas, R$ 5,00 em despesas pagas e R$ 94,42 de lucro líquido.
- Registrei suprimento de R$ 10,00 e sangria de R$ 5,00. A gaveta esperava R$ 85,00. Fechei contando R$ 84,50, diferença de −R$ 0,50, exibida também após recarregar Caixas do dia.
- Criei uma venda avulsa com a pomada pelo atalho do Caixa. A tentativa de finalizar com o caixa fechado mostrou o aviso de abertura; cancelei a venda avulsa. A finalização paga foi validada pela comanda do agendamento. Android e escrita com perfil de equipe ficaram sem execução. A checagem de caixa aberto está no app. O RPC existente não torna essa checagem atômica com um fechamento concorrente do caixa.

### Registros para limpeza no Teste Painel

- Negócio `a6de6914-4653-45ab-a79d-839f69a9944f`, unidade Principal `62b93dba-5ca5-4580-b149-d079bc7b1ea8`.
- Caixa compartilhado `e6ea8601-c922-46e4-ae2f-0ae7b57da84e`, fechado às 15:17 BRT, abertura R$ 50,00, contado R$ 84,50. Suprimento `5b12f4d5-6161-4b04-adce-7c331b1a4d48` e sangria `5243edad-4da3-476a-a03e-9376fc92213e`.
- Comanda #2 paga `50eea1e3-0bc9-485a-830d-2a78439f34c3` do agendamento das 17h fornecido pelo Orquestrador, `c33124d3-1d84-4361-b443-c386810d800a`. Itens `be709214-1037-43a0-8bef-356a1e188f11`, `52d5829d-4689-416b-8643-05a47749bf64` e `e3b2a416-69cb-4cac-bcf8-a7605e3b4219`. Pagamentos `0d2cccad-be1b-49b6-84df-bd5fd3a333fa` e `267c7cc7-0cef-4145-924a-f88b4ee6601d`.
- Estoque da comanda #2: baixa `cde7831e-d15a-44e4-99e5-4e3295860352`, estorno `ef8425f9-d9a8-46d8-9a1c-ad29b1f2c394` e nova baixa `24e8a831-71dc-4b1f-a944-15ffe0213caf`. Efeito líquido de −1 unidade sobre a pomada de teste criada pelo Pente, `a2d0f3c4-2821-409c-8fe5-cca2132cffac`.
- Comanda avulsa #4 cancelada `32fae5c7-975b-4769-977c-8a5f605232ad`, item `ee76a5fc-2da4-46f4-aada-28fb6f83020e`. Sem movimentação de estoque ou pagamento.
- O Striva Gestor não foi aberto. Os dados da Zeca Braun ficaram intactos.


## 16/12/2026 · Navalha v10

- Em app/painel.tsx e src/components/painel, integrei Staff, LiveAgenda, CashDesk e OrderDesk com DailyStaff e Changes. O dono marca serviços ativos e salva exceções em staff_service_off. Serviços novos ficam habilitados por padrão. Inserção e remoção são chamadas separadas, sem transação conjunta. Se houver erro, a tela recarrega os dados.
- Produção por unidade e dia de fechamento em São Paulo. Cada comanda paga conta uma vez por profissional participante. O valor do item vai para seu responsável ou, se ausente, para o titular. Comissão usa o percentual congelado por item, gorjeta vai para o titular. Atendimentos usam a data de início e os estados confirmed e done. O filtro de equipe se aplica ao resumo na interface. As permissões do banco e o livro do Caixa permanecem como antes.
- Pedidos pendentes ao vivo na grade e na comanda, decisão por decide_change, diferenças de tempo e preço, observação e lançamento manual de needsPrice. Mensagens em src/lib/operation.ts para os seis erros de decisão. Não alterei SQL.

### Verificação

- npx.cmd tsc --noEmit saiu com código 0 e saída vazia. Metro compartilhado em 8081, portal Navalha v10. Inspecionei docs/capturas/v10/navalha-{equipe-390,agenda-1440,troca-390,caixa-390,equipe-caixa-390}.png.
- Teste Dono usou Nenhum e marcou só Corte para Teste Profissional Navalha. O pedido com Barba retornou STAFF_CANNOT_SERVICE. Todos restaurou a configuração. A leitura final confirmou zero exceções para esse profissional.
- Teste Cliente Navalha criou pelo RPC do app a reserva de 17h e os dois pedidos. O selo apareceu sem recarga. Recusei o primeiro e autorizei o segundo pelo painel. O fim passou de 17h30 para 18h. Lancei R$ 20 para Barba a consultar e R$ 4 de gorjeta. Preparei método, caixa, atribuição do corte e pagamento pelo Supabase autenticado como dono. Finalizei pelo painel.
- Caixa mostrou a #6 uma vez por participante, R$ 40 para Teste e R$ 20 do item sem responsável para o titular Navalha, com 1 atendimento e R$ 4 de gorjeta. A lista abriu o recibo de R$ 64. A conta de equipe viu só a própria linha em Agenda e Caixa, com zeros no dia anterior. Percentuais reais do teste eram zero. Teste Node isolado de production com assert passou para dois itens do mesmo colaborador, quantidade 2, fallback, gorjeta, linha vazia e comissões de R$ 10 e R$ 4,50.
- Não executei Android, cancelamento simultâneo do pedido nem todos os erros da decisão no web.

### Registros para limpeza pelo Orquestrador

Somente Teste Painel a6de6914-4653-45ab-a79d-839f69a9944f, unidade 62b93dba-5ca5-4580-b149-d079bc7b1ea8. Nenhuma escrita na Zeca Braun.

- Exceção temporária 121d4eb4-9bf9-4f7a-81b9-5419ebb61360 / 20d9585b-5bc4-4572-b8cd-270746c729a1 removida.
- Agendamento d487c1ad-0430-4e84-94c9-d83af9255d9d finalizado. Pedido db9846d1-2215-42c5-ab80-24b04fd086a4 recusado, 5eb9efd2-6ac2-41a2-afbd-19517a664e6f aprovado.
- Comanda #6 paga 0ac7b268-9b24-42dd-88b0-b0d4ae2c72e6, itens 07972454-55d0-4d10-b235-7267d23b0129 e 276c99dc-6083-4de8-854b-69a50ffc5ab2. Pagamento simulado 4209736b-67a0-4a98-8af1-c61607cf944f.
- Método QA Navalha v10 ba95ea09-fbf4-4bdc-89bc-4ec80f7fefbf desativado, caixa ecf5e399-08c2-44a8-871f-b91263908842 fechado com abertura e contagem zero. Registros mantidos para limpeza.
