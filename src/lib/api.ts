import { supabase } from './supabase';
import type { Appointment, AppointmentStatus, Barber, Business, Segment, Service, ServiceCategory, Unit, WeekHours } from './types';

/** Tudo que a vitrine de um estabelecimento precisa. */
export interface BusinessData { business: Business; units: Unit[]; services: Service[]; barbers: Barber[] }

type Row = Record<string, any>;

const toUnit = (u: Row): Unit => ({
  id: u.id, name: u.name, address: u.address, district: u.district ?? '', city: u.city, cep: u.cep ?? '',
  lat: u.lat ?? undefined, lng: u.lng ?? undefined, phone: u.phone ?? '', hours: u.hours as WeekHours,
  photo: u.photo_url ?? undefined, rating: u.rating ?? undefined, payments: u.payments ?? [],
});
const toService = (s: Row): Service => ({
  id: s.id, name: s.name, durationMin: s.duration_min, price: s.price === null ? null : Number(s.price),
  category: (s.category ?? undefined) as ServiceCategory | undefined, description: s.description ?? undefined, top: s.top ?? undefined,
});
const toBusiness = (b: Row): Business => ({
  id: b.id, slug: b.slug, name: b.name, segment: b.segment as Segment, about: b.about ?? undefined, logo: b.logo_url ?? undefined,
  phone: b.phone ?? undefined, whatsapp: b.whatsapp ?? undefined, instagram: b.instagram ?? undefined, email: b.email ?? undefined,
});
function serviceNames(value: unknown): string | undefined {
  if (Array.isArray(value)) return value.join(' + ');
  if (typeof value !== 'string') return undefined;
  if (!value.startsWith('{') || !value.endsWith('}')) return value;
  const names = Array.from(value.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g));
  return names.map(match => (match[1] ?? match[2]).replace(/\\(.)/g, '$1')).join(' + ');
}

const toAppointment = (a: Row): Appointment => ({
  id: a.id, businessId: a.business_id, unitId: a.unit_id, barberId: a.staff_id, serviceId: a.service_ids?.[0], serviceIds: a.service_ids,
  serviceNames: serviceNames(a.service_names), durationMin: a.duration_min, price: a.price === null ? null : Number(a.price),
  startsAt: a.starts_at, endsAt: a.ends_at, arrivedAt: a.arrived_at ?? undefined, status: a.status, customerName: a.customer_name, customerPhone: a.customer_phone, customerId: a.customer_id ?? undefined, createdAt: a.created_at,
  businessName: a.businesses?.name, businessSlug: a.businesses?.slug, unitName: a.units?.name, unitAddress: a.units?.address, barberName: a.staff?.name,
  unitDistrict: a.units?.district, unitCity: a.units?.city, unitLat: a.units?.lat ?? undefined, unitLng: a.units?.lng ?? undefined,
  contactPhone: a.businesses?.whatsapp ?? a.units?.phone ?? undefined,
});
/** O RPC devolve camelCase (appointment_json). */
const fromJson = (a: Row): Appointment => ({ ...a, serviceNames: serviceNames(a.serviceNames), price: a.price === null || a.price === undefined ? null : Number(a.price) } as Appointment);

function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message);
}

/** Mensagem para a pessoa, a partir do código que o banco levanta. */
export function errorMessage(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  const known: Record<string, string> = {
    STOCK_INSUFFICIENT: 'A quantidade supera o estoque atual. Atualize os dados e tente novamente.',
    SLOT_TAKEN: 'Esse horário acabou de ser reservado. Escolha outro.',
    INVALID_TIME: 'Esse horário não está mais disponível. Escolha outro.',
    CLOSED: 'O estabelecimento está fechado nesse dia.',
    LOGIN_REQUIRED: 'Entre na sua conta para continuar.',
    PHONE_TAKEN: 'Já existe uma conta com esse celular. Use "Entrar".',
    INVALID_PHONE: 'Confira o celular com DDD.',
    INVALID_NAME: 'Escreva seu nome.',
    WEAK_PASSWORD: 'A senha precisa ter pelo menos 6 caracteres.',
    INVALID_EMAIL: 'Confira o e-mail.',
    'Invalid login credentials': 'Celular ou senha incorretos.',
    USER_NOT_FOUND: 'Não há conta com esse celular. A pessoa precisa criar a conta no app primeiro.',
    INVALID_ADDRESS: 'Preencha o endereço e a cidade.',
    APPOINTMENT_NOT_FOUND: 'Agendamento não encontrado.',
  };
  const hit = Object.keys(known).find(k => m.includes(k));
  if (hit) return known[hit];
  if (/fetch|network|Failed to fetch/i.test(m)) return 'Sem conexão. Verifique a internet e tente de novo.';
  return 'Algo deu errado. Tente de novo.';
}

