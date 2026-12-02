# Pesquisa — AppBarber (concorrente de referência)

Autor: Âmbar · 28/10/2026 · Navegação real pelo portal "Maps Zeca".

## Fontes consultadas
- **[GP]** Google Play — "AppBarber: Cliente" (StarApp Sistemas), `play.google.com/store/apps/details?id=br.com.starapp.appbarbercli`. Nota 4,9 · 134 mil avaliações · 1 mi+ downloads · atualizado em 2 out 2026 · "#2 principais apps gratuitos beleza".
- **[GP-cap]** As 6 capturas de tela da ficha da Play (vistas uma a uma).
- **[GP-av]** Diálogo "Ver todas as avaliações" (ordem "Mais relevantes", ~90 avaliações carregadas).
- **[Site]** `appbarber.com.br` (home) e **[Site-F]** `appbarber.com.br/funcionalidades/`.

## 1. Fluxo de agendamento do cliente (o que realmente se vê)
| # | Passo | O que aparece / é pedido | Fonte |
|---|---|---|---|
| 0 | Login/cadastro | Existe conta com e-mail/senha e login Google (avaliações citam cadastro, recuperação de senha por SMS/e-mail). | [GP-av] |
| 1 | Início | "Olá AppBarber", data, busca "Encontre uma barbearia", QR code, sino com badge "50", banner "Solicitações de cadastro pendentes", "Último agendamento", "Favoritos", "Meus Estabelecimentos". | [GP-cap 1] |
| 2 | Buscar barbearia | Busca por nome ou localização ("habilite o acesso à localização"). | [GP-cap 2] |
| 3 | Página da barbearia | Capa com logo, nota 5.0, endereço, botões mapa e favoritar; abas **Serviços · Detalhes · Fidelidade · Profissi[onais]**; busca de serviço; lista numerada de serviços com foto, descrição longa, preço em verde, duração e botão **"Agendar"** por serviço. | [GP-cap 3] |
| 4 | Profissional + data + horário | A tela de escolha **não aparece nas capturas** — não verificado. O resultado aparece no checkout (profissional "André", "16:10 – 17:00 (50 min)", "02 AUG"). | [GP-cap 4] |
| 5 | Checkout (carrinho) | "Confira os itens adicionados e confirme seu agendamento"; vários serviços, cada um com profissional, preço, horário, data e "x" para remover; "Adicionar mais serviços"; Total; botão **"Confirmar agendamento"**; "Cancelar" no topo. | [GP-cap 4] |
| 6 | Pós-agendamento | Lembrete no calendário do celular, push e e-mail. | [GP-av], [Site-F] |
| 7 | Comandas | "Minhas comandas": nº da comanda, valor, itens, data, ícone de lixeira. | [GP-cap 5] |

Ordem resultante: **Barbearia → Serviço → (Profissional/Data/Horário, não verificado) → Carrinho → Confirmar.** Começa pelo serviço; o horário fica escondido atrás de "Agendar".

## 2. Recursos
| Recurso | Visto? | Fonte |
|---|---|---|
| Lembretes (push + e-mail; SMS configurável pelo profissional; vai pro calendário do celular) | Sim | [GP], [Site-F], [GP-av] |
| Fidelidade (pontos, extrato e resgate no app) | Sim (aba "Fidelidade") | [GP-cap 3], [Site-F] |
| Pacotes de serviços/produtos, Clube de clientes, Assinaturas | Sim | [Site-F], [GP-cap 6 "Assinaturas"] |
| Pagamento online (cartões salvos) | Sim, se a barbearia ativar | [GP], [GP-cap 6], resposta do dev em [GP-av] |
| Avaliação da barbearia / pesquisa de satisfação | Sim | [GP], [Site-F] |
| Cancelamento | Lixeira na comanda e "Cancelar" no checkout; regras de cancelamento do agendamento não verificadas | [GP-cap 4, 5] |
| Lista de espera (avisa quando vaga horário) | Sim | [Site-F] |
| Mensagens de retorno automáticas, notícias/promoções, aniversariantes | Sim | [Site-F], [GP] |
| Histórico, Despesas, Favoritos, Endereço, Tema claro/escuro | Sim (menu) | [GP-cap 6] |
| **Múltiplas unidades da mesma marca** | **Não verificado.** O app é um *marketplace* de vários estabelecimentos ("Meus Estabelecimentos"); não vi seletor de unidades de uma mesma barbearia. | [GP-cap 1] |

