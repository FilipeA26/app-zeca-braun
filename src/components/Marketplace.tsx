import { useCallback, useRef, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { ActivityIndicator, Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowUpRight, Heart, Search, Star } from 'lucide-react-native';
import { useAuth } from '@/src/components/AuthContext';
import { SEGMENT_LABEL } from '@/src/components/BusinessContext';
import { Avatar, Button, LiveDot, Notice, Tap, c, openStatus, ui } from '@/src/components/ui';
import { api, errorMessage } from '@/src/lib/api';
import { supabase } from '@/src/lib/supabase';
import { theme } from '@/src/theme';

export type Listing = Awaited<ReturnType<typeof api.listBusinesses>>[number];
export const categories = (items: Listing[]) => [...new Set(items.map(item => item.segment))];
export const segmentLabel = (segment: string) => SEGMENT_LABEL[segment] ?? segment;
export const businessHref = (slug: string) => ({ pathname: '/negocio/[slug]' as const, params: { slug } });

export function useMarketplace() {
  const [items, setItems] = useState<Listing[]>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    let active = true;
    setError('');
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60000);
    api.listBusinesses().then(result => { if (active) setItems(result); })
      .catch(e => { if (active) setError(errorMessage(e)); });
    return () => { active = false; clearInterval(timer); };
  }, [attempt]));
  return { items, error, now, retry: () => setAttempt(n => n + 1) };
}

export function useFavorites() {
  const { session, ready } = useAuth();
  const userId = session?.user.id;
  const [result, setResult] = useState<{ userId: string; ids: Set<string> }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  const ids = result?.userId === userId ? result?.ids : undefined;
  useFocusEffect(useCallback(() => {
    let active = true;
    setError('');
    if (!userId) { setResult(undefined); return; }
    supabase.from('favorites').select('business_id').eq('user_id', userId).then(({ data, error }) => {
      if (!active) return;
      if (error) setError(errorMessage(error.message));
      else setResult({ userId, ids: new Set(data.map(row => row.business_id)) });
    });
    return () => { active = false; };
  }, [userId, attempt]));

  async function toggle(id: string) {
    if (!ready || lock.current) return;
    if (!userId) { router.push({ pathname: '/entrar', params: { voltar: '1' } }); return; }
    if (!ids) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const removing = ids.has(id);
    try {
      const { error } = removing
        ? await supabase.from('favorites').delete().eq('user_id', userId).eq('business_id', id)
        : await supabase.from('favorites').insert({ business_id: id });
      if (error) throw new Error(error.message);
      setResult(current => {
        if (current?.userId !== userId) return current;
        const next = new Set(current.ids);
        if (removing) next.delete(id);
        else next.add(id);
        return { userId, ids: next };
      });
    } catch (e) { setError(errorMessage(e)); }
    finally { lock.current = false; setBusy(false); }
  }

  return { ids, error, busy: busy || !ready || (!!userId && !ids), toggle, retry: () => setAttempt(n => n + 1) };
}

export function marketplaceStatus(item: Listing, now: Date) {
  const statuses = item.units.map(unit => openStatus(unit, now));
  return statuses.find(state => state.open) ?? (statuses.length ? { open: false, text: 'Fechado' } : undefined);
}

export function FavoriteButton({ id, name, favorites, style }: {
  id: string; name: string; favorites: ReturnType<typeof useFavorites>; style?: object;
}) {
  const selected = favorites.ids?.has(id) ?? false;
  return <Tap accessibilityRole="button" accessibilityLabel={selected ? `Remover ${name} dos favoritos` : `Favoritar ${name}`}
    accessibilityState={{ selected, disabled: favorites.busy }} disabled={favorites.busy}
    onPress={() => favorites.toggle(id)} style={[s.heart, style]}>
    <Heart size={20} color={selected ? c.violet : c.text} fill={selected ? c.violet : 'none'} />
  </Tap>;
}

export function BusinessCard({ item, now, favorites }: { item: Listing; now: Date; favorites: ReturnType<typeof useFavorites> }) {
  const photo = item.units.find(unit => unit.photo)?.photo;
  const cities = [...new Set(item.units.map(unit => unit.city).filter(Boolean))];
  const status = marketplaceStatus(item, now);
  return <View style={s.card}>
    <Tap accessibilityRole="link" onPress={() => router.push(businessHref(item.slug))}>
      {photo && <Image source={{ uri: photo }} style={s.photo} />}
      <View style={[s.identity, !photo && s.identityWithoutPhoto]}>
        <Avatar name={item.name} photo={item.logo} size={48} />
        <View style={s.copy}>
          <Text style={s.name}>{item.name}</Text>
          {!!cities.length && <Text style={ui.detail}>{cities.join(' · ')}</Text>}
        </View>
        <ArrowUpRight size={16} color={c.muted} />
      </View>
      <View style={s.metadata}>
        <View style={s.metric}>
          {item.rating && <Star size={14} color={c.violet} />}
          <Text style={ui.detail}>{item.rating ? `${item.rating.rating.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} · ${item.rating.reviews} ${item.rating.reviews === 1 ? 'avaliação' : 'avaliações'}` : 'Sem avaliações ainda'}</Text>
        </View>
        {status && <View style={s.metric}><LiveDot on={status.open} /><Text style={ui.detail}>{status.text}</Text></View>}
      </View>
    </Tap>
    <FavoriteButton id={item.id} name={item.name} favorites={favorites} style={photo ? s.photoHeart : s.inlineHeart} />
  </View>;
}

export function SearchField({ query, setQuery }: { query: string; setQuery: (value: string) => void }) {
  return <View style={s.search}>
    <TextInput accessibilityLabel="Buscar por nome ou cidade" placeholder="Buscar por nome ou cidade" placeholderTextColor={c.muted}
      value={query} onChangeText={setQuery} returnKeyType="search" style={[ui.input, s.searchInput]} />
    <View pointerEvents="none" style={s.searchIcon}><Search size={19} color={c.violet} /></View>
  </View>;
}

export function Filter({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return <Tap accessibilityRole="button" aria-pressed={!!selected} onPress={onPress} style={[ui.chip, s.filter, selected && ui.chipOn]}>
    <Text style={[ui.chipText, selected && { color: c.bg }]}>{label}</Text>
  </Tap>;
}

export function MarketplaceFeedback({ error, retry }: { error: string; retry: () => void }) {
  return error ? <View><Notice text={error} /><Button label="Tentar novamente" secondary onPress={retry} /></View>
    : <ActivityIndicator accessibilityLabel="Carregando estabelecimentos" color={c.violet} />;
}

const s = StyleSheet.create({
  card: { borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
  photo: { width: '100%', height: 142, backgroundColor: c.surfaceHi },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingTop: 14 },
  identityWithoutPhoto: { paddingRight: 64 },
  copy: { flex: 1 },
  name: { fontFamily: theme.fonts.display, color: c.text, fontSize: 25, lineHeight: 28 },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: 14 },
  metric: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  heart: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, justifyContent: 'center', alignItems: 'center' },
  photoHeart: { position: 'absolute', top: 10, right: 10 },
  inlineHeart: { position: 'absolute', top: 14, right: 10 },
  search: { justifyContent: 'center' },
  searchInput: { paddingLeft: 46 },
  searchIcon: { position: 'absolute', left: 16 },
  filter: { minHeight: 48 },
});
