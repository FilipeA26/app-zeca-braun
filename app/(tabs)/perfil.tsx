import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { Camera, ChevronRight, Headset, LayoutDashboard, LogOut, Store } from 'lucide-react-native';
import { dateInput, displayDate, parseDate, todayKey } from '@/src/components/gestao/data';
import { useBusiness } from '@/src/components/BusinessContext';
import { useAuth } from '@/src/components/AuthContext';
import { prepareUpload } from '@/src/components/painel/PhotoField';
import { Avatar, Button, Notice, Page, Row, Section, c, maskPhone, ui } from '@/src/components/ui';
import { mySubscriptions, subscriptionStatus, type CustomerSubscription } from '@/src/lib/clube';
import { supabase } from '@/src/lib/supabase';
import type { Profile } from '@/src/lib/types';

const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });

function subscriptionLabel(item: CustomerSubscription) {
  switch (subscriptionStatus(item)) {
    case 'pending': return 'Aguardando Pix';
    case 'expired': return 'Vencido';
    case 'cancelled': return 'Cancelado';
    case 'active': {
      const end = item.period_end ? ' até ' + shortDate.format(new Date(item.period_end)) : '';
      return 'Ativo' + end + ' · ' + item.cuts_used + ' de ' + item.cuts_per_month + ' cortes usados';
    }
  }
}

function Subscriptions({ customerId }: { customerId: string }) {
  const [items, setItems] = useState<CustomerSubscription[]>();
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setError(false);
    mySubscriptions(customerId).then(rows => { if (active) setItems(rows); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [customerId, attempt]));
  return <Section title="Minhas assinaturas" index={2}>
    {error ? <>
      <Notice text="Não foi possível carregar suas assinaturas." />
      <Button label="Tentar novamente" secondary onPress={() => retry(value => value + 1)} />
    </> : !items ? <ActivityIndicator color={c.violet} accessibilityLabel="Carregando assinaturas" /> :
      !items.length ? <Text style={ui.text}>Você ainda não tem assinaturas.</Text> :
      items.map(item => {
        const business = item.business;
        const title = business ? item.plan_name + ' · ' + business.name : item.plan_name;
        const status = subscriptionLabel(item);
        return business?.slug
          ? <Row key={item.id} title={title} detail={status} right={<ChevronRight color={c.muted} size={20} />}
              onPress={() => router.push({ pathname: '/negocio/[slug]', params: { slug: business.slug, tab: 'planos' } })} />
          : <View key={item.id} style={ui.listRow}><View style={{ flex: 1 }}>
              <Text style={ui.rowTitle}>{title}</Text><Text style={ui.detail}>{status}</Text>
            </View></View>;
      })}
  </Section>;
}

function Account({ profile, refresh }: { profile: Profile & { photoUrl?: string; birthdate?: string }; refresh: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email ?? '');
  const [birthdate, setBirthdate] = useState(profile.birthdate ? displayDate(profile.birthdate) : '');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const lock = useRef(false);

  async function update(fields: { name: string; email: string | null; birthdate: string | null } | { photo_url: string }) {
    const { error } = await supabase.from('profiles').update(fields).eq('id', profile.id).select('id').single();
    if (error) throw error;
  }

  async function changePhoto() {
    if (lock.current) return;
    lock.current = true;
    setBusy('Abrindo galeria…');
    setError('');
    setMessage('');
    const bucket = supabase.storage.from('midia');
    let uploaded: string | undefined;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: Platform.OS !== 'web', aspect: [1, 1],
        quality: 0.82, base64: Platform.OS !== 'web',
      });
      if (result.canceled) return;
      setBusy('Salvando foto…');
      const { body, contentType, extension } = await prepareUpload(result.assets[0], true);
      const path = profile.id + '/avatar-' + Date.now() + '.' + extension;
      const { error } = await bucket.upload(path, body, { contentType });
      if (error) throw error;
      uploaded = path;
      await update({ photo_url: bucket.getPublicUrl(path).data.publicUrl });
      uploaded = undefined;
      await refresh();
      setMessage('Foto atualizada.');
    } catch {
      if (uploaded) await bucket.remove([uploaded]).catch(() => {});
      setError('Não foi possível atualizar a foto. Escolha uma imagem JPG ou PNG e tente novamente.');
    } finally {
      lock.current = false;
      setBusy('');
    }
  }

  async function saveProfile() {
    if (lock.current) return;
    const nextName = name.trim();
    const nextEmail = email.trim();
    const birthday = birthdate ? parseDate(birthdate) : null;
    if (birthdate && (!birthday || birthday < '1900-01-01' || birthday > todayKey())) {
      setError('Informe uma data de nascimento válida ou deixe o campo em branco.');
      return;
    }
    if (nextName.length < 2 || (nextEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nextEmail))) {
      setError('Confira o nome e o e-mail antes de salvar.');
      return;
    }
    lock.current = true;
    setBusy('Salvando perfil…');
    setError('');
    setMessage('');
    try {
      await update({ name: nextName, email: nextEmail || null, birthdate: birthday });
      await refresh();
      setEditing(false);
      setMessage('Perfil atualizado.');
    } catch {
      setError('Não foi possível salvar seu perfil. Tente novamente.');
    } finally {
      lock.current = false;
      setBusy('');
    }
  }

  return <Section title="Sua conta">
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 12 }}>
      <Avatar name={profile.name} photo={profile.photoUrl} initials={profile.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()} size={70} />
      <View style={{ flex: 1 }}>
        <Text style={ui.rowTitle}>{profile.name}</Text>
        <Text style={ui.detail}>{maskPhone(profile.phone.slice(2))}</Text>
        {!!profile.email && <Text style={ui.detail}>{profile.email}</Text>}
      </View>
    </View>
    <View style={{ gap: 10 }}>
      <Button label="Trocar foto" secondary disabled={!!busy} icon={<Camera color={c.violet} size={18} />} onPress={() => void changePhoto()} />
      {editing ? <>
        <Text style={ui.detail}>Nome</Text>
        <TextInput accessibilityLabel="Nome" autoComplete="name" editable={!busy} value={name} onChangeText={setName} style={ui.input} maxLength={80} />
        <Text style={ui.detail}>E-mail opcional</Text>
        <TextInput accessibilityLabel="E-mail opcional" autoComplete="email" keyboardType="email-address" autoCapitalize="none"
          editable={!busy} value={email} onChangeText={setEmail} style={ui.input} maxLength={120} />
        <Text style={ui.detail}>Data de nascimento opcional</Text>
        <TextInput accessibilityLabel="Data de nascimento opcional" placeholder="DD/MM/AAAA" placeholderTextColor={c.muted}
          keyboardType="number-pad" editable={!busy} value={birthdate} onChangeText={value => setBirthdate(dateInput(value))} style={ui.input} maxLength={10} />
        <Text style={ui.detail}>Celular · {maskPhone(profile.phone.slice(2))}</Text>
        <Button label="Salvar perfil" disabled={!!busy} onPress={() => void saveProfile()} />
        <Button label="Cancelar edição" secondary disabled={!!busy} onPress={() => { setEditing(false); setError(''); }} />
      </> : <Button label="Editar perfil" secondary disabled={!!busy} onPress={() => {
        setName(profile.name);
        setEmail(profile.email ?? '');
        setBirthdate(profile.birthdate ? displayDate(profile.birthdate) : '');
        setError('');
        setMessage('');
        setEditing(true);
      }} />}
      {!!busy && <Text accessibilityLiveRegion="polite" style={ui.detail}>{busy}</Text>}
      {!!message && <Text accessibilityLiveRegion="polite" style={ui.detail}>{message}</Text>}
      {!!error && <Notice text={error} />}
    </View>
  </Section>;
}

