# Striva · a plataforma inteira (lido em 02/12/2026)

Fontes: `https://strivaapp.com` (site comercial) e `https://agenda.strivaapp.com/unidade-2` (lado do cliente),
abertos num portal do Maestri. O painel do dono fica atrás de login e **não foi visto** (não criei conta).

## O que eles vendem (site comercial)
- Público: barbearias, salões, spas e clínicas, estúdios de tatuagem, lash, nail, sobrancelhas, "outros".
- Recursos anunciados: gestão financeira (entradas, saídas, comissões, DRE) · **agenda inteligente**
  (encaixe, lembretes por WhatsApp, bloqueio de horários) · **clube de assinaturas** (cobrança recorrente) ·
  controle de estoque · fidelização por WhatsApp (boas-vindas, retorno, aniversário) · relatórios
  (retenção, ticket médio, ranking de profissionais) · marketing (cupons, campanhas) · **link de agendamento**
  (página própria para a bio do Instagram) · suporte humano.
- Venda por "diagnóstico" (contato no WhatsApp), com mentoria e cursos. **Preços não aparecem no site.**
- Os números do site (1.500+ negócios, 4,9, +30 %) são deles; não conferidos.

## Lado do cliente (app web Expo)
- Abas: **Início · Agendamentos · Assinatura · Perfil**.
- Página do negócio: logo, nota, aberto/fecha, endereço com distância, "Agendar horário", WhatsApp, rotas;
  abas Serviços (com filtro e "Top 1/2/3") · Planos · Avaliações · Equipe (foto + nome) · Sobre.
- **Login obrigatório para agendar**: "Email ou Telefone" + senha, "Esqueci minha senha", Google.
  Cadastro: nome completo, e-mail, telefone, senha, confirmar senha.

## Hora Marcada v1 (o que fazemos agora) × o resto da Striva (depois)
| Agora (v1) | Depois |
|---|---|
| Vários negócios, cada um com unidades, serviços, equipe e horários | Financeiro, comissões, DRE |
| Página do negócio + agendamento + vários serviços por horário | Estoque |
| Conta do cliente (celular ou e-mail + senha) | Clube com cobrança recorrente (precisa de gateway de pagamento) |
| Painel do negócio: agenda ao vivo, serviços, equipe, horários | Lembretes automáticos por WhatsApp (precisa da API oficial) |
| Contato direto com o estabelecimento | Push com o app fechado (precisa de conta Expo/Firebase) |
| Cadastrar um negócio novo pelo app | Relatórios, cupons, campanhas |
