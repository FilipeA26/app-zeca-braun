# v5 · Clube por assinatura com Pix (02/12/2026)

Pedido do Filipe: "na assinatura dê ao usuário a opção de escolher um plano para ele mesmo realizar o
pagamento mensal de 1 ou mais cortes de cabelo pela barbearia". Pagamento: **somente Pix para a
barbearia** (cartão fica para depois). Regras de sempre: `AGENTS-BRIEF.md` e `docs/tarefas/v4-plataforma.md`.
Dúvida → `maestri ask "App De Barbearia" "..."`.

## Banco (já aplicado, migração `clube_planos_pix`; não mexer em SQL)
- `businesses.pix_key`, `businesses.pix_name` (texto; dono edita via `update` — RLS de dono já existe).
- `plans`: id, business_id, name, description, cuts_per_month (1–31), price (> 0, obrigatório), position, active.
  Leitura pública; dono escreve direto (insert/update/delete).
- `subscriptions`: id, business_id, plan_id, customer_id, customer_name, customer_phone, plan_name,
  cuts_per_month, price, status (`pending|active|expired|cancelled`), paid_at, period_end, cuts_used, created_at.
  Leitura: o próprio cliente ou membro do negócio. Escrita só por RPC. Está no Realtime.
- RPC `subscribe(p_plan uuid) → uuid` (cria `pending`; erros `LOGIN_REQUIRED`, `INVALID_PLAN`, `ALREADY_SUBSCRIBED`).
- RPC `subscription_action(p_id uuid, p_action text)`: `confirm_payment` (dono → active, 30 dias, zera cortes),
  `use_cut` (dono; erro `NO_CUTS_LEFT`), `cancel` (dono qualquer; cliente só o seu `pending`).
- Assinatura `active` com `period_end` no passado = vencida: mostre como "Vencida", sem precisar de job.

## Fluxo
1. Dono cadastra planos e chave Pix no painel. Sem plano ativo → Clube mostra "Planos em breve" (nada inventado).
2. Cliente (logado) escolhe o plano → `subscribe` → tela de pagamento: valor, **chave Pix com botão Copiar**
   (expo-clipboard NÃO está instalado: peça ao Orquestrador se precisar; senão use `Clipboard` do RN Web /
   `Share`), nome do recebedor, instrução "pague no app do seu banco", botão **"Já paguei — avisar a barbearia"**
   que abre o WhatsApp do negócio com mensagem pronta (plano, valor, nome). Status "Aguardando confirmação".
3. Dono vê "Aguardando pagamento" no painel (ao vivo) → **Confirmar pagamento**. Cliente passa a ver
   "Ativo até dd/mm · X de N cortes usados". Dono registra cada corte com **Usar 1 corte**.

## Ampliação do Filipe (02/12, durante a tarefa)
"O próprio dono da barbearia informa o Pix, crie a aba de planos na seleção de cada barbearia."
- A chave Pix é **sempre do negócio**, digitada pelo dono no painel. Nunca uma chave fixa no código; sem chave
  cadastrada → o plano aparece, mas o botão de assinar mostra "Pagamento ainda não configurado".
- **Aba "Planos" na página de cada estabelecimento** (Início/vitrine, ao lado da lista de serviços, como
  Serviços | Planos na Striva). Ela lista os planos ativos **daquele** negócio (o selecionado em Explorar) e
  leva ao mesmo fluxo de assinatura/Pix. Trocar de estabelecimento troca os planos. Isso é do **PENTE**;
  a aba Clube continua mostrando a assinatura do cliente naquele negócio.

## Quem faz o quê
- **PENTE**: `src/lib/clube.ts` (todas as chamadas: listPlans, mySubscription, subscribe, cancelPending,
  e para o painel: allPlans, savePlan, savePix, businessSubscriptions, subscriptionAction) + `app/(tabs)/clube.tsx`
  (lista de planos, pagamento Pix, status). Termine `clube.ts` PRIMEIRO e avise o Navalha.
- **NAVALHA**: aba **Clube** no painel (`app/painel.tsx` + `src/components/painel/Clube.tsx`): planos (criar,
  editar, ativar/desativar), chave Pix + nome do recebedor, lista de assinaturas (pendentes primeiro, ao vivo
  pelo Realtime) com Confirmar pagamento / Usar 1 corte / Cancelar. Use as funções de `src/lib/clube.ts`.

## Pronto =
`npx tsc --noEmit` limpo; fluxo completo testado no web com o negócio `teste-painel` (dono 33 90000-0090,
senha `painel-teste-90`) e uma conta cliente de teste sua — **não** crie planos na Zeca Braun real; capturas
390 px olhadas em `docs/capturas/v5/`; relatório em `docs/relatorios/<nome>.md` com tudo que criou no banco;
avise `maestri ask "App De Barbearia" "<nome> terminou clube relatorio em docs/relatorios/<nome>.md"`.
