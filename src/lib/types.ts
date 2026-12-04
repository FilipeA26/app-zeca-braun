// Contratos do app. Dono: Orquestrador. Mudança aqui → avisar o time.

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = domingo (Date#getDay)

/** "HH:mm" em horário local de Teófilo Otoni (America/Sao_Paulo). */
export type ClockTime = string;

export interface DayHours {
  open: ClockTime;
  close: ClockTime;
}

/** null = fechado nesse dia. */
export type WeekHours = Record<Weekday, DayHours | null>;

/** Nota pública da unidade, sempre com a fonte e a data em que foi lida. */
export interface UnitRating {
  value: number;
  count: number;
  source: 'Google Maps' | 'Striva';
  checkedAt: string; // "aaaa-mm-dd"
}

export type PaymentMethod = 'pix' | 'credito' | 'debito' | 'dinheiro';

export interface Unit {
  id: string;
  name: string;
  address: string;
  district: string;
  city: string;
  cep: string;
  /** Só com coordenada lida em fonte; sem ela o mapa abre pela busca do endereço. */
  lat?: number;
  lng?: number;
  phone: string; // só dígitos com DDI: "5533999315092"
  hours: WeekHours;
  /** Arquivo em assets/fotos/ (ver fotos.json); sem foto → foto padrão. */
  photo?: string;
  rating?: UnitRating;
  payments?: PaymentMethod[];
}

export type ServiceCategory = 'cabelo' | 'barba' | 'combo' | 'quimica' | 'cuidados';

export interface Service {
  id: string;
  name: string;
  durationMin: number;
  price: number | null; // null = "Consultar" (preço não confirmado)
  category?: ServiceCategory;
  description?: string;
  /** 1, 2, 3 = mais pedidos (ranking mostrado pela própria barbearia). */
  top?: 1 | 2 | 3;
}

export interface Barber {
  id: string;
  name: string;
  unitId: string;
  /** URL da foto (Storage); sem foto → inicial do nome. */
  photo?: string;
}

export type Segment = 'barbearia' | 'salao' | 'estetica' | 'tatuagem' | 'unhas' | 'cilios' | 'sobrancelhas' | 'outro';

/** Um estabelecimento da plataforma (barbearia, salão, estúdio…). */
export interface Business {
  id: string;
  slug: string;
  name: string;
  segment: Segment;
  about?: string;
  logo?: string;
  phone?: string;
  whatsapp?: string;
  instagram?: string;
  email?: string;
}

export interface Profile { id: string; name: string; phone: string; email?: string }
export interface Membership { businessId: string; role: 'dono' | 'equipe'; staffId: string | null; businessName: string; businessSlug: string }

/** Plano do clube de assinatura. A lista começa vazia até a barbearia definir. */
export interface Plan {
  id: string;
  name: string;
  pricePerMonth: number;
  benefits: string[];
  unitIds: string[];
}

export type AppointmentStatus = 'confirmed' | 'cancelled' | 'done' | 'no_show';

export interface Appointment {
  id: string;
  unitId: string;
  /** Primeiro serviço (compatibilidade com o banco v1). */
  serviceId: string;
  /** Todos os serviços do horário, na ordem escolhida. Ausente em agendamentos antigos. */
  serviceIds?: string[];
  barberId: string | null; // null = primeiro disponível
  startsAt: string; // ISO 8601 com fuso (-03:00)
  endsAt: string;
  customerName: string;
  customerPhone: string; // só dígitos
  arrivedAt?: string;
  customerId?: string;
  status: AppointmentStatus;
  createdAt: string;
  /** Vindos do banco: nomes somados ("Corte + Barba"), duração e preço no momento da reserva. */
  businessId?: string;
  serviceNames?: string;
  durationMin?: number;
  price?: number | null;
  /** Junções para a lista do cliente (vários estabelecimentos). */
  businessName?: string;
  businessSlug?: string;
  unitName?: string;
  unitAddress?: string;
  barberName?: string;
  unitDistrict?: string;
  unitCity?: string;
  unitLat?: number;
  unitLng?: number;
  /** WhatsApp do estabelecimento (ou telefone da unidade). */
  contactPhone?: string;
}

export interface Slot {
  startsAt: string; // ISO
  label: ClockTime; // "08:30"
  period: 'manha' | 'tarde' | 'noite';
}

export interface NewAppointment {
  unitId: string;
  serviceId: string;
  serviceIds?: string[];
  barberId: string | null;
  startsAt: string;
  customerName: string;
  customerPhone: string;
}
