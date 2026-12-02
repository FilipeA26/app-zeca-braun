import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import type { Appointment } from './types';
import type { Repo } from './repo';

export function createSupabaseRepo(url: string, key: string): Repo {
  const client = createClient(url, key, { auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  const phones = new Map<string, string>();
  async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await client.rpc(name, args);
    if (error) throw new Error(error.code === '23P01' || error.message.includes('SLOT_TAKEN') ? 'SLOT_TAKEN' : error.message);
    return data as T;
  }
  return {
    listAppointments: (unitId, from, to) => call<Appointment[]>('busy_slots', { p_unit_id: unitId, p_from: from, p_to: to }),
    async create(input) {
      const phone = input.customerPhone.replace(/\D/g, '');
      const appointment = await call<Appointment>('book_appointment', { p_unit_id: input.unitId, p_service_id: input.serviceId, p_barber_id: input.barberId, p_starts_at: input.startsAt, p_name: input.customerName, p_phone: phone });
      phones.set(appointment.id, phone);
      return appointment;
    },
    async listByPhone(phone) {
      const normalized = phone.replace(/\D/g, '');
      const appointments = await call<Appointment[]>('my_appointments', { p_phone: normalized });
      appointments.forEach(a => phones.set(a.id, normalized));
      return appointments;
    },
    async cancel(id) {
      const phone = phones.get(id);
      if (!phone) throw new Error('CUSTOMER_PHONE_REQUIRED');
      await call('cancel_appointment', { p_id: id, p_phone: phone });
    },
  };
}
