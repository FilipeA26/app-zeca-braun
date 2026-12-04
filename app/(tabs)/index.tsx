import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Search } from 'lucide-react-native';
import { useAuth } from '@/src/components/AuthContext';
import { BusinessCard, Filter, MarketplaceFeedback, categories, segmentLabel, useFavorites, useMarketplace } from '@/src/components/Marketplace';
import { Page, Row, Tap, appointmentLabel, c, ui } from '@/src/components/ui';
import { api } from '@/src/lib/api';
import type { Appointment } from '@/src/lib/types';

export default function Home() {
  const { session, profile, memberships } = useAuth();
  const { items, now, error, retry } = useMarketplace();
  const favorites = useFavorites();
  const [upcoming, setUpcoming] = useState<{ user: string; appointment?: Appointment }>();
  const user = session?.user.id;
  const next = upcoming?.user === user ? upcoming?.appointment : undefined;
  const owner = memberships.find(member => member.role === 'dono');
  const saved = items?.filter(item => favorites.ids?.has(item.id));

  useFocusEffect(useCallback(() => {
    if (!user) return;
    let active = true;
    api.mine().then(result => {
      if (active) setUpcoming({ user, appointment: result.find(a => a.status === 'confirmed' && Date.parse(a.startsAt) >= Date.now()) });
    }).catch(() => { if (active) setUpcoming(undefined); });
    return () => { active = false; };
  }, [user]));

  return <Page>
    <View style={s.brand}>
      <Image source={require('../../assets/marca/app/icon.png')} style={s.logo} />
      <Text accessibilityRole="header" style={ui.heading}>BarberShop</Text>
    </View>
    {!!session && profile && <Text style={ui.text}>Olá, {profile.name.trim().split(/\s+/)[0]}</Text>}
    <View style={s.block}>
      <Tap accessibilityRole="button" onPress={() => router.navigate('/buscar')} style={[ui.input, s.search]}>
        <Search size={19} color={c.violet} /><Text style={ui.text}>Buscar por nome ou cidade</Text>
      </Tap>
      {!!items?.length && <View style={s.categories}>
        {categories(items).map(segment => <Filter key={segment} label={segmentLabel(segment)}
          onPress={() => router.navigate({ pathname: '/buscar', params: { segmento: segment } })} />)}
      </View>}
    </View>
    {next && <View style={s.block}>
      <Text accessibilityRole="header" style={ui.heading}>Seu próximo horário</Text>
      <Row title={appointmentLabel(next.startsAt)} detail={next.businessName} onPress={() => router.navigate('/agenda')} />
    </View>}
    {!!saved?.length && <View style={s.block}>
      <Text accessibilityRole="header" style={ui.heading}>Seus favoritos</Text>
      {saved.map(item => <BusinessCard key={item.id} item={item} now={now} favorites={favorites} />)}
    </View>}
    <View style={s.block}>
      <Text accessibilityRole="header" style={ui.heading}>Estabelecimentos</Text>
      {error || !items ? <MarketplaceFeedback error={error} retry={retry} />
        : items.length ? items.map(item => <BusinessCard key={item.id} item={item} now={now} favorites={favorites} />)
        : <Text style={ui.text}>Ainda não há estabelecimentos publicados.</Text>}
      {!!favorites.error && <MarketplaceFeedback error={favorites.error} retry={favorites.retry} />}
    </View>
    <View style={s.block}>
      <Row title={owner ? 'Meu painel' : 'Tem uma barbearia?'} detail={owner ? owner.businessName : 'Crie sua página grátis'}
        onPress={() => router.push(owner ? { pathname: '/painel', params: { negocio: owner.businessId } } : '/novo-negocio')} />
    </View>
  </Page>;
}

const s = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  logo: { height: 48, width: 48, borderRadius: 12 },
  block: { marginTop: 24, gap: 12 },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
