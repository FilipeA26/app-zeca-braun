import { useCallback, useState } from 'react';
import { View, Text, Modal, StyleSheet, ActivityIndicator } from 'react-native';
import { CustomerChange, latestChanges, type Change } from '@/src/components/CustomerChange';
import { supabase } from '@/src/lib/supabase';
import { Reveal } from '@/src/components/Reveal';
import { haptic } from '@/src/lib/haptics';
import { router, useFocusEffect } from 'expo-router';
import { api, errorMessage } from '@/src/lib/api';
import type { Appointment } from '@/src/lib/types';
import { calendarUrl, directionsUrl, whatsappUrl } from '@/src/lib/links';
import { localDateKey } from '@/src/lib/slots';
import { Segmented } from '@/src/components/Segmented';
import { reviewedAppointments } from '@/src/lib/reviews';
import { useAuth } from '@/src/components/AuthContext';
import { Page, Section, Button, Notice, Tap, ui, c, appointmentLabel, appointmentNames, dateLabel, timeLabel, priceLabel, openUrl } from '@/src/components/ui';
import { theme } from '@/src/theme';

const STATUS: Record<Appointment['status'], string> = { confirmed: 'Confirmado', cancelled: 'Cancelado', done: 'Realizado', no_show: 'Não compareceu' };

export default function Agenda() {
  const { session } = useAuth();
  return <CustomerAgenda key={session?.user.id ?? 'guest'} />;
}

