-- Execute no SQL Editor do Supabase. Horários sempre em America/Sao_Paulo.
begin;
create extension if not exists btree_gist;
create table public.units (
 id text primary key, name text not null, address text not null,
 district text not null, city text not null, cep text not null,
 lat double precision not null, lng double precision not null, phone text not null,
 hours jsonb not null
);
create table public.services (
 id text primary key, name text not null, duration_min integer not null check(duration_min > 0), price numeric check(price >= 0),
 category text check(category in ('corte','barba','combo','quimica','cuidados'))
);
create table public.barbers (
 id text primary key, unit_id text not null references public.units(id), name text not null,
 unique(unit_id,id)
);
create table public.appointments (
 id uuid primary key default gen_random_uuid(), unit_id text not null references public.units(id),
 service_id text not null references public.services(id), barber_id text,
 starts_at timestamptz not null, ends_at timestamptz not null,
 customer_name text not null, customer_phone text not null,
 status text not null default 'confirmed' check(status in ('confirmed','cancelled')),
 created_at timestamptz not null default now(),
 occupied tstzrange generated always as (tstzrange(starts_at,ends_at,'[)')) stored,
 check(ends_at > starts_at), check(customer_phone ~ '^[0-9]{10,13}$'),
 foreign key(unit_id,barber_id) references public.barbers(unit_id,id),
 exclude using gist (unit_id with =, (coalesce(barber_id,'')) with =, occupied with &&) where(status='confirmed')
);
create index appointments_phone on public.appointments(customer_phone);
alter table public.units enable row level security;
alter table public.services enable row level security;
alter table public.barbers enable row level security;
alter table public.appointments enable row level security;
create policy units_read on public.units for select to anon,authenticated using(true);
create policy services_read on public.services for select to anon,authenticated using(true);
create policy barbers_read on public.barbers for select to anon,authenticated using(true);
revoke all on public.appointments from anon,authenticated;
grant select on public.units,public.services,public.barbers to anon,authenticated;

create function public.appointment_json(a public.appointments) returns jsonb
language sql immutable set search_path = '' as $$
 select jsonb_build_object('id',a.id,'unitId',a.unit_id,'serviceId',a.service_id,'barberId',a.barber_id,
 'startsAt',a.starts_at,'endsAt',a.ends_at,'customerName',a.customer_name,'customerPhone',a.customer_phone,'status',a.status,'createdAt',a.created_at)
$$;

create function public.busy_slots(p_unit_id text,p_from timestamptz,p_to timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'unitId',a.unit_id,'serviceId',a.service_id,
 'barberId',a.barber_id,'startsAt',a.starts_at,'endsAt',a.ends_at,'status',a.status,
 'customerName','','customerPhone','','createdAt',a.created_at)),'[]'::jsonb)
 from public.appointments a where a.unit_id=p_unit_id and a.status='confirmed'
 and a.starts_at < p_to and a.ends_at > p_from
$$;

