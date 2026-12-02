-- Hora Marcada · plataforma de agendamento para vários negócios (barbearias, salões, estúdios…).
-- Projeto Supabase "Barbershop Zeca Braun" (jgknsoykexicndmknfoi), sa-east-1. Aplicado em 02/12/2026.
-- Horários sempre em America/Sao_Paulo. Escritas de agendamento só por RPC; leitura por RLS.

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ── Negócios ────────────────────────────────────────────────────────────────
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$'),
  name text not null check (length(trim(name)) between 2 and 80),
  segment text not null default 'barbearia'
    check (segment in ('barbearia','salao','estetica','tatuagem','unhas','cilios','sobrancelhas','outro')),
  about text,
  logo_url text,
  phone text check (phone ~ '^[0-9]{12,13}$'),
  whatsapp text check (whatsapp ~ '^[0-9]{12,13}$'),
  instagram text,
  email text,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  address text not null,
  district text not null default '',
  city text not null,
  cep text not null default '',
  lat double precision,
  lng double precision,
  phone text check (phone ~ '^[0-9]{12,13}$'),
  -- {"0": null | {"open":"08:00","close":"19:00"}, …, "6": …}; 0 = domingo
  hours jsonb not null,
  photo_url text,
  payments text[] not null default '{}',
  rating jsonb, -- {"value":5,"count":145,"source":"Google Maps","checkedAt":"2026-10-28"}
  position integer not null default 0,
  active boolean not null default true
);
create index units_business on public.units(business_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 80),
  description text,
  duration_min integer not null check (duration_min between 5 and 600),
  price numeric(10,2) check (price >= 0), -- null = "Consultar"
  category text,
  top smallint check (top between 1 and 3),
  position integer not null default 0,
  active boolean not null default true
);
create index services_business on public.services(business_id);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  unit_id uuid not null references public.units(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  photo_url text,
  user_id uuid references auth.users(id) on delete set null,
  position integer not null default 0,
  active boolean not null default true
);
create index staff_unit on public.staff(unit_id);

-- ── Pessoas ─────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  phone text not null unique check (phone ~ '^[0-9]{12,13}$'),
  email text,
  created_at timestamptz not null default now()
);

create table public.members (
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('dono','equipe')),
  staff_id uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (business_id, user_id)
);
create index members_user on public.members(user_id);

-- ── Agendamentos ────────────────────────────────────────────────────────────
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  unit_id uuid not null references public.units(id),
  staff_id uuid not null references public.staff(id),
  customer_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  service_ids uuid[] not null check (cardinality(service_ids) between 1 and 10),
  service_names text not null,
  duration_min integer not null,
  price numeric(10,2),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('confirmed','cancelled','done','no_show')),
  cancelled_by text check (cancelled_by in ('cliente','negocio')),
  created_at timestamptz not null default now(),
  occupied tstzrange generated always as (tstzrange(starts_at, ends_at, '[)')) stored,
  check (ends_at > starts_at),
  constraint appointments_no_overlap exclude using gist (staff_id with =, occupied with &&) where (status in ('confirmed','done'))
);
create index appointments_business_time on public.appointments(business_id, starts_at);
create index appointments_customer on public.appointments(customer_id, starts_at);

-- ── Ajudantes ───────────────────────────────────────────────────────────────
create function public.is_member(p_business uuid, p_roles text[] default array['dono','equipe'])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m
                 where m.business_id = p_business and m.user_id = (select auth.uid()) and m.role = any (p_roles))
$$;

create function public.normalize_phone(p text) returns text language sql immutable set search_path = '' as $$
  select case when length(d) in (10, 11) then '55' || d else d end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x
$$;

create function public.appointment_json(a public.appointments) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id, 'businessId', a.business_id, 'unitId', a.unit_id, 'barberId', a.staff_id,
    'serviceId', a.service_ids[1], 'serviceIds', to_jsonb(a.service_ids), 'serviceNames', a.service_names,
    'durationMin', a.duration_min, 'price', a.price,
    'startsAt', a.starts_at, 'endsAt', a.ends_at, 'status', a.status,
    'customerName', a.customer_name, 'customerPhone', a.customer_phone, 'createdAt', a.created_at)
$$;

-- ── RLS ─────────────────────────────────────────────────────────────────────
alter table public.businesses enable row level security;
alter table public.units enable row level security;
alter table public.services enable row level security;
alter table public.staff enable row level security;
alter table public.profiles enable row level security;
alter table public.members enable row level security;
alter table public.appointments enable row level security;