export default function ProfileScreen() {
  const { business } = useBusiness();
  const { ready, session, profile, memberships, refresh, signOut } = useAuth();
  const [exitError, setExitError] = useState(false);
  const owners = session ? memberships.filter(member => member.role === 'dono') : [];
  const teams = session ? memberships.filter(member => member.role === 'equipe') : [];
  const firstName = profile?.name.trim().split(/\s+/)[0];
  const login = () => router.push({ pathname: '/entrar', params: { voltar: '1' } });

  return <Page title={session && firstName ? 'Olá, ' + firstName : 'Perfil'}>
    {!ready ? <ActivityIndicator color={c.violet} /> : session ?
      profile?.id === session.user.id ? <Account key={'conta-' + profile.id} profile={profile} refresh={refresh} /> :
        <Section title="Sua conta"><Notice text="Não foi possível carregar seu perfil." /><Button label="Tentar novamente" onPress={() => void refresh()} /></Section>
      : <Section title="Sua conta">
          <Text style={ui.text}>Entre para acompanhar seus horários e assinaturas.</Text>
          <Button label="Entrar ou criar conta" onPress={login} />
        </Section>}
    {session && <Subscriptions key={'assinaturas-' + session.user.id} customerId={session.user.id} />}
    {ready && <Section title="Seu negócio" index={3}>
      {owners.length ? owners.map(owner => <Row key={'dono-' + owner.businessId} title="Meu painel" detail={owner.businessName}
        right={<LayoutDashboard color={c.violet} size={20} />} onPress={() => router.push({ pathname: '/painel', params: { negocio: owner.businessId } })} />)
        : <Row title="Cadastrar minha barbearia" detail="Receba agendamentos pelo app" right={<Store color={c.violet} size={20} />}
            onPress={() => router.push(session ? '/novo-negocio' : { pathname: '/entrar', params: { depois: 'novo-negocio' } })} />}
      {teams.map(team => <Row key={'equipe-' + team.businessId} title={team.businessName} detail="Equipe · agenda ao vivo" right={<LayoutDashboard color={c.muted} size={20} />}
        onPress={() => router.push({ pathname: '/painel', params: { negocio: team.businessId } })} />)}
    </Section>}
    <Section title="Ajuda" index={4}>
      <Row title={'Falar com ' + business.name} detail="WhatsApp, telefone, endereço" onPress={() => router.push('/contato')} right={<Headset color={c.muted} size={20} />} />
    </Section>
    {session && <View style={{ marginTop: 20 }}>
      <Row title="Sair" right={<LogOut color={c.muted} size={20} />} onPress={() => { setExitError(false); void signOut().catch(() => setExitError(true)); }} />
      {exitError && <Notice text="Não foi possível sair. Tente novamente." />}
    </View>}
  </Page>;
}