create function public.book_appointment(p_unit_id text,p_service_id text,p_barber_id text,p_starts_at timestamptz,p_name text,p_phone text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 u public.units; s public.services; a public.appointments;
 local_start timestamp; local_now timestamp; h jsonb; opening time; closing time;
 finish timestamptz; chosen text;
begin
 -- Serializa reservas da unidade, inclusive a cadeira virtual sem profissional.
 select * into u from public.units where id=p_unit_id for update;
 if not found then raise exception 'INVALID_UNIT'; end if;
 select * into s from public.services where id=p_service_id;
 if not found then raise exception 'INVALID_SERVICE'; end if;
 if p_name is null or length(trim(p_name))=0 or p_phone is null or p_phone !~ '^[0-9]{10,13}$' then raise exception 'INVALID_CUSTOMER'; end if;
 local_start := p_starts_at at time zone 'America/Sao_Paulo';
 local_now := now() at time zone 'America/Sao_Paulo';
 h := u.hours -> extract(dow from local_start)::integer::text;
 if h is null or h='null'::jsonb then raise exception 'CLOSED'; end if;
 opening := (h->>'open')::time; closing := (h->>'close')::time;
 finish := p_starts_at + make_interval(mins=>s.duration_min);
 if p_starts_at is null or p_starts_at < now()+interval '30 minutes'
 or local_start::date < local_now::date or local_start::date > local_now::date+20
 or local_start::time < opening or (finish at time zone 'America/Sao_Paulo')::date <> local_start::date
 or (finish at time zone 'America/Sao_Paulo')::time > closing
 or mod(extract(epoch from (local_start-(local_start::date+opening)))::numeric,1800) <> 0
 then raise exception 'INVALID_TIME'; end if;
 if p_barber_id is not null then
   if not exists(select 1 from public.barbers where id=p_barber_id and unit_id=p_unit_id) then raise exception 'INVALID_BARBER'; end if;
   chosen := p_barber_id;
 elsif exists(select 1 from public.barbers where unit_id=p_unit_id) then
   select b.id into chosen from public.barbers b where b.unit_id=p_unit_id
   and not exists(select 1 from public.appointments x where x.unit_id=p_unit_id
     and x.barber_id=b.id and x.status='confirmed' and x.occupied && tstzrange(p_starts_at,finish,'[)'))
   order by b.id limit 1;
   if chosen is null then raise exception 'SLOT_TAKEN'; end if;
 end if;
 -- Reservas legadas da cadeira virtual continuam a bloquear após cadastrar barbeiros.
 if exists(select 1 from public.appointments x where x.unit_id=p_unit_id and x.status='confirmed'
 and (x.barber_id=chosen or x.barber_id is null) and x.occupied && tstzrange(p_starts_at,finish,'[)')) then raise exception 'SLOT_TAKEN'; end if;
 insert into public.appointments(unit_id,service_id,barber_id,starts_at,ends_at,customer_name,customer_phone)
 values(p_unit_id,p_service_id,chosen,p_starts_at,finish,trim(p_name),p_phone) returning * into a;
 return public.appointment_json(a);
end $$;

create function public.my_appointments(p_phone text) returns jsonb
language sql stable security definer set search_path = '' as $$
 select coalesce(jsonb_agg(public.appointment_json(a) order by a.starts_at),'[]'::jsonb)
 from public.appointments a where a.customer_phone=p_phone and p_phone ~ '^[0-9]{10,13}$'
$$;
create function public.cancel_appointment(p_id uuid,p_phone text) returns void
language plpgsql security definer set search_path = '' as $$
begin
 update public.appointments set status='cancelled' where id=p_id and customer_phone=p_phone;
 if not found then raise exception 'APPOINTMENT_NOT_FOUND'; end if;
end $$;
revoke all on function public.appointment_json(public.appointments) from public,anon,authenticated;
revoke all on function public.busy_slots(text,timestamptz,timestamptz) from public;
revoke all on function public.book_appointment(text,text,text,timestamptz,text,text) from public;
revoke all on function public.my_appointments(text) from public;
revoke all on function public.cancel_appointment(uuid,text) from public;
grant execute on function public.busy_slots(text,timestamptz,timestamptz),public.book_appointment(text,text,text,timestamptz,text,text),public.my_appointments(text),public.cancel_appointment(uuid,text) to anon,authenticated;

insert into public.units values ('cidade-alta','Cidade Alta','R. Marcelo Guedes, 93 - Lj A','Cidade Alta','Teófilo Otoni - MG','39800-109',-17.8610144,-41.5130459,'5533999315092',
 '{"0":null,"1":{"open":"08:00","close":"19:00"},"2":{"open":"08:00","close":"19:00"},"3":{"open":"08:00","close":"19:00"},"4":{"open":"08:00","close":"19:00"},"5":{"open":"08:00","close":"19:00"},"6":{"open":"08:00","close":"16:00"}}');
-- Gerado de src/data/services.ts (preços da tabela do Filipe, 29/10/2026; durações estimadas).
insert into public.services(id,name,duration_min,price,category) values
 ('corte-social','Corte social',30,40,'corte'),
 ('corte-degrade','Corte degradê',30,40,'corte'),
 ('pezinho','Pezinho',30,10,'corte'),
 ('barba','Barba',30,35,'barba'),
 ('frisar-barba','Frisar barba',30,35,'barba'),
 ('sobrancelha','Sobrancelha',30,10,'barba'),
 ('corte-barba','Corte e barba',60,75,'combo'),
 ('corte-barba-sobrancelha','Corte, barba e sobrancelha',60,80,'combo'),
 ('corte-degrade-sobrancelha','Corte degradê e sobrancelha',60,50,'combo'),
 ('corte-social-sobrancelha','Corte social e sobrancelha',60,50,'combo'),
 ('corte-pigmentacao','Corte e pigmentação',60,70,'combo'),
 ('pigmentacao','Pigmentação',30,30,'quimica'),
 ('luzes-corte','Luzes com corte',120,120,'quimica'),
 ('nevou-corte','Nevou com corte',120,150,'quimica'),
 ('reflexo-corte','Reflexo com corte',120,150,'quimica'),
 ('relaxamento','Relaxamento capilar',60,40,'cuidados'),
 ('hidratacao','Hidratação',30,10,'cuidados');
-- Nenhum barbeiro fictício: a RPC usa uma cadeira virtual até cadastrar os nomes.
commit;