-- vitrine pública
create policy businesses_read on public.businesses for select to anon, authenticated
  using (published or public.is_member(id));
create policy units_read on public.units for select to anon, authenticated using (true);
create policy services_read on public.services for select to anon, authenticated using (true);
create policy staff_read on public.staff for select to anon, authenticated using (true);

-- o dono edita o próprio negócio
create policy businesses_owner_update on public.businesses for update to authenticated
  using (public.is_member(id, array['dono'])) with check (public.is_member(id, array['dono']));
create policy units_owner_write on public.units for all to authenticated
  using (public.is_member(business_id, array['dono'])) with check (public.is_member(business_id, array['dono']));
create policy services_owner_write on public.services for all to authenticated
  using (public.is_member(business_id, array['dono'])) with check (public.is_member(business_id, array['dono']));
create policy staff_owner_write on public.staff for all to authenticated
  using (public.is_member(business_id, array['dono'])) with check (public.is_member(business_id, array['dono']));

create policy profiles_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_own_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy members_read on public.members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_member(business_id, array['dono']));

-- cliente vê os seus; o negócio vê os dele (é isso que alimenta o painel ao vivo)
create policy appointments_read on public.appointments for select to authenticated
  using (customer_id = (select auth.uid()) or public.is_member(business_id));

grant select on public.businesses, public.units, public.services, public.staff to anon, authenticated;
grant update on public.businesses to authenticated;
grant insert, update, delete on public.units, public.services, public.staff to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.members, public.appointments to authenticated;

-- ── Conta: celular + senha ──────────────────────────────────────────────────
-- O e-mail de login é sintético (<celular>@tel.horamarcada.app): o projeto não tem SMS nem SMTP
-- próprio, então a conta nasce confirmada aqui, sem depender de mensagem.
create function public.register_customer(p_name text, p_phone text, p_password text, p_email text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := public.normalize_phone(p_phone);
  v_login text;
  v_id uuid := gen_random_uuid();
begin
  if p_name is null or length(trim(p_name)) < 2 then raise exception 'INVALID_NAME'; end if;
  if v_phone !~ '^55[0-9]{10,11}$' then raise exception 'INVALID_PHONE'; end if;
  if p_password is null or length(p_password) < 6 then raise exception 'WEAK_PASSWORD'; end if;
  if p_email is not null and p_email <> '' and p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'INVALID_EMAIL'; end if;
  v_login := v_phone || '@tel.horamarcada.app';
  if exists (select 1 from public.profiles where phone = v_phone) or exists (select 1 from auth.users where email = v_login) then
    raise exception 'PHONE_TAKEN';
  end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_login,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', trim(p_name)),
    now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', v_login, 'email_verified', true), 'email', now(), now(), now());
  insert into public.profiles (id, name, phone, email) values (v_id, trim(p_name), v_phone, nullif(trim(coalesce(p_email, '')), ''));
  return v_login;
end $$;

-- ── Horários ocupados (sem dados do cliente) ────────────────────────────────
create function public.busy_slots(p_unit uuid, p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'unitId', a.unit_id, 'barberId', a.staff_id,
    'startsAt', a.starts_at, 'endsAt', a.ends_at, 'status', 'confirmed')), '[]'::jsonb)
  from public.appointments a
  where a.unit_id = p_unit and a.status in ('confirmed','done') and a.starts_at < p_to and a.ends_at > p_from
$$;

