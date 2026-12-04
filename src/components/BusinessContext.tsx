import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, type BusinessData } from '@/src/lib/api';

/** Negócio inicial para rotas legadas que dependem do contexto. */
export const DEFAULT_SLUG = 'zeca-braun';
const SLUG_KEY = 'hm:business';
const cacheKey = (slug: string) => `hm:biz:${slug}`;
const empty: BusinessData = { business: { id: '', slug: '', name: '', segment: 'outro' }, units: [], services: [], barbers: [] };

type State = BusinessData & { slug: string; switching: boolean; failed: boolean; setSlug: (slug: string) => void; reload: () => Promise<void> };
const Context = createContext<State | null>(null);

export function BusinessProvider({ children }: { children: ReactNode }) {
  const [slug, setSlugState] = useState('');
  const [data, setData] = useState(empty);
  const [failedSlug, setFailedSlug] = useState('');
  const requested = useRef('');
  const requestId = useRef(0);

  const setSlug = useCallback((value: string) => {
    if (requested.current === value) return;
    requested.current = value;
    setSlugState(value);
    AsyncStorage.setItem(SLUG_KEY, value).catch(() => {});
  }, []);

  const fetchFresh = useCallback(async (value: string) => {
    const id = ++requestId.current;
    setFailedSlug('');
    try {
      const fresh = await api.loadBusiness(value);
      if (id !== requestId.current || value !== requested.current) return;
      setData(fresh);
      AsyncStorage.setItem(cacheKey(value), JSON.stringify(fresh)).catch(() => {});
    } catch {
      if (id === requestId.current && value === requested.current) setFailedSlug(value);
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(SLUG_KEY).catch(() => null).then(value => {
      if (!requested.current) setSlug(value || DEFAULT_SLUG);
    });
  }, [setSlug]);

  useEffect(() => {
    if (!slug) return;
    let alive = true;
    AsyncStorage.getItem(cacheKey(slug))
      .then(raw => { if (alive && raw && requested.current === slug) setData(JSON.parse(raw) as BusinessData); })
      .catch(() => {})
      .finally(() => { if (alive && requested.current === slug) fetchFresh(slug); });
    return () => { alive = false; };
  }, [slug, fetchFresh]);

  return <Context.Provider value={{
    ...data, slug, switching: !slug || data.business.slug !== slug, failed: !!slug && failedSlug === slug,
    setSlug, reload: () => fetchFresh(slug),
  }}>{children}</Context.Provider>;
}

export function useBusiness() {
  const v = useContext(Context);
  if (!v) throw new Error('BusinessProvider ausente');
  return v;
}

export const SEGMENT_LABEL: Record<string, string> = {
  barbearia: 'Barbearia', salao: 'Salão de beleza', estetica: 'Estética', tatuagem: 'Estúdio de tatuagem',
  unhas: 'Unhas', cilios: 'Cílios', sobrancelhas: 'Sobrancelhas', outro: 'Beleza e bem-estar',
};
export const CATEGORY_LABEL: Record<string, string> = {
  cabelo: 'Cabelo', barba: 'Barba', combo: 'Combos', quimica: 'Química e cor', cuidados: 'Cuidados',
  unhas: 'Unhas', estetica: 'Estética', cilios: 'Cílios', sobrancelha: 'Sobrancelha',
};
