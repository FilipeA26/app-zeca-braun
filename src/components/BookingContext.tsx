import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useBusiness } from '@/src/components/BusinessContext';
import { bundleServices, localDateKey } from '@/src/lib/slots';
import type { Appointment, Service } from '@/src/lib/types';

export type Draft = {
  unitId: string;
  serviceIds: string[];
  barberId: string | null;
  dateKey: string;
  startsAt: string;
  /** Agendamento que será cancelado quando o novo for confirmado (remarcar). */
  rescheduleId: string | null;
};

type State = {
  draft: Draft;
  update: (value: Partial<Draft>) => void;
  toggleService: (id: string) => void;
  /** Serviços escolhidos, na ordem, e o pacote somado (duração e preço). */
  services: Service[];
  bundle: Service | undefined;
  last: Appointment | null;
  setLast: (a: Appointment) => void;
  resetBooking: () => void;
  setUnit: (unitId: string) => void;
};

const Context = createContext<State | null>(null);
const unitKey = (slug: string) => `hm:unit:${slug}`;

/** Rascunho do agendamento no estabelecimento aberto. Trocar de estabelecimento zera o rascunho. */
export function BookingProvider({ children }: { children: ReactNode }) {
  const { business, units, services: catalog } = useBusiness();
  // O negócio que está carregado de fato (na troca, `slug` muda antes dos dados chegarem).
  const slug = business.slug;
  const fresh = (unitId: string): Draft => ({ unitId, serviceIds: [], barberId: null, dateKey: localDateKey(new Date()), startsAt: '', rescheduleId: null });
  const [draft, setDraft] = useState<Draft>(() => fresh(units[0]?.id ?? ''));
  const unitChange = useRef(0);
  const [last, setLast] = useState<Appointment | null>(null);

  useEffect(() => {
    let alive = true;
    const version = unitChange.current;
    setDraft(fresh(units[0]?.id ?? ''));
    AsyncStorage.getItem(unitKey(slug))
      .then(saved => { if (alive && version === unitChange.current && saved && units.some(u => u.id === saved)) setDraft(d => ({ ...d, unitId: saved })); })
      .catch(() => {});
    return () => { alive = false; };
  }, [slug]);

  // Unidade que saiu do cadastro: volta para a primeira.
  useEffect(() => {
    if (!units.some(u => u.id === draft.unitId) && units[0]) setDraft(d => ({ ...d, unitId: units[0].id, barberId: null, startsAt: '' }));
  }, [units, draft.unitId]);

  const update = (value: Partial<Draft>) => setDraft(d => ({ ...d, ...value }));
  const toggleService = (id: string) => setDraft(d => ({
    ...d,
    startsAt: '',
    serviceIds: d.serviceIds.includes(id) ? d.serviceIds.filter(x => x !== id) : [...d.serviceIds, id],
  }));
  const setUnit = (unitId: string) => {
    unitChange.current += 1;
    setDraft(d => ({ ...d, unitId, barberId: null, startsAt: '' }));
    AsyncStorage.setItem(unitKey(slug), unitId).catch(() => {});
  };
  const services = draft.serviceIds.map(id => catalog.find(s => s.id === id)).filter((s): s is Service => !!s);

  return <Context.Provider value={{
    draft, update, toggleService, services, bundle: bundleServices(services), last, setLast, setUnit,
    resetBooking: () => setDraft(d => fresh(d.unitId)),
  }}>{children}</Context.Provider>;
}

export function useBooking() {
  const value = useContext(Context);
  if (!value) throw new Error('BookingProvider ausente');
  return value;
}
