import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, Search } from 'lucide-react-native';
import { SEGMENT_LABEL, useBusiness } from '@/src/components/BusinessContext';
import { Avatar, Button, Notice, Page, Tap, c, ui } from '@/src/components/ui';
import { api, errorMessage } from '@/src/lib/api';
import { haptic } from '@/src/lib/haptics';
import { theme } from '@/src/theme';

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const filters = [['', 'Todos'], ...Object.entries(SEGMENT_LABEL)];

export default function Explore() {
  const { slug, setSlug } = useBusiness();
  const [businesses, setBusinesses] = useState<Awaited<ReturnType<typeof api.listBusinesses>> | null>(null);
  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    setError('');
    api.listBusinesses().then(items => {
      if (active) setBusinesses(items);
    }).catch(e => {
      if (active) setError(errorMessage(e));
    });
    return () => { active = false; };
  }, [attempt]));

  const results = businesses?.filter(item => (!segment || item.segment === segment) && normalize(item.name).includes(normalize(query)));

  return <Page title="Explorar" subtitle="Encontre um estabelecimento para agendar.">
    <Tap accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
      style={{ minHeight: 48, alignSelf: 'flex-start', flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <ArrowLeft size={18} color={c.text} /><Text style={ui.rowTitle}>Voltar</Text>
    </Tap>
    <View style={{ marginTop: 8, justifyContent: 'center' }}>
      <TextInput accessibilityLabel="Buscar por nome" placeholder="Buscar por nome" placeholderTextColor={c.muted}
        value={query} onChangeText={setQuery} returnKeyType="search" style={[ui.input, { paddingLeft: 46 }]} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 16 }}><Search size={18} color={c.muted} /></View>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 8 }} style={{ marginVertical: 18 }}>
      {filters.map(([id, label]) => <Tap key={id} accessibilityRole="button" accessibilityState={{ selected: segment === id }} aria-pressed={segment === id}
        onPress={() => { haptic.select(); setSegment(id); }}
        style={[ui.chip, { minHeight: 48 }, segment === id && ui.chipOn]}>
        <Text style={[ui.chipText, segment === id && { color: c.bg }]}>{label}</Text>
      </Tap>)}
    </ScrollView>
    {error ? <View><Notice text={error} /><Button secondary label="Tentar de novo" onPress={() => setAttempt(n => n + 1)} /></View>
      : !results ? <ActivityIndicator accessibilityLabel="Carregando estabelecimentos" color={c.violet} />
      : results.length === 0 && <Text accessibilityLiveRegion="polite" style={ui.text}>
        {query.trim() || segment ? 'Nenhum estabelecimento encontrado com esses filtros.' : 'Ainda não há estabelecimentos publicados.'}
      </Text>}
    {results?.map(item => {
      const selected = item.slug === slug;
      return <Tap key={item.id} accessibilityRole="button" accessibilityState={{ selected }}
        onPress={() => { haptic.select(); setSlug(item.slug); router.navigate('/'); }}
        style={[ui.listRow, { borderBottomWidth: 1 }]}>
        {item.logo
          ? <Image source={{ uri: item.logo }} resizeMode="contain" accessibilityIgnoresInvertColors
              style={{ width: 72, height: 40, borderRadius: 8, backgroundColor: '#000' }} />
          : <Avatar name={item.name} size={48} />}
        <View style={{ flex: 1 }}>
          <Text style={[ui.rowTitle, { fontFamily: theme.fonts.bold }]}>{item.name}</Text>
          <Text style={ui.rowDetail}>{[SEGMENT_LABEL[item.segment], item.city].filter(Boolean).join(' · ')}</Text>
          {selected && <Text style={[ui.detail, { color: c.violet }]}>Estabelecimento atual</Text>}
        </View>
        {selected ? <Check size={20} color={c.violet} /> : <ChevronRight size={18} color={c.muted} />}
      </Tap>;
    })}
  </Page>;
}
