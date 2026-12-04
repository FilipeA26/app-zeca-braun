# v8 · Barber Shop: a plataforma inteira, como a Striva (04/12/2026)

**Substitui a v7** (a v7 não chegou a ser feita; o que ela pedia está aqui dentro).

Pedido do Filipe: "coloque o nome do app de Barber Shop e coloque uma logo de barbearia, verifique todas as
abas do Striva e como ele funciona e então crie no nosso app. O nosso app vai ser um app para barbeiros e donos
de salão criarem suas páginas para agendar e visualizar os agendamentos; eles podem colocar as chaves Pix para
receber os pagamentos; os usuários navegam por qualquer barbearia e agendam online sem precisar mandar mensagem
no WhatsApp da loja. Ainda podem enviar mensagem à loja ou ligar, mas tem o agendamento pelo app."

Regras de sempre: `AGENTS-BRIEF.md`. **Copiar o jeito de usar, nunca a aparência** (paleta violeta de
`src/theme.ts`, Instrument Serif nos títulos, Manrope, curvas de `src/motion.ts`, reduzir movimento respeitado).
Dúvida → `maestri ask "App De Barbearia"`. **Portal Striva = conta real do Filipe: só olhar**, nunca agendar,
assinar, avaliar, favoritar ou editar. Não mexer nos dados reais da Zeca Braun. Não criar SQL (já feito).

## Já feito pelo Orquestrador
- Nome **Barber Shop** e logo (poste de barbeiro violeta) em `assets/marca/app/` (`icon.png`, `splash-icon.png`,
  `favicon.png`, ícone adaptativo). Use `assets/marca/app/icon.png` como marca no topo do Início.
- Migração `avaliacoes_favoritos`:
  - `reviews` (business_id, unit_id, appointment_id único, customer_id, customer_name = primeiro nome, stars 1–5,
    tags text[], comment ≤ 500, created_at). Leitura pública. Grava **só** pela RPC
    `review(p_appointment uuid, p_stars int, p_tags text[], p_comment text) → uuid`; erros `LOGIN_REQUIRED`,
    `NOT_YOUR_APPOINTMENT`, `NOT_FINISHED` (precisa estar confirmado e já terminado), `INVALID_STARS`,
    `ALREADY_REVIEWED`. O cliente pode apagar a própria (`delete` direto).
  - View `business_ratings` (business_id, rating numeric 1 casa, reviews int). Sem avaliação → não aparece:
    mostre "Sem avaliações ainda", **nunca** nota inventada.
  - `favorites` (user_id default auth.uid(), business_id, created_at; PK dupla). RLS: cada um só os seus;
    `insert {business_id}` / `delete` direto.
  - Da v7: `profiles.photo_url`; Storage `midia` aceita o cliente em `<user_id>/...`.

## Como a Striva funciona (capturas em `docs/referencias/striva/`)
- **Marketplace** (abas de baixo: Início · Buscar · Favoritos · Agendamentos · Perfil):
  Início = busca, categorias (Barbearia, Salão…), lista de estabelecimentos com foto, logo, nota e "Aberto até 19h",
  filtros "Aberto agora", "Com assinatura", "Melhor avaliados"; coração para favoritar. Buscar = busca + filtros.
  Favoritos = os favoritados (vazio com convite). (`Marketplace.png`, `Buscar.png`, `Favoritos.png`)
- **Página do estabelecimento** (`Inicio.png`, `Avaliacoes.png`, `Sobre.png`): voltar, compartilhar, favoritar;
  logo, nome, nota, "Aberto · até 20h", endereço; **Agendar horário** + WhatsApp + Ver local; abas
  Serviços · Planos · Avaliações · Equipe · Sobre. Avaliações = estrelas + etiquetas (Corte, Pontualidade,
  Atendimento, Ambiente, Preço) + comentário. Sobre = horário por dia + endereço + abrir no mapa.
- **Agendamentos**: Próximos (n) | Passados (n). **Assinatura/Perfil**: "Olá, nome", foto, Editar perfil, plano ativo.
- O nosso **já tem** a página do estabelecimento com as 5 abas, o agendar em 4 passos, Clube/Pix, painel do dono.
  O que falta é o **nível marketplace**: hoje o app abre direto na Zeca (`DEFAULT_SLUG`).

## PENTE — navegação de plataforma, Início, Buscar, Favoritos, Agendamentos
1. Abas de baixo: **Início · Buscar · Favoritos · Agendamentos · Perfil** (a aba Clube sai; a assinatura vai
   para o Perfil, parte do Navalha, e continua na aba Planos de cada página).
