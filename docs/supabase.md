# Supabase — Zeca Braun

O app funciona sem conta e sem internet usando AsyncStorage. Nesse modo as reservas existem somente no aparelho: aparelhos diferentes não compartilham disponibilidade.

1. Crie um projeto no painel do Supabase e guarde a senha do banco.
2. Abra SQL Editor, crie uma consulta e execute todo `supabase/schema.sql` uma vez, em um projeto vazio. O script é transacional e não é uma migração para banco existente.
3. Em Project Settings / API, copie a URL e a chave pública anon. Nunca use `service_role` no aplicativo.
4. Crie `.env` na raiz:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=SUA-CHAVE-PUBLICA-ANON
```

5. Reinicie o Expo já em uso. Sem as duas variáveis, o app escolhe o repositório local. Reservas locais não são migradas automaticamente.
6. Confira no SQL Editor `select * from public.units` e `select * from public.services`. `services` deve ter os 17 serviços de `src/data/services.ts` com `price` em reais e `category` (o seed foi gerado desse arquivo; se a tabela mudar, gere de novo), e `barbers` deve começar vazia.

## Contrato

`busy_slots` retorna disponibilidade sem nome ou telefone. `book_appointment` valida janela de hoje até hoje +20, antecedência de 30 minutos, grade de 30 minutos, duração e expediente de cada unidade em São Paulo. Uma trava por unidade serializa reservas concorrentes. A exclusão GiST impede sobreposição por unidade e cadeira; ausência de barbeiros usa uma cadeira virtual. Primeiro disponível é atribuído a um profissional livre quando houver nomes cadastrados.

`my_appointments(phone)` e `cancel_appointment(id, phone)` usam o celular como identificador conforme o escopo v1. O adaptador guarda em memória o telefone retornado por `listByPhone` ou `create` para cancelar; depois de reiniciar, carregue `listByPhone` antes de cancelar. Telefones devem conter apenas dígitos, com formato consistente no aparelho. `listAppointments` contém campos pessoais vazios e serve exclusivamente para disponibilidade.

**Limitação de identidade da v1:** conhecer um telefone permite consultar seus agendamentos e cancelá-los pelas RPCs. RLS impede acesso direto à tabela, mas telefone não é autenticação. Antes de disponibilizar publicamente, substituir essa identificação por Supabase Auth com OTP, vincular reservas a `auth.uid()` e restringir as RPCs. A chave anon pública não impede chamadas externas ou abuso de reservas.

## Alteração dos dados

As tabelas remotas e `src/data/*` devem permanecer sincronizadas. Adicione N unidades com IDs únicos, horário JSON por dia da semana e os mesmos IDs nos dados do app. Cadastre profissionais reais em `barbers` e `BARBERS` com o mesmo `unitId`. Reservas antigas da cadeira virtual bloqueiam o intervalo para todos os profissionais, evitando sobreposição na transição. Não altere a duração de reservas já confirmadas; `ends_at` preserva a duração original.

## Verificação antes de uso remoto

Em projeto de teste, confirme uma reserva futura via app, tente o mesmo horário em dois clientes simultâneos (somente um deve confirmar), tente domingo e início fora da grade (devem falhar), cancele e confirme que o horário volta. Verifique com a chave anon que leitura direta de `appointments` e insert direto falham e que `busy_slots` não inclui dados pessoais. Repita com dois profissionais e com a lista vazia. O SQL não foi executado contra um projeto remoto nesta entrega.
