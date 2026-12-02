import { useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useAuth } from '@/src/components/AuthContext';
import { Button, Notice, Page, Tap, c, ui } from '@/src/components/ui';
import { LiveAgenda } from '../src/components/painel/LiveAgenda';
import { Services } from '../src/components/painel/Services';
import { Staff } from '../src/components/painel/Staff';
import { Settings } from '../src/components/painel/Settings';
import { Option, layout } from '../src/components/painel/shared';
import type { Membership } from '@/src/lib/types';

const tabs = ['Agenda', 'Serviços', 'Equipe', 'Horários e dados'] as const;

export default function Painel() {
  const { negocio, boasVindas } = useLocalSearchParams<{ negocio?: string; boasVindas?: string }>();
  const router = useRouter();
  const { ready, session, memberships } = useAuth();
  const member = session && memberships.find(m => m.businessId === negocio);
  const back = () => router.canGoBack() ? router.back() : router.replace('/perfil');

  if (!ready) return <Page title="Painel do negócio"><ActivityIndicator color={c.violet} accessibilityLabel="Carregando" /></Page>;
  if (!member) return <Page title="Painel do negócio">
    <BackButton onPress={back} />
    <Notice text="Você precisa fazer parte da equipe deste negócio para acessar o painel." />
  </Page>;
  return <Panel key={session?.user.id + ':' + member.businessId} member={member} welcome={boasVindas === '1'} back={back} />;
}

function BackButton({ onPress }: { onPress: () => void }) {
  return <Tap accessibilityRole="button" accessibilityLabel="Voltar" onPress={onPress}
    style={{ minHeight: 48, alignSelf: 'flex-start', flexDirection: 'row', gap: 8, alignItems: 'center' }}>
    <ArrowLeft size={18} color={c.text} />
    <Text style={ui.rowTitle}>Voltar</Text>
  </Tap>;
}

function Panel({ member, welcome, back }: { member: Membership; welcome: boolean; back: () => void }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('Agenda');
  const owner = member.role === 'dono';
  const active = owner ? tab : 'Agenda';
  const id = member.businessId;
  return <Page title="Painel do negócio" subtitle={member.businessName}>
    <BackButton onPress={back} />
    {owner && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View accessibilityRole="tablist" style={layout.nav}>
        {tabs.map(item => <Option key={item} role="tab" label={item} selected={active === item} onPress={() => setTab(item)} />)}
      </View>
    </ScrollView>}
    {owner && welcome && active === 'Agenda' && <View style={layout.group}>
      <Button label="Cadastre seus serviços" onPress={() => setTab('Serviços')} />
    </View>}
    <LiveAgenda member={member} visible={active === 'Agenda'} />
    {owner && active === 'Serviços' && <Services id={id} />}
    {owner && active === 'Equipe' && <Staff id={id} />}
    {owner && active === 'Horários e dados' && <Settings member={member} />}
  </Page>;
}