## 3. O que as avaliações dizem (trechos curtos, sem nomes) — [GP-av]
**Elogios**
1. "posso ver todos os horários disponíveis em uma única tela sem precisar perguntar os horários livres."
2. "O fato de o app lançar lembretes automaticamente no calendário do celular é maravilhoso."
3. "navegabilidade boa, até mesmo em celulares mais lentos."

**Reclamações**
4. "as notificações são muito chatas e não tem como desligar pelo app."
5. "está muito mais chato para visualizar os agendamentos feitos. Essa informação deveria estar em destaque quando abre, e aparecer o horário"
6. "Interface confusa, você coloca as coisas no carrinho, vai pro menu inicial e volta e o simplesmente some os itens, botões pra alterar serviço minúsculos"
7. "toda vez que você sai dele e entra tem que fazer novo login." / "não aceitar o nome com acentos"
8. "fica insistentemente pedindo para avaliar o próprio, também o estabelecimento" / "dá a impressão de que quando você for agendar um serviço, vai ter que pagar"

Outros temas repetidos: não dá para agendar pai + filho no mesmo horário; assinatura difícil de cancelar; adicionar à agenda só vai pro calendário Samsung; aviso quando a barbearia cancela.

## 4. O que dá "cara de app genérico" (evitar)
- Branco/cinza claro com azul padrão e verde para preço — paleta de sistema, sem identidade da casa. [GP-cap 1–6]
- Grade de avatares redondos iguais (Favoritos/Meus Estabelecimentos) e **cartões brancos com sombra empilhados**. [GP-cap 1, 5]
- Ilustração genérica de lupa no estado vazio. [GP-cap 2]
- Lista de serviços com textos de marketing longos cortados por "Ver mais" e numeração "1., 2., 3.". [GP-cap 3]
- Badge vermelho "50" no sino, banner de pendências — ruído e urgência artificial. [GP-cap 1]
- Lógica de **carrinho/checkout** de e-commerce para marcar um corte; "Comanda nº 63426657" exposto ao cliente. [GP-cap 4, 5]
- Datas misturando idiomas ("02 AUG" no checkout e "02 AGO" nas comandas); preço "R$ 259.00" com ponto. [GP-cap 4, 5]
- Menu-lista de 10+ itens (Meus Dados, Endereço, Segurança, Despesas…). [GP-cap 6]

## Recomendações para o app da Zeca Braun
1. **Início** — Próximo agendamento em destaque com **data e hora visíveis** sem abrir detalhes (reclamação 5).
2. **Agendar** — Mostrar a grade de horários livres na própria tela, sem carrinho: um fluxo vertical que termina em "Confirmar" (elogio 1, reclamação 6). Estado preservado se o usuário sair da aba e voltar.
3. **Agendar · Seus dados** — Só nome + celular, **sem login/senha**; aceitar nome com acento (reclamação 7).
4. **Agendar** — Preço `null` aparece como "Consultar" sem sugerir pagamento antecipado; nenhum fluxo de pagamento na v1 (reclamação 8).
5. **Confirmado** — "Adicionar à agenda" via intent do sistema, que deixa o usuário escolher o calendário (elogio 2; queixa do calendário Samsung). Pode ficar para depois da v1.
6. **Meus horários** — Cancelar em 1 toque + confirmação, sem barreiras; horário e unidade na própria linha da lista.
7. **Geral** — Nada de notificação de propaganda, nem pedido de avaliação recorrente; se houver lembrete no futuro, só o do agendamento (reclamações 4 e 8).
8. **Unidades / Início** — Seletor de unidade da própria marca (o AppBarber não mostra isso, é marketplace); datas sempre em pt-BR ("qui, 30 out") e preço com vírgula.