-- ── Agendar (vários serviços somam tempo e preço; remarcar é atômico) ───────
create function public.book(p_unit uuid, p_service_ids uuid[], p_staff uuid, p_starts_at timestamptz, p_reschedule uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u public.units; p public.profiles; a public.appointments;
  v_uid uuid := auth.uid();
  v_duration integer; v_price numeric; v_names text; v_count integer; v_has_null boolean;
  local_start timestamp; local_now timestamp; h jsonb; opening time; closing time; finish timestamptz;
  chosen uuid;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  select * into p from public.profiles where id = v_uid;
  if not found then raise exception 'PROFILE_MISSING'; end if;
  select * into u from public.units where id = p_unit and active for update; -- serializa a unidade
  if not found then raise exception 'INVALID_UNIT'; end if;

  select count(*), sum(s.duration_min), sum(s.price), bool_or(s.price is null),
         string_agg(s.name, ' + ' order by array_position(p_service_ids, s.id))
    into v_count, v_duration, v_price, v_has_null, v_names
  from public.services s where s.id = any (p_service_ids) and s.business_id = u.business_id and s.active;
  if v_count is null or v_count = 0 or v_count <> cardinality(p_service_ids) then raise exception 'INVALID_SERVICE'; end if;
  if v_has_null then v_price := null; end if;

  local_start := p_starts_at at time zone 'America/Sao_Paulo';
  local_now := now() at time zone 'America/Sao_Paulo';
  h := u.hours -> extract(dow from local_start)::integer::text;
  if h is null or h = 'null'::jsonb then raise exception 'CLOSED'; end if;
  opening := (h ->> 'open')::time; closing := (h ->> 'close')::time;
  finish := p_starts_at + make_interval(mins => v_duration);
  if p_starts_at is null or p_starts_at < now() + interval '30 minutes'
     or local_start::date > local_now::date + 90
     or local_start::time < opening
     or (finish at time zone 'America/Sao_Paulo')::date <> local_start::date
     or (finish at time zone 'America/Sao_Paulo')::time > closing
     or mod(extract(epoch from (local_start - (local_start::date + opening)))::numeric, 1800) <> 0
  then raise exception 'INVALID_TIME'; end if;

  if p_reschedule is not null then
    update public.appointments set status = 'cancelled', cancelled_by = 'cliente'
     where id = p_reschedule and customer_id = v_uid and status = 'confirmed';
    if not found then raise exception 'APPOINTMENT_NOT_FOUND'; end if;
  end if;

  if p_staff is not null then
    if not exists (select 1 from public.staff where id = p_staff and unit_id = p_unit and active) then raise exception 'INVALID_BARBER'; end if;
    chosen := p_staff;
  else
    select s.id into chosen from public.staff s
     where s.unit_id = p_unit and s.active
       and not exists (select 1 from public.appointments x where x.staff_id = s.id and x.status in ('confirmed','done')
                        and x.occupied && tstzrange(p_starts_at, finish, '[)'))
     order by s.position, s.name limit 1;
    if chosen is null then raise exception 'SLOT_TAKEN'; end if;
  end if;

  begin
    insert into public.appointments (business_id, unit_id, staff_id, customer_id, customer_name, customer_phone,
      service_ids, service_names, duration_min, price, starts_at, ends_at)
    values (u.business_id, p_unit, chosen, v_uid, p.name, p.phone,
      p_service_ids, v_names, v_duration, v_price, p_starts_at, finish)
    returning * into a;
  exception when exclusion_violation then raise exception 'SLOT_TAKEN';
  end;
  return public.appointment_json(a);
end $$;

-- ── Cancelar / mudar status ─────────────────────────────────────────────────
create function public.cancel_appointment(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.appointments;
begin
  select * into a from public.appointments where id = p_id;
  if not found then raise exception 'APPOINTMENT_NOT_FOUND'; end if;
  if a.customer_id = auth.uid() then
    update public.appointments set status = 'cancelled', cancelled_by = 'cliente' where id = p_id and status = 'confirmed';
  elsif public.is_member(a.business_id) then
    update public.appointments set status = 'cancelled', cancelled_by = 'negocio' where id = p_id and status = 'confirmed';
  else
    raise exception 'APPOINTMENT_NOT_FOUND';
  end if;
end $$;

create function public.set_appointment_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.appointments;
begin
  if p_status not in ('confirmed','done','no_show') then raise exception 'INVALID_STATUS'; end if;
  select * into a from public.appointments where id = p_id;
  if not found or not public.is_member(a.business_id) then raise exception 'APPOINTMENT_NOT_FOUND'; end if;
  update public.appointments set status = p_status where id = p_id and status <> 'cancelled';
end $$;

-- ── Abrir um negócio pelo app ───────────────────────────────────────────────
create function public.create_business(p_name text, p_segment text, p_phone text, p_unit_name text,
  p_address text, p_district text, p_city text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); p public.profiles;
  v_base text; v_slug text; v_n integer := 1;
  b uuid; un uuid; st uuid;
begin
  if v_uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  select * into p from public.profiles where id = v_uid;
  if not found then raise exception 'PROFILE_MISSING'; end if;
  if p_name is null or length(trim(p_name)) < 2 then raise exception 'INVALID_NAME'; end if;
  if p_address is null or length(trim(p_address)) < 3 or p_city is null or length(trim(p_city)) < 2 then raise exception 'INVALID_ADDRESS'; end if;
  v_base := trim(both '-' from regexp_replace(lower(extensions.unaccent(trim(p_name))), '[^a-z0-9]+', '-', 'g'));
  if length(v_base) < 3 then v_base := 'negocio-' || v_base; end if;
  v_base := left(v_base, 34);
  v_slug := v_base;
  while exists (select 1 from public.businesses where slug = v_slug) loop
    v_n := v_n + 1; v_slug := v_base || '-' || v_n;
  end loop;
  insert into public.businesses (slug, name, segment, phone, whatsapp)
  values (v_slug, trim(p_name), coalesce(nullif(p_segment, ''), 'outro'),
          nullif(public.normalize_phone(p_phone), ''), nullif(public.normalize_phone(p_phone), ''))
  returning id into b;
  insert into public.units (business_id, name, address, district, city, phone, hours)
  values (b, coalesce(nullif(trim(p_unit_name), ''), 'Principal'), trim(p_address), coalesce(trim(p_district), ''), trim(p_city),
          nullif(public.normalize_phone(p_phone), ''),
          '{"0":null,"1":{"open":"09:00","close":"18:00"},"2":{"open":"09:00","close":"18:00"},"3":{"open":"09:00","close":"18:00"},"4":{"open":"09:00","close":"18:00"},"5":{"open":"09:00","close":"18:00"},"6":{"open":"09:00","close":"13:00"}}')
  returning id into un;
  insert into public.staff (business_id, unit_id, name, user_id) values (b, un, split_part(p.name, ' ', 1), v_uid) returning id into st;
  insert into public.members (business_id, user_id, role, staff_id) values (b, v_uid, 'dono', st);
  return jsonb_build_object('id', b, 'slug', v_slug);
end $$;

-- O dono liga a conta de alguém da equipe (pelo celular cadastrado) a um profissional.
create function public.add_member(p_business uuid, p_phone text, p_staff uuid, p_role text default 'equipe')
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not public.is_member(p_business, array['dono']) then raise exception 'FORBIDDEN'; end if;
  if p_role not in ('dono','equipe') then raise exception 'INVALID_ROLE'; end if;
  select id into v_user from public.profiles where phone = public.normalize_phone(p_phone);
  if v_user is null then raise exception 'USER_NOT_FOUND'; end if;
  if p_staff is not null and not exists (select 1 from public.staff where id = p_staff and business_id = p_business) then raise exception 'INVALID_BARBER'; end if;
  insert into public.members (business_id, user_id, role, staff_id) values (p_business, v_user, p_role, p_staff)
  on conflict (business_id, user_id) do update set role = excluded.role, staff_id = excluded.staff_id;
  if p_staff is not null then update public.staff set user_id = v_user where id = p_staff; end if;
end $$;

revoke all on function public.is_member(uuid, text[]) from public;
revoke all on function public.appointment_json(public.appointments) from public, anon, authenticated;
revoke all on function public.register_customer(text, text, text, text) from public;
revoke all on function public.busy_slots(uuid, timestamptz, timestamptz) from public;
revoke all on function public.book(uuid, uuid[], uuid, timestamptz, uuid) from public;
revoke all on function public.cancel_appointment(uuid) from public;
revoke all on function public.set_appointment_status(uuid, text) from public;
revoke all on function public.create_business(text, text, text, text, text, text, text) from public;
revoke all on function public.add_member(uuid, text, uuid, text) from public;
grant execute on function public.is_member(uuid, text[]) to anon, authenticated;
grant execute on function public.register_customer(text, text, text, text), public.busy_slots(uuid, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.book(uuid, uuid[], uuid, timestamptz, uuid), public.cancel_appointment(uuid),
  public.set_appointment_status(uuid, text), public.create_business(text, text, text, text, text, text, text),
  public.add_member(uuid, text, uuid, text) to authenticated;
-- O Supabase dá EXECUTE ao anon direto (não via public): fechar as que exigem conta.
-- Migração "plataforma_v1_revoke_anon", 02/12/2026.
revoke execute on function public.book(uuid, uuid[], uuid, timestamptz, uuid),
  public.cancel_appointment(uuid), public.set_appointment_status(uuid, text),
  public.create_business(text, text, text, text, text, text, text),
  public.add_member(uuid, text, uuid, text) from anon;

-- painel ao vivo
alter publication supabase_realtime add table public.appointments;

-- ── Fotos ───────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public) values ('midia', 'midia', true) on conflict (id) do nothing;
create policy midia_owner_write on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and public.is_member(((storage.foldername(name))[1])::uuid, array['dono']));
create policy midia_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'midia' and public.is_member(((storage.foldername(name))[1])::uuid, array['dono']));
