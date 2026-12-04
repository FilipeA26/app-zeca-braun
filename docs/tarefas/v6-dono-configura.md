# v6 · O dono configura tudo (02/12/2026)

Pedido do Filipe: "vamos dar o acesso para o dono da Zeca conseguir configurar as informações, trocar as
imagens que aparecem no topo da página também etc., e ele ter acesso à agenda dos clientes que estão
realizando agendamento na loja dele". E: "deixe cada usuário criar apenas 1" negócio.
Regras de sempre: `AGENTS-BRIEF.md`, `docs/tarefas/v4-plataforma.md`. Dúvida → `maestri ask "App De Barbearia"`.

## Já feito pelo Orquestrador (não mexer em SQL)
- Migração `um_negocio_por_usuario`: índice único (1 negócio por dono) e `create_business` agora levanta
  **`ALREADY_OWNER`** se a conta já é dona de um negócio.
- `expo-image-picker ~58.0.10` instalado (está no package.json). Bucket público **`midia`** já existe; o dono
  pode **inserir e atualizar** arquivos em `midia/<business_id>/...` (políticas `midia_owner_write/update`).
  URL pública: `supabase.storage.from('midia').getPublicUrl(path)`.
- Na Zeca existe o **Plano Teste** (R$ 150, 3 cortes) pedido pelo Filipe. Não apagar.
- Fotos do topo da vitrine = `units.photo_url` (uma por unidade); logo = `businesses.logo_url`.
  Dono já tem RLS para atualizar `businesses` e `units` do próprio negócio (confirme; se faltar, peça ao Orquestrador).

## NAVALHA — painel (`src/components/painel/Settings.tsx` e afins)
1. **Fotos**: para cada unidade, mostrar a foto atual do topo + "Trocar foto" (expo-image-picker, galeria,
   recorte 4:5 ou livre, qualidade ~0.8) → upload em `midia/<business_id>/unidades/<unit_id>-<timestamp>.jpg`
   → grava `units.photo_url`. Mesmo esquema para a **logo** (`midia/<business_id>/logo-<ts>.jpg` → `logo_url`).
   Tem de funcionar no web (portal) e no Android. Mostrar progresso e erro claro.
2. **Dados da unidade**: endereço, bairro, cidade, telefone e formas de pagamento editáveis (além do que já há).
3. **Agenda**: confira que a aba Agenda mostra os agendamentos de **todos os clientes** do negócio, ao vivo,
   com nome e telefone do cliente, serviço, profissional e horário, filtrando por dia e unidade. Se faltar algo, complete.
4. A vitrine (Início) precisa refletir a foto nova sem reinstalar (pull/reload ou Realtime; o que for simples).

## PENTE — cliente / cadastro
1. `app/novo-negocio.tsx`: tratar `ALREADY_OWNER` ("Sua conta já tem um negócio cadastrado") e, se a conta já
   é dona, nem mostrar o formulário: mostrar "Abrir meu painel".
2. Perfil e onde mais houver "Cadastrar meu negócio": para quem já é dono, trocar por **"Meu painel"**.
3. Revisar o QA da vitrine com foto trocada (ajude o Navalha no teste da foto).

## Pronto =
`npx tsc --noEmit` limpo; testado no web com `teste-painel` (dono 33 90000-0090 / `painel-teste-90`).
**Não** trocar fotos nem dados da Zeca Braun real. Capturas 390 px olhadas em `docs/capturas/v6/`; relatório em
`docs/relatorios/<nome>.md` com tudo que criou no banco/Storage; avise
`maestri ask "App De Barbearia" "<nome> terminou v6 relatorio em docs/relatorios/<nome>.md"`.
