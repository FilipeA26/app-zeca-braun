import { useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BusinessCard, Filter, MarketplaceFeedback, SearchField, categories, marketplaceStatus, segmentLabel, useFavorites, useMarketplace } from '@/src/components/Marketplace';
import { Page, ui } from '@/src/components/ui';

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export default function SearchBusinesses() {
  const { segmento } = useLocalSearchParams<{ segmento?: string }>();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [plans, setPlans] = useState(false);
  const [rated, setRated] = useState(false);
  const { items, now, error, retry } = useMarketplace();
  const favorites = useFavorites();
  const term = normalize(query);
  const found = items?.filter(item => (!segmento || item.segment === segmento)
    && (normalize(item.name).includes(term) || item.units.some(unit => normalize(unit.city).includes(term)))
    && (!open || marketplaceStatus(item, now)?.open) && (!plans || item.hasPlan) && (!rated || !!item.rating));
  if (rated) found?.sort((a, b) => (b.rating?.rating ?? 0) - (a.rating?.rating ?? 0) || (b.rating?.reviews ?? 0) - (a.rating?.reviews ?? 0));

  return <Page title="Buscar">
    <View style={{ gap: 16 }}>
      <SearchField query={query} setQuery={setQuery} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Filter label="Aberto agora" selected={open} onPress={() => setOpen(value => !value)} />
        <Filter label="Com assinatura" selected={plans} onPress={() => setPlans(value => !value)} />
        <Filter label="Melhor avaliados" selected={rated} onPress={() => setRated(value => !value)} />
        {items && categories(items).map(segment => <Filter key={segment} label={segmentLabel(segment)} selected={segmento === segment}
          onPress={() => router.setParams({ segmento: segmento === segment ? '' : segment })} />)}
      </View>
      {!!favorites.error && <MarketplaceFeedback error={favorites.error} retry={favorites.retry} />}
      {error || !found ? <MarketplaceFeedback error={error} retry={retry} />
        : found.length ? found.map(item => <BusinessCard key={item.id} item={item} now={now} favorites={favorites} />)
        : <Text accessibilityLiveRegion="polite" style={ui.text}>Nenhum estabelecimento encontrado.</Text>}
    </View>
  </Page>;
}
