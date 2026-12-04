import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/src/components/AuthContext';
import { ReviewForm } from '@/src/components/vitrine/Reviews';
import { Button, Notice, Page, c, ui } from '@/src/components/ui';
import { api } from '@/src/lib/api';
import { reviewedAppointments } from '@/src/lib/reviews';

export default function Avaliar() {
  const { appointment } = useLocalSearchParams<{ appointment?: string }>();
  const { ready, session } = useAuth();
  const customerId = session?.user.id;
  const [eligible, setEligible] = useState<{ id: string; customerId: string; businessName?: string }>();
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!customerId || typeof appointment !== 'string') return;
    let active = true;
    setError('');
    setSaved(false);
    Promise.all([api.mine(), reviewedAppointments(customerId)]).then(([appointments, reviewed]) => {
      if (!active) return;
      const item = appointments.find(entry => entry.id === appointment);
      if (!item) setError('Atendimento não encontrado na sua conta.');
      else if (reviewed.has(item.id)) setError('Este atendimento já foi avaliado.');
      else if (item.status !== 'confirmed' || Date.parse(item.endsAt) > Date.now()) setError('Você pode avaliar após o fim do atendimento confirmado.');
      else setEligible({ id: item.id, customerId, businessName: item.businessName });
    }).catch(() => { if (active) setError('Não foi possível carregar o atendimento.'); });
    return () => { active = false; };
  }, [appointment, customerId]);

  const back = () => router.canGoBack() ? router.back() : router.replace('/(tabs)/agenda');
  return <Page title="Avaliar atendimento" subtitle={eligible?.businessName}>
    {!ready ? <ActivityIndicator color={c.violet} /> :
      !customerId ? <Button label="Entrar para avaliar" onPress={() => router.push({ pathname: '/entrar', params: { voltar: '1' } })} /> :
      typeof appointment !== 'string' ? <Notice text="Abra um atendimento em Agendamentos para avaliar." /> :
      saved ? <Text accessibilityLiveRegion="polite" style={ui.text}>Avaliação publicada.</Text> :
      error ? <Notice text={error} /> :
      eligible && eligible.id === appointment && eligible.customerId === customerId
        ? <ReviewForm key={appointment} appointment={appointment} onSaved={() => setSaved(true)} />
        : <ActivityIndicator color={c.violet} />}
    <View style={{ marginTop: 16 }}><Button label="Voltar" secondary onPress={back} /></View>
  </Page>;
}