2. **Início** (`app/(tabs)/index.tsx`): marca Barber Shop (logo + nome), saudação se logado, busca que leva ao
   Buscar, categorias pelos `segment` que existem no banco (não invente categoria vazia), "Seus favoritos"
   (se houver), "Seu próximo horário" (se houver) e a lista dos estabelecimentos publicados em cartões com
   foto da unidade, logo, nome, cidade, nota real (`business_ratings`) e aberto/fechado calculado de `units.hours`.
   Bloco "Tem uma barbearia? Crie sua página grátis" → `/novo-negocio` (ou "Meu painel" se já é dono).
3. **Página do estabelecimento** vira rota própria `app/negocio/[slug].tsx` (mova a vitrine atual para lá, sem
   perder nada: abas, barra flutuante, agendar em passos, contato WhatsApp/ligar). Ao entrar, ajuste o negócio
   atual no `BusinessContext` para o agendar continuar funcionando. Topo com voltar, **compartilhar** (Share com
   link/nome) e **coração** (favorites; sem login → leva ao entrar). A aba Avaliações usa o componente do
   Navalha (`src/components/vitrine/Reviews.tsx`) assim que ele avisar; até lá mantenha a atual.
   `app/explorar.tsx` vira redundante: redirecione para Buscar.
4. **Buscar** (`app/(tabs)/buscar.tsx`): campo de busca por nome/cidade, filtros Aberto agora · Com assinatura
   (tem plano ativo) · Melhor avaliados, lista igual à do Início.
5. **Favoritos** (`app/(tabs)/favoritos.tsx`): lista dos favoritados; sem login ou vazio → convite claro.
6. **Agendamentos** (`app/(tabs)/agenda.tsx`, da v7): abas **Próximos (n) | Passados (n)** de **todos** os
   negócios (mostrar o nome do negócio no cartão), "Agendar de novo", cancelar como hoje; em Passados confirmados
   e terminados sem avaliação → botão **Avaliar** (abre a avaliação do Navalha).
7. Deep link `zecabraun://negocio/<slug>` continua funcionando pela rota nova.

## NAVALHA — Perfil, Assinaturas, Avaliações
1. **Perfil** (`app/(tabs)/perfil.tsx`, da v7): "Olá, <primeiro nome>", avatar (iniciais sem foto) com trocar foto
   (expo-image-picker → `midia/<user_id>/avatar-<ts>.<ext>` → `profiles.photo_url`), **Editar perfil** (nome,
   e-mail opcional; celular só leitura), **Minhas assinaturas** (todas, de todos os negócios, com estado:
   aguardando Pix / ativo até dd/mm com x de N cortes / vencido; tocar abre a aba Planos do negócio),
   "Seu negócio → Meu painel" ou "Cadastrar minha barbearia", ajuda, "Sair" no fim.
   Acrescente em `src/lib/clube.ts` `mySubscriptions()` (todas do cliente) sem quebrar o que existe.
2. **Avaliações** (`src/lib/reviews.ts` + `src/components/vitrine/Reviews.tsx`): nota média e contagem reais,
   lista das avaliações (primeiro nome, estrelas, etiquetas, comentário, data); se o cliente logado tem
   atendimento terminado sem avaliação naquele negócio → formulário (estrelas, etiquetas Corte, Pontualidade,
   Atendimento, Ambiente, Preço, comentário opcional) → RPC `review`; erros com mensagem humana. Exporte também
   um `ReviewSheet`/tela `app/avaliar.tsx?appointment=<id>` para o botão Avaliar do Pente. Avise o Pente quando
   o componente estiver pronto.
3. **Painel do dono**: aba/bloco Avaliações com as avaliações recebidas e a média; e um **"Link da sua página"**
   com copiar/compartilhar (o dono divulga a página dele).

## Pronto =
`npx tsc --noEmit` limpo; testado no web com Teste Dono (33 90000-0090 / `painel-teste-90`) e conta de teste
sua; para avaliar, use um agendamento de teste **no teste-painel** (peça ao Orquestrador para publicá-lo ou
para criar um atendimento terminado, se precisar) e apague o que criar; capturas 390 px **olhadas** em
`docs/capturas/v8/`; relatório em `docs/relatorios/<nome>.md` com tudo que criou no banco;
avise `maestri ask "App De Barbearia" "<nome> terminou v8"`.
