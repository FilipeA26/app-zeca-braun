import type { Unit } from './types';

const enc = encodeURIComponent;

/** Rotas no Google Maps: pela coordenada quando lida em fonte; senão, pela busca do endereço. */
export function directionsUrl(unit: Pick<Unit, 'address' | 'district' | 'city' | 'lat' | 'lng'>, businessName = ''): string {
  const destination = unit.lat != null && unit.lng != null ? `${unit.lat},${unit.lng}` : [businessName, unit.address, unit.district, unit.city].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${enc(destination)}`;
}

export function reviewsUrl(unit: Unit, businessName = ''): string {
  return `https://www.google.com/maps/search/?api=1&query=${enc(`${businessName} ${unit.address} ${unit.city}`.trim())}`;
}

/** Aceita a unidade ou só o número (55 + DDD + número). */
const number = (to: { phone: string } | string) => (typeof to === 'string' ? to : to.phone).replace(/\D/g, '');
export const telUrl = (to: { phone: string } | string) => `tel:+${number(to)}`;
export const whatsappUrl = (to: { phone: string } | string, text: string) => `https://wa.me/${number(to)}?text=${enc(text)}`;
export const instagramUrl = (user: string) => `https://instagram.com/${enc(user.replace(/^@/, ''))}`;

/** Evento do Google Agenda (funciona no Android e no navegador sem permissão de calendário). */
export function calendarUrl(args: { title: string; startsAt: string; endsAt: string; location: string; details?: string }): string {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${enc(args.title)}&dates=${stamp(args.startsAt)}/${stamp(args.endsAt)}&location=${enc(args.location)}${args.details ? `&details=${enc(args.details)}` : ''}`;
}
