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