/** Celular digitado → 55 + DDD + número; e o e-mail interno da conta. */
export const fullPhone = (digits: string) => { const d = digits.replace(/\D/g, ''); return d.length === 10 || d.length === 11 ? `55${d}` : d; };
export const loginEmail = (digits: string) => `${fullPhone(digits)}@tel.horamarcada.app`;

export const api = {
  async listBusinesses() {
    const { data, error } = await supabase.from('businesses')
      .select('*, units(*), plans(active)').eq('published', true).order('name');
    fail(error);
    const ids = (data ?? []).map(b => b.id);
    const ratings = await api.businessRatings(ids);
    return (data ?? []).map(b => ({
      ...toBusiness(b),
      units: (b.units ?? []).filter((u: Row) => u.active).sort((a: Row, b: Row) => a.position - b.position).map(toUnit) as Unit[],
      hasPlan: (b.plans ?? []).some((p: { active: boolean }) => p.active),
      rating: ratings.get(b.id),
    }));
  },

  async businessRatings(ids: string[]) {
    if (!ids.length) return new Map<string, { rating: number; reviews: number }>();
    const { data, error } = await supabase.from('business_ratings').select('business_id, rating, reviews').in('business_id', ids);
    fail(error);
    return new Map((data ?? []).map(r => [r.business_id as string, { rating: Number(r.rating), reviews: Number(r.reviews) }]));
  },

  async loadBusiness(slug: string): Promise<BusinessData> {
    const { data, error } = await supabase.from('businesses')
      .select('*, units(*), services(*), staff(*)').eq('slug', slug).single();
    fail(error);
    const units = [...data.units].filter((u: Row) => u.active).sort((a: Row, b: Row) => a.position - b.position).map(toUnit);
    const services = [...data.services].filter((s: Row) => s.active).sort((a: Row, b: Row) => a.position - b.position).map(toService);
    const barbers = [...data.staff].filter((s: Row) => s.active).sort((a: Row, b: Row) => a.position - b.position)
      .map((s: Row): Barber => ({ id: s.id, name: s.name, unitId: s.unit_id, photo: s.photo_url ?? undefined }));
    return { business: toBusiness(data), units, services, barbers };
  },

  /** Horários ocupados de uma unidade (sem dados de cliente). */
  async busy(unitId: string, fromISO: string, toISO: string): Promise<Appointment[]> {
    const { data, error } = await supabase.rpc('busy_slots', { p_unit: unitId, p_from: fromISO, p_to: toISO });
    fail(error);
    return (data as Row[]).map(a => ({ ...a, serviceId: '', customerName: '', customerPhone: '', createdAt: '' }) as Appointment);
  },

  async book(input: { unitId: string; serviceIds: string[]; barberId: string | null; startsAt: string; rescheduleId?: string | null }): Promise<Appointment> {
    const { data, error } = await supabase.rpc('book', {
      p_unit: input.unitId, p_service_ids: input.serviceIds, p_staff: input.barberId, p_starts_at: input.startsAt, p_reschedule: input.rescheduleId ?? null,
    });
    fail(error);
    return fromJson(data as Row);
  },

  /** Horários da pessoa logada, em todos os estabelecimentos. */
  async mine(): Promise<Appointment[]> {
    const { data: auth } = await supabase.auth.getSession();
    const uid = auth.session?.user.id;
    if (!uid) return [];
    const { data, error } = await supabase.from('appointments')
      .select('*, businesses(name, slug, whatsapp), units(name, address, district, city, lat, lng, phone), staff(name)').eq('customer_id', uid).order('starts_at');
    fail(error);
    return (data ?? []).map(toAppointment);
  },

  async cancel(id: string) { const { error } = await supabase.rpc('cancel_appointment', { p_id: id }); fail(error); },
  async setStatus(id: string, status: Exclude<AppointmentStatus, 'cancelled'>) { const { error } = await supabase.rpc('set_appointment_status', { p_id: id, p_status: status }); fail(error); },

  async managedAppointment(businessId: string, id: string) {
    const { data, error } = await supabase.from('appointments').select('*, units(name, address), staff(name)')
      .eq('business_id', businessId).eq('id', id).maybeSingle();
    fail(error);
    return data ? toAppointment(data) : undefined;
  },

  /** Agenda do estabelecimento (só para quem é da equipe — o RLS garante). */
  async agenda(businessId: string, fromISO: string, toISO: string): Promise<Appointment[]> {
    const { data, error } = await supabase.from('appointments')
      .select('*, units(name, address), staff(name)').eq('business_id', businessId)
      .gte('starts_at', fromISO).lt('starts_at', toISO).order('starts_at');
    fail(error);
    return (data ?? []).map(toAppointment);
  },

  async createBusiness(input: { name: string; segment: Segment; phone: string; unitName: string; address: string; district: string; city: string }): Promise<{ id: string; slug: string }> {
    const { data, error } = await supabase.rpc('create_business', {
      p_name: input.name, p_segment: input.segment, p_phone: input.phone, p_unit_name: input.unitName,
      p_address: input.address, p_district: input.district, p_city: input.city,
    });
    fail(error);
    return data as { id: string; slug: string };
  },

  async addMember(businessId: string, phone: string, staffId: string | null, role: 'dono' | 'equipe' = 'equipe') {
    const { error } = await supabase.rpc('add_member', { p_business: businessId, p_phone: fullPhone(phone), p_staff: staffId, p_role: role });
    fail(error);
  },

  // ── Edição pelo dono (RLS: só membros "dono") ──
  async saveService(businessId: string, s: Partial<Service> & { id?: string; active?: boolean; position?: number }) {
    const row = { business_id: businessId, name: s.name, description: s.description ?? null, duration_min: s.durationMin, price: s.price ?? null, category: s.category ?? null, active: s.active ?? true, ...(s.position !== undefined ? { position: s.position } : {}) };
    const { error } = s.id ? await supabase.from('services').update(row).eq('id', s.id) : await supabase.from('services').insert(row);
    fail(error);
  },
  async allServices(businessId: string) {
    const { data, error } = await supabase.from('services').select('*').eq('business_id', businessId).order('position');
    fail(error);
    return (data ?? []).map(s => ({ ...toService(s), active: s.active as boolean, position: s.position as number }));
  },
  async allStaff(businessId: string) {
    const { data, error } = await supabase.from('staff').select('*').eq('business_id', businessId).order('position').order('name').order('id');
    fail(error);
    return (data ?? []).map(s => ({ id: s.id as string, name: s.name as string, unitId: s.unit_id as string, photo: s.photo_url ?? undefined, active: s.active as boolean, linked: !!s.user_id, serviceCommission: Number(s.commission_service_pct ?? 0), productCommission: Number(s.commission_product_pct ?? 0) }));
  },
  async saveStaff(businessId: string, s: { id?: string; name: string; unitId: string; active?: boolean }) {
    const row = { business_id: businessId, name: s.name, unit_id: s.unitId, active: s.active ?? true };
    const { error } = s.id ? await supabase.from('staff').update(row).eq('id', s.id) : await supabase.from('staff').insert(row);
    fail(error);
  },
  async saveUnit(id: string, patch: { hours?: WeekHours; address?: string; district?: string; city?: string; phone?: string; name?: string }) {
    const row: Row = {};
    if (patch.hours) row.hours = patch.hours;
    if (patch.address !== undefined) row.address = patch.address;
    if (patch.district !== undefined) row.district = patch.district;
    if (patch.city !== undefined) row.city = patch.city;
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.phone !== undefined) row.phone = patch.phone ? fullPhone(patch.phone) : null;
    const { error } = await supabase.from('units').update(row).eq('id', id);
    fail(error);
  },
  async saveBusiness(id: string, patch: { name?: string; about?: string; whatsapp?: string; instagram?: string }) {
    const row: Row = {};
    if (patch.name !== undefined) row.name = patch.name;
    if (patch.about !== undefined) row.about = patch.about || null;
    if (patch.whatsapp !== undefined) { const p = patch.whatsapp ? fullPhone(patch.whatsapp) : null; row.whatsapp = p; row.phone = p; }
    if (patch.instagram !== undefined) row.instagram = patch.instagram.replace(/^@/, '') || null;
    const { error } = await supabase.from('businesses').update(row).eq('id', id);
    fail(error);
  },
};
