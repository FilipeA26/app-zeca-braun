import AsyncStorage from '@react-native-async-storage/async-storage';
import { UNITS } from '../data/units';
import { BARBERS, SERVICES } from '../data/services';
import { availableBarberIds, bundleServices, getAvailableSlots } from './slots';
import type { Appointment } from './types';
import type { Repo } from './repo';

const KEY = 'zb:appointments';
const read = async (): Promise<Appointment[]> => JSON.parse(await AsyncStorage.getItem(KEY) ?? '[]') as Appointment[];
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work);
  queue = next.catch(() => undefined);
  return next;
}
export const mockRepo: Repo = {
  async listAppointments(unitId, from, to) {
    return (await read()).filter(a => a.unitId === unitId && a.status === 'confirmed' && Date.parse(a.startsAt) < Date.parse(to) && Date.parse(a.endsAt) > Date.parse(from)).map(a => ({ ...a, customerName: '', customerPhone: '' }));
  },
  create(input) { return exclusive(async () => {
    const all = await read();
    const unit = UNITS.find(u => u.id === input.unitId);
    const ids = input.serviceIds?.length ? input.serviceIds : [input.serviceId];
    const picked = ids.map(id => SERVICES.find(s => s.id === id));
    const service = picked.every(Boolean) ? bundleServices(picked as typeof SERVICES) : undefined;
    const phone = input.customerPhone.replace(/\D/g, '');
    if (!unit || !service || !input.customerName.trim() || !/^\d{10,13}$/.test(phone)) throw new Error('INVALID_APPOINTMENT');
    const start = new Date(input.startsAt);
    if (!Number.isFinite(start.getTime())) throw new Error('INVALID_APPOINTMENT');
    const slots = getAvailableSlots({ unit, service, barberId: input.barberId, date: start, appointments: all, barbers: BARBERS, now: new Date() });
    if (!slots.some(s => Date.parse(s.startsAt) === start.getTime())) throw new Error('SLOT_TAKEN');
    const end = start.getTime() + service.durationMin * 60000;
    const barberId = input.barberId ?? availableBarberIds(unit.id, BARBERS, all, start.getTime(), end)[0] ?? null;
    const appointment: Appointment = { ...input, serviceId: ids[0], serviceIds: ids, customerName: input.customerName.trim(), customerPhone: phone, barberId, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, endsAt: new Date(end).toISOString(), status: 'confirmed', createdAt: new Date().toISOString() };
    await AsyncStorage.setItem(KEY, JSON.stringify([...all, appointment]));
    return appointment;
  }); },
  async listByPhone(phone) { return (await read()).filter(a => a.customerPhone === phone.replace(/\D/g, '')).sort((a,b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)); },
  cancel(id) { return exclusive(async () => { const all = await read(); await AsyncStorage.setItem(KEY, JSON.stringify(all.map(a => a.id === id ? { ...a, status: 'cancelled' } : a))); }); },
};