function CustomerAgenda() {
  const { session, ready } = useAuth();
  const [tab, setTab] = useState<'next' | 'past'>('next');
  const [reviews, setReviews] = useState<Set<string>>();
  const [reviewsError, setReviewsError] = useState(false);
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [changes, setChanges] = useState<Map<string, Change>>();
  const [changeError, setChangeError] = useState(false);
  const refresh = useCallback(() => setReload(v => v + 1), []);
  const customer = session?.user.id;
  useFocusEffect(useCallback(() => {
    if (!customer) return;
    const channel = supabase.channel('customer-changes-' + customer)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'change_requests',
        filter: 'customer_id=eq.' + customer }, refresh)
      .subscribe(status => { if (status === 'SUBSCRIBED') refresh(); });
    return () => { void supabase.removeChannel(channel); };
  }, [customer, refresh]));

  const [target, setTarget] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    setError('');
    setReviews(undefined);
    setReviewsError(false);
    if (!session) { setItems([]); setLoading(false); return; }
    latestChanges(session.user.id).then(result => {
      if (active) { setChanges(result); setChangeError(false); }
    }).catch(() => { if (active) setChangeError(true); });
    reviewedAppointments(session.user.id).then(result => { if (active) setReviews(result); })
      .catch(() => { if (active) setReviewsError(true); });
    setLoading(true);
    api.mine()
      .then(a => { if (active) setItems(a); })
      .catch(e => { if (active) setError(errorMessage(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session?.user.id, reload]));

  async function cancel() {
    if (!target || cancelling) return;
    setCancelling(true); setError('');
    try {
      await api.cancel(target.id);
      haptic.warning();
      setItems(v => v.map(a => (a.id === target.id ? { ...a, status: 'cancelled' } : a)));
      setTarget(null);
    } catch (e) { setError(errorMessage(e)); } finally { setCancelling(false); }
  }

  function rebook(a: Appointment, reschedule: boolean) {
    if (!a.businessSlug) return;
    router.push({ pathname: '/agendar', params: { negocio: a.businessSlug, anterior: a.id, remarcar: reschedule ? '1' : '' } });
  }

  const now = Date.now();
  const next = items.filter(a => a.status === 'confirmed' && Date.parse(a.endsAt) > now);
  const past = items.filter(a => !next.includes(a)).slice().reverse();

  const row = (a: Appointment, i: number) => {
    const upcoming = next.includes(a);
    const names = appointmentNames(a);
    const place = { address: a.unitAddress ?? '', district: a.unitDistrict ?? '', city: a.unitCity ?? '', lat: a.unitLat, lng: a.unitLng };
    return <Reveal key={a.id} index={i} style={[ui.row, !upcoming && { opacity: 0.78 }]}>
      <View style={s.head}>
        <Text style={[s.date, a.status === 'cancelled' && s.struck]}>{dateLabel(localDateKey(new Date(a.startsAt)))}</Text>
        <Text style={[s.time, a.status === 'cancelled' && s.struck]}>{timeLabel(a.startsAt)}</Text>
      </View>
      <Text style={s.biz}>{a.businessName ?? 'Estabelecimento'}{a.unitName ? ` · ${a.unitName}` : ''}</Text>
      <Text style={ui.detail}>{names || 'Serviço'} · {priceLabel(a.price ?? null)}{a.barberName ? ` · com ${a.barberName}` : ''}</Text>
      <View style={s.statusRow}><View style={[s.dot, { backgroundColor: a.status === 'cancelled' || a.status === 'no_show' ? c.danger : upcoming ? c.violet : c.muted }]} /><Text style={s.status}>{STATUS[a.status]}</Text></View>
      {upcoming && a.businessId && changes && !changeError &&
        <CustomerChange key={changes.get(a.id)?.id + '-' + changes.get(a.id)?.status}
          a={a} change={changes.get(a.id)} refresh={refresh} />}
      {upcoming
        ? <View style={s.links}>
            {!!a.businessSlug && <Link label="Remarcar" onPress={() => rebook(a, true)} />}
            {!!a.contactPhone && <Link label="Falar com o local" onPress={() => openUrl(whatsappUrl(a.contactPhone!, `Olá! Sobre meu horário de ${appointmentLabel(a.startsAt)} (${names}).`))} />}
            {!!place.address && <Link label="Rotas" onPress={() => openUrl(directionsUrl(place, a.businessName))} />}
            <Link label="Salvar na agenda" onPress={() => openUrl(calendarUrl({ title: `${a.businessName ?? ''} · ${names}`, startsAt: a.startsAt, endsAt: a.endsAt, location: [a.unitAddress, a.unitCity].filter(Boolean).join(', ') }))} />
            <Link label="Cancelar" danger onPress={() => setTarget(a)} />
          </View>
        : <View style={s.links}>
          {!!a.businessSlug && <Link label="Agendar de novo" onPress={() => rebook(a, false)} />}
          {a.status === 'confirmed' && Date.parse(a.endsAt) < now && reviews && !reviews.has(a.id)
            && <Link label="Avaliar" onPress={() => router.push({ pathname: '/avaliar', params: { appointment: a.id } })} />}
        </View>}
    </Reveal>;
  };

  if (ready && !session) return <Page title="Agendamentos" subtitle="Seus horários em qualquer estabelecimento, num lugar só.">
    <Section index={1} title="Entre para ver seus horários">
      <Text style={ui.text}>Com a conta, seus agendamentos ficam salvos mesmo se você trocar de celular.</Text>
      <View style={{ marginTop: 20, gap: 12 }}>
        <Button label="Entrar ou criar conta" onPress={() => router.push('/entrar')} />
        <Button label="Ver horários livres" secondary onPress={() => router.navigate('/buscar')} />
      </View>
    </Section>
  </Page>;

  return <Page title="Agendamentos">
    {!!error && <><Notice text={error} /><Button label="Tentar novamente" onPress={() => setReload(v => v + 1)} secondary /></>}
    {loading && !items.length && <ActivityIndicator accessibilityLabel="Buscando seus horários" color={c.violet} style={{ marginTop: 24 }} />}
    {ready && (!loading || items.length > 0) && <>
      <Segmented variant="pill" value={tab} onChange={setTab} style={{ alignSelf: 'flex-start', marginBottom: 16 }}
        items={[{ id: 'next', label: `Próximos (${next.length})` }, { id: 'past', label: `Passados (${past.length})` }]} />
      {tab === 'next' && changeError && next.length > 0 &&
        <Button secondary label="Falha ao consultar pedidos. Tentar novamente" onPress={refresh} />}
      {tab === 'next' ? next.length ? next.map(row) : <>
        <Text style={ui.detail}>Nenhum horário marcado.</Text>
        <View style={{ marginTop: 16 }}><Button label="Buscar estabelecimentos" onPress={() => router.navigate('/buscar')} /></View>
      </> : past.length ? past.map(row) : <Text style={ui.detail}>Seus horários anteriores aparecem aqui.</Text>}
      {tab === 'past' && reviewsError && <>
        <Notice text="Não foi possível consultar suas avaliações." />
        <Button secondary label="Tentar consultar avaliações novamente" onPress={() => setReload(v => v + 1)} />
      </>}
    </>}

    <Modal visible={!!target} transparent animationType="fade" statusBarTranslucent onRequestClose={() => { if (!cancelling) setTarget(null); }}>
      <View style={s.overlay}><View accessibilityViewIsModal style={s.dialog}>
        <Text accessibilityRole="header" style={ui.heading}>Cancelar horário?</Text>
        <Text style={[ui.text, { marginBottom: 20 }]}>{target ? appointmentLabel(target.startsAt) : ''}{'\n'}O horário volta a ficar livre e o estabelecimento vê o cancelamento na hora.</Text>
        {!!error && <Notice text={error} />}
        <View style={{ gap: 12 }}>
          <Button label={cancelling ? 'Cancelando…' : 'Sim, cancelar'} danger disabled={cancelling} onPress={cancel} />
          <Button label="Manter horário" secondary disabled={cancelling} onPress={() => setTarget(null)} />
        </View>
      </View></View>
    </Modal>
  </Page>;
}

function Link({ label, onPress, danger = false }: { label: string; onPress: () => void; danger?: boolean }) {
  return <Tap accessibilityRole="button" onPress={onPress} scaleTo={0.94} style={s.link}>
    <Text style={[s.linkText, danger && { color: c.danger }]}>{label}</Text>
  </Tap>;
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  date: { fontFamily: theme.fonts.display, fontSize: 26, lineHeight: 32, color: c.text },
  time: { fontFamily: theme.fonts.medium, fontSize: 17, color: c.text, fontVariant: ['tabular-nums'] },
  biz: { fontFamily: theme.fonts.medium, fontSize: 14, lineHeight: 20, color: c.text },
  struck: { textDecorationLine: 'line-through', color: c.muted },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  status: { fontFamily: theme.fonts.medium, fontSize: 13, lineHeight: 20, color: c.text },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: theme.fonts.bold, fontSize: 14, color: c.violet },
  overlay: { flex: 1, backgroundColor: c.scrim, justifyContent: 'center', padding: 24 },
  dialog: { backgroundColor: c.surface, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong, padding: 24, width: '100%', maxWidth: 450, alignSelf: 'center' },
});
