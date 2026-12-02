import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, type BusinessData } from '@/src/lib/api';
import { theme } from '@/src/theme';

/** O primeiro estabelecimento da plataforma; é onde o app abre na primeira vez. */
export const DEFAULT_SLUG = 'zeca-braun';
const SLUG_KEY = 'hm:business';
const cacheKey = (slug: string) => `hm:biz:${slug}`;

type State = BusinessData & { slug: string; /** true enquanto o negócio novo carrega (os dados ainda são do anterior) */ switching: boolean; setSlug: (slug: string) => void; reload: () => Promise<void> };
const Context = createContext<State | null>(null);

/**
 * Carrega o estabelecimento aberto (unidades, serviços, equipe). Mostra primeiro o que está guardado no
 * aparelho e atualiza pela rede logo depois: abre rápido e funciona sem internet.
 */
export function BusinessProvider({ children }: { children: ReactNode }) {
  const [slug, setSlugState] = useState<string | null>(null);
  const [data, setData] = useState<BusinessData | null>(null);
  const [failed, setFailed] = useState(false);

  const fetchFresh = useCallback(async (s: string) => {
    try {
      const fresh = await api.loadBusiness(s);
      setData(fresh); setFailed(false);
      AsyncStorage.setItem(cacheKey(s), JSON.stringify(fresh)).catch(() => {});
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(SLUG_KEY).then(v => setSlugState(v || DEFAULT_SLUG)).catch(() => setSlugState(DEFAULT_SLUG));
  }, []);

  useEffect(() => {
    if (!slug) return;
    let alive = true;
    setFailed(false);
    AsyncStorage.getItem(cacheKey(slug))
      .then(raw => { if (alive && raw) setData(JSON.parse(raw) as BusinessData); })
      .catch(() => {})
      .finally(() => { if (alive) fetchFresh(slug); });
    return () => { alive = false; };
  }, [slug, fetchFresh]);

  const setSlug = (s: string) => {
    if (s === slug) return;
    // Não zera `data`: o negócio anterior fica na tela até o novo chegar, então o Stack (e a navegação
    // de quem chamou, como Novo negócio → Painel) não é desmontado na troca.
    setSlugState(s);
    AsyncStorage.setItem(SLUG_KEY, s).catch(() => {});
  };

  const switching = !!data && data.business.slug !== slug;

  // Só a primeira abertura, sem nada guardado, mostra a tela de carregamento no lugar do app.
  if (!data) {
    return <View style={{ flex: 1, backgroundColor: theme.colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 }}>
      {failed
        ? <>
            <Text style={{ fontFamily: theme.fonts.display, fontSize: 30, color: theme.colors.text, textAlign: 'center' }}>Sem conexão</Text>
            <Text onPress={() => slug && fetchFresh(slug)} accessibilityRole="button" style={{ fontFamily: theme.fonts.bold, fontSize: 15, color: theme.colors.violet, padding: 12 }}>Tentar de novo</Text>
          </>
        : <ActivityIndicator color={theme.colors.violet} accessibilityLabel="Carregando" />}
    </View>;
  }
  return <Context.Provider value={{ ...data, slug: slug!, switching, setSlug, reload: () => fetchFresh(slug!) }}>
    {children}
    {switching && <View pointerEvents={failed ? 'auto' : 'none'} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' }}>
      {failed
        ? <Text onPress={() => slug && fetchFresh(slug)} accessibilityRole="button" style={{ fontFamily: theme.fonts.bold, fontSize: 15, color: theme.colors.text, padding: 16 }}>Sem conexão · Tentar de novo</Text>
        : <ActivityIndicator color={theme.colors.violet} accessibilityLabel="Carregando" />}
    </View>}
  </Context.Provider>;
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
