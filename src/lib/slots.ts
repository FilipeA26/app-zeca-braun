import { BOOKING_WINDOW_DAYS, MIN_LEAD_MIN, SLOT_STEP_MIN } from '../data/hours';
import type { Appointment, Barber, Service, Slot, Unit, Weekday } from './types';

const DAY = 86400000;
export const localDateKey = (date: Date) => new Date(date.getTime() - 3 * 3600000).toISOString().slice(0, 10);
export const atLocalTime = (key: string, clock: string) => new Date(`${key}T${clock}:00-03:00`);
const weekday = (key: string) => new Date(`${key}T12:00:00-03:00`).getUTCDay() as Weekday;
const minutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
export function getBookableDays(unit: Unit, now: Date): { date: Date; closed: boolean }[] {
  const first = atLocalTime(localDateKey(now), '00:00');
  return Array.from({ length: BOOKING_WINDOW_DAYS + 1 }, (_, i) => {
    const date = new Date(first.getTime() + i * DAY);
    return { date, closed: !unit.hours[weekday(localDateKey(date))] };
  });
}
export function isOpenNow(unit: Unit, now: Date): { open: boolean; closesAt?: string; opensAt?: string; nextOpenAt?: string } {
  const key = localDateKey(now);
  const hours = unit.hours[weekday(key)];
  if (hours && now >= atLocalTime(key, hours.open) && now < atLocalTime(key, hours.close)) return { open: true, closesAt: hours.close };
  for (let i = 0; i <= 7; i++) {
    const nextKey = localDateKey(new Date(atLocalTime(key, '00:00').getTime() + i * DAY));
    const nextHours = unit.hours[weekday(nextKey)];
    if (nextHours && atLocalTime(nextKey, nextHours.open) > now) {
      return { open: false, opensAt: nextHours.open, nextOpenAt: `${nextKey}T${nextHours.open}:00-03:00` };
    }
  }
  return { open: false };
}
export function availableBarberIds(unitId: string, barbers: Barber[], appointments: Appointment[], start: number, end: number): (string | null)[] {
  const ids: (string | null)[] = barbers.filter(b => b.unitId === unitId).map(b => b.id);
  if (!ids.length) ids.push(null);
  return ids.filter(id => !appointments.some(a => a.unitId === unitId && a.status === 'confirmed' && (a.barberId === id || a.barberId === null) && Date.parse(a.startsAt) < end && Date.parse(a.endsAt) > start));
}
export function getAvailableSlots(args: { unit: Unit; service: Service; barberId: string | null; date: Date; appointments: Appointment[]; barbers: Barber[]; now: Date }): Slot[] {
  const { unit, service, barberId, date, appointments, barbers, now } = args;
  const key = localDateKey(date);
  const today = localDateKey(now);
  if (key < today || key > localDateKey(new Date(atLocalTime(today, '00:00').getTime() + BOOKING_WINDOW_DAYS * DAY)) || service.durationMin <= 0) return [];
  const hours = unit.hours[weekday(key)];
  if (!hours || (barberId !== null && !barbers.some(b => b.id === barberId && b.unitId === unit.id))) return [];
  const result: Slot[] = [];
  for (let m = minutes(hours.open); m + service.durationMin <= minutes(hours.close); m += SLOT_STEP_MIN) {
    const label = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const start = atLocalTime(key, label);
    if (start.getTime() < now.getTime() + MIN_LEAD_MIN * 60000) continue;
    const free = availableBarberIds(unit.id, barbers, appointments, start.getTime(), start.getTime() + service.durationMin * 60000);
    if (barberId === null ? !free.length : !free.includes(barberId)) continue;
    result.push({ startsAt: `${key}T${label}:00-03:00`, label, period: m < 720 ? 'manha' : m < 1080 ? 'tarde' : 'noite' });
  }
  return result;
}

/** Junta vários serviços num só horário: durações e preços somados (preço null se algum for "Consultar"). */
export function bundleServices(services: Service[]): Service | undefined {
  if (!services.length) return undefined;
  if (services.length === 1) return services[0];
  const price = services.every(s => s.price !== null) ? services.reduce((sum, s) => sum + (s.price ?? 0), 0) : null;
  return { id: services.map(s => s.id).join('+'), name: services.map(s => s.name).join(' + '), durationMin: services.reduce((sum, s) => sum + s.durationMin, 0), price };
}

/** Primeiro horário livre a partir de agora, olhando até `days` dias (inclui hoje). */
export function findNextFreeSlot(args: { unit: Unit; service: Service; barberId: string | null; appointments: Appointment[]; barbers: Barber[]; now: Date; days?: number }): Slot | null {
  const { days = 7, ...rest } = args;
  const first = atLocalTime(localDateKey(args.now), '12:00');
  for (let i = 0; i < days; i++) {
    const slot = getAvailableSlots({ ...rest, date: new Date(first.getTime() + i * DAY) })[0];
    if (slot) return slot;
  }
  return null;
}
