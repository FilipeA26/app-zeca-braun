import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/src/components/AuthContext';
import { BusinessCard, MarketplaceFeedback, useFavorites, useMarketplace } from '@/src/components/Marketplace';
import { Button, Page, ui } from '@/src/components/ui';

export default function Favorites() {
  const { ready, session } = useAuth();
  const { items, now, error, retry } = useMarketplace();
  const favorites = useFavorites();
  const saved = items?.filter(item => favorites.ids?.has(item.id));
  const readError = error || favorites.error;

  return <Page title="Favoritos">
    <View style={{ gap: 14 }}>
      {ready && !session ? <>
        <Text style={ui.text}>Entre para guardar os estabelecimentos que você quer visitar de novo.</Text>
        <Button label="Entrar ou criar conta" onPress={() => router.push('/entrar')} />
      </> : readError || !ready || !favorites.ids || !saved
        ? <MarketplaceFeedback error={readError} retry={error ? retry : favorites.retry} />
        : saved.length ? saved.map(item => <BusinessCard key={item.id} item={item} now={now} favorites={favorites} />)
        : <>
          <Text style={ui.text}>Toque no coração de um estabelecimento para salvá-lo aqui.</Text>
          <Button label="Buscar estabelecimentos" onPress={() => router.navigate('/buscar')} />
        </>}
    </View>
  </Page>;
}
