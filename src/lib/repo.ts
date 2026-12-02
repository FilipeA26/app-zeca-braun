import type { Appointment, NewAppointment } from './types';
import { mockRepo } from './repo-mock';
import { createSupabaseRepo } from './repo-supabase';

export interface Repo {
  listAppointments(unitId: string, fromISO: string, toISO: string): Promise<Appointment[]>;
  create(input: NewAppointment): Promise<Appointment>;
  listByPhone(phone: string): Promise<Appointment[]>;
  cancel(id: string): Promise<void>;
}
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
export const repo: Repo = url && key ? createSupabaseRepo(url, key) : mockRepo;
