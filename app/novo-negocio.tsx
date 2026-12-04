import { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { useAuth } from '@/src/components/AuthContext';
import { SEGMENT_LABEL, useBusiness } from '@/src/components/BusinessContext';
import { Button, Notice, Page, Section, Tap, c, maskPhone, ui } from '@/src/components/ui';
import { api, errorMessage } from '@/src/lib/api';
import { haptic } from '@/src/lib/haptics';
import type { Segment } from '@/src/lib/types';

type Fields = Omit<Parameters<typeof api.createBusiness>[0], 'segment'>;
const initial: Fields = { name: '', phone: '', unitName: '', address: '', district: '', city: '' };
const segments = Object.keys(SEGMENT_LABEL) as Segment[];
const alreadyOwnerMessage = 'Sua conta já tem um negócio cadastrado';

export default function NewBusiness() {
  const auth = useAuth();
  const { setSlug } = useBusiness();
  const [fields, setFields] = useState(initial);
  const [segment, setSegment] = useState<Segment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const [created, setCreated] = useState<Awaited<ReturnType<typeof api.createBusiness>> | null>(null);
  const [alreadyOwner, setAlreadyOwner] = useState(false);
  const owner = auth.memberships.find(member => member.role === 'dono');

  if (!auth.ready) return <View style={[ui.safe, { justifyContent: 'center' }]}>
    <ActivityIndicator color={c.violet} accessibilityLabel="Carregando conta" />
  </View>;
  if (!auth.session) return <Redirect href={{ pathname: '/entrar', params: { depois: 'novo-negocio' } }} />;

  const back = () => router.canGoBack() ? router.back() : router.replace('/perfil');

  if (owner || alreadyOwner) return <Page title="Meu negócio" subtitle={owner?.businessName}>
    <View style={{ marginTop: 24, gap: 12 }}>
      <Text accessibilityLiveRegion="polite" style={ui.text}>{alreadyOwnerMessage}</Text>
      {owner
        ? <Button label="Abrir meu painel" onPress={() => router.replace({ pathname: '/painel', params: { negocio: owner.businessId } })} />
        : <Button label="Atualizar acesso ao painel" disabled={busy} onPress={() => {
            setBusy(true);
            void auth.refresh().finally(() => setBusy(false)).catch(() => {});
          }} />}
      <Button secondary label="Voltar" onPress={back} />
    </View>
  </Page>;

  async function submit() {
    if (lock.current) return;
    const name = fields.name.trim();
    const address = fields.address.trim();
    const city = fields.city.trim();
    const unitName = fields.unitName.trim();
    if (!created) {
      if (name.length < 2) return setError('Escreva o nome do negócio com pelo menos 2 caracteres.');
      if (!segment) return setError('Escolha o segmento do negócio.');
      if (!/^\d{10,11}$/.test(fields.phone)) return setError('Confira o WhatsApp com DDD.');
      if (!unitName) return setError('Escreva o nome da unidade.');
      if (address.length < 3 || city.length < 2) return setError('Preencha o endereço e a cidade.');
    }

    lock.current = true;
    setBusy(true);
    setError('');
    let business = created;
    try {
      if (!business && segment) {
        business = await api.createBusiness({ name, segment, phone: fields.phone, unitName, address, city, district: fields.district.trim() });
        setCreated(business);
      }
      if (!business) return;
      await auth.refresh();
      haptic.success();
      setSlug(business.slug);
      router.replace({ pathname: '/painel', params: { negocio: business.id, boasVindas: '1' } });
    } catch (e) {
      haptic.warning();
      if (!business && e instanceof Error && e.message.includes('ALREADY_OWNER')) {
        setAlreadyOwner(true);
        await auth.refresh().catch(() => {});
      } else {
        setError(business ? 'Seu negócio foi cadastrado. Tente abrir o painel novamente.' : errorMessage(e));
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function input(key: keyof Fields, label: string, maxLength: number) {
    const phone = key === 'phone';
    return <View>
      <Text nativeID={`business-${key}`} style={ui.label}>{label}</Text>
      <TextInput aria-labelledby={`business-${key}`} accessibilityLabel={label} style={ui.input}
        value={phone ? maskPhone(fields[key]) : fields[key]} editable={!busy && !created} maxLength={maxLength}
        keyboardType={phone ? 'phone-pad' : 'default'} autoComplete={phone ? 'tel-national' : undefined}
        onChangeText={value => {
          setError('');
          setFields(current => ({ ...current, [key]: phone ? value.replace(/\D/g, '').slice(0, 11) : value }));
        }} />
    </View>;
  }

  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Page title="Novo negócio" subtitle="Cadastre seu estabelecimento para receber agendamentos.">
      <Tap accessibilityRole="button" accessibilityLabel="Voltar" accessibilityState={{ disabled: busy }} disabled={busy}
        onPress={back}
        style={{ minHeight: 48, alignSelf: 'flex-start', flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <ArrowLeft size={18} color={c.text} /><Text style={ui.rowTitle}>Voltar</Text>
      </Tap>
      {input('name', 'Nome do negócio', 80)}
      <Text accessibilityRole="header" style={ui.label}>Segmento</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {segments.map(id => <Tap key={id} accessibilityRole="button" accessibilityState={{ selected: segment === id }}
          aria-pressed={segment === id} disabled={busy || !!created} onPress={() => { haptic.select(); setError(''); setSegment(id); }}
          style={[ui.chip, { minHeight: 48 }, segment === id && ui.chipOn]}>
          <Text style={[ui.chipText, segment === id && { color: c.bg }]}>{SEGMENT_LABEL[id]}</Text>
        </Tap>)}
      </View>
      {input('phone', 'WhatsApp com DDD', 16)}
      <Section title="Primeira unidade">
        {input('unitName', 'Nome da unidade', 80)}
        {input('address', 'Endereço', 160)}
        {input('district', 'Bairro (opcional)', 80)}
        {input('city', 'Cidade', 80)}
      </Section>
      {!!error && <Notice text={error} />}
      <View style={{ marginTop: 24 }}>
        <Button label={busy ? 'Aguarde…' : created ? 'Abrir painel' : 'Cadastrar negócio'} disabled={busy} onPress={submit} />
      </View>
    </Page>
  </KeyboardAvoidingView>;
}
