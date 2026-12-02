import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { Reveal } from '@/src/components/Reveal';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, router } from 'expo-router';
import { ChevronLeft, Pencil, Users } from 'lucide-react-native';
import { api, errorMessage } from '@/src/lib/api';
import { atLocalTime, getAvailableSlots, getBookableDays, localDateKey } from '@/src/lib/slots';
import type { Appointment } from '@/src/lib/types';
import { useBooking } from '@/src/components/BookingContext';
import { useBusiness } from '@/src/components/BusinessContext';
import { useAuth } from '@/src/components/AuthContext';
import { ServiceList } from '@/src/components/ServiceList';
import { Section, Choice, Button, Notice, Tap, Avatar, ui, c, useSurface, useStageScene, dateLabel, timeLabel, maskPhone, priceLabel, durationLabel } from '@/src/components/ui';
import { haptic } from '@/src/lib/haptics';
import { enterFade } from '@/src/motion';
import { CalendarSheet } from '@/src/components/CalendarSheet';
import { theme } from '@/src/theme';

const STRIP_DAYS = 14;
const PERIODS = [['manha', 'Manhã'], ['tarde', 'Tarde'], ['noite', 'Noite']] as const;

export default function Booking() {
  const { draft: d, update, toggleService, services, bundle, setLast, resetBooking } = useBooking();
  const { business, units, barbers } = useBusiness();
  const { session, profile } = useAuth();
  const unit = units.find(u => u.id === d.unitId) ?? units[0];
  const team = barbers.filter(b => b.unitId === unit.id);
  const scene = useStageScene();
  const surface = useSurface();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [reload, setReload] = useState(0);
  const [calendar, setCalendar] = useState(false);
  const [editServices, setEditServices] = useState(services.length === 0);
  const lock = useRef(false);

  const days = getBookableDays(unit, new Date()).map(({ date, closed }) => ({ key: localDateKey(date), closed }));
  const strip = days.slice(0, STRIP_DAYS);
  const picked = days.find(day => day.key === d.dateKey);
  if (picked && !strip.some(day => day.key === picked.key)) { strip.push(picked); strip.sort((a, b) => a.key.localeCompare(b.key)); }

  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true); setError('');
    const from = atLocalTime(d.dateKey, '00:00');
    const to = new Date(from.getTime() + 86400000);
    api.busy(unit.id, from.toISOString(), to.toISOString())
      // Ao remarcar, o horário antigo não bloqueia o novo (o servidor cancela os dois juntos).
      .then(a => { if (active) setAppointments(a.filter(x => x.id !== d.rescheduleId)); })
      .catch(() => { if (active) setError('Não foi possível carregar os horários. Verifique a internet e tente de novo.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [unit.id, d.dateKey, reload, d.rescheduleId]));

  const slots = bundle && !loading && !error ? getAvailableSlots({ unit, service: bundle, barberId: d.barberId, date: atLocalTime(d.dateKey, '12:00'), appointments, barbers, now: new Date() }) : [];
  useEffect(() => {
    if (!loading && !error && d.startsAt && !slots.some(s => s.startsAt === d.startsAt)) update({ startsAt: '' });
  }, [loading, appointments, bundle?.id, d.dateKey, d.barberId]);

  const ready = !!bundle && !!d.startsAt && slots.some(s => s.startsAt === d.startsAt) && !busy && !loading && !error;
  const valid = ready && !!session && !!profile;

  async function confirm() {
    if (!ready || lock.current) return;
    if (!session) { router.push({ pathname: '/entrar', params: { voltar: '1' } }); return; }
    lock.current = true; setBusy(true); setSubmitError('');
    try {
      const appointment = await api.book({ unitId: unit.id, serviceIds: d.serviceIds, barberId: d.barberId, startsAt: d.startsAt, rescheduleId: d.rescheduleId });
      haptic.success();
      setLast({ ...appointment, businessName: business.name, businessSlug: business.slug, unitName: unit.name, unitAddress: unit.address, barberName: barbers.find(b => b.id === appointment.barberId)?.name });
      const rescheduled = !!d.rescheduleId;
      resetBooking();
      router.replace({ pathname: '/confirmado', params: { id: appointment.id, remarcado: rescheduled ? '1' : '' } });
    } catch (e) {
      const message = errorMessage(e);
      const conflict = e instanceof Error && /SLOT_TAKEN|INVALID_TIME/.test(e.message);
      setSubmitError(message);
      haptic.warning();
      if (conflict) { update({ startsAt: '' }); setReload(v => v + 1); }
    } finally { lock.current = false; setBusy(false); }
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const footer = <View style={[s.summary, { backgroundColor: scene ? surface : c.barGlass }]}>
    {!!submitError && <Notice text={submitError} />}
    {bundle
      ? <View style={s.sumRow}>
          <View style={{ flex: 1 }}>
            <Animated.Text key={d.startsAt || 'none'} entering={enterFade} style={s.sumTitle} numberOfLines={1}>{d.startsAt ? `${dateLabel(d.dateKey)} às ${timeLabel(d.startsAt)}` : 'Escolha o horário'}</Animated.Text>
            <Text style={ui.detail}>{durationLabel(bundle.durationMin)} · {priceLabel(bundle.price)} · pague no local</Text>
          </View>
        </View>
      : <Text style={ui.detail}>Escolha pelo menos um serviço.</Text>}
    <Button
      label={busy ? 'Confirmando…' : !session && ready ? 'Entrar para confirmar' : d.rescheduleId ? 'Confirmar remarcação' : 'Confirmar agendamento'}
      disabled={!ready} onPress={confirm} />
  </View>;

  return <SafeAreaView style={[ui.safe, scene]} edges={['top', 'bottom']}>
    <View style={s.header}>
      <Tap accessibilityRole="button" accessibilityLabel="Voltar" onPress={back} scaleTo={0.9} style={s.back}><ChevronLeft color={c.text} size={22} /></Tap>
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={s.title}>{d.rescheduleId ? 'Remarcar' : 'Agendar'}</Text>
        <Text style={ui.detail} numberOfLines={1}>{business.name} · {unit.name}</Text>
      </View>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.page}>
      {units.length > 1 && !d.rescheduleId && <Section index={1} title="Unidade">
        <View style={s.wrap}>{units.map(u => <Choice key={u.id} label={u.name} detail={u.district === u.name || !u.district ? u.address : u.district} selected={unit.id === u.id} onPress={() => { haptic.select(); update({ unitId: u.id, barberId: null, startsAt: '' }); }} style={[s.unit, unit.id === u.id && s.unitOn]} />)}</View>
      </Section>}

      <Section index={2} title="Serviços">
        {editServices || !services.length
          ? <><ServiceList selected={d.serviceIds} onToggle={toggleService} bleed={24} />{services.length > 0 && <View style={{ marginTop: 16 }}><Button label="Pronto" secondary onPress={() => setEditServices(false)} /></View>}</>
          : <>
              {services.map(v => <View key={v.id} style={s.line}><Text style={s.lineName}>{v.name}</Text><Text style={ui.detail}>{durationLabel(v.durationMin)}</Text><Text style={s.linePrice}>{priceLabel(v.price)}</Text></View>)}
              <Tap accessibilityRole="button" onPress={() => setEditServices(true)} style={s.edit}><Pencil size={16} color={c.violet} /><Text style={s.editText}>Alterar serviços</Text></Tap>
            </>}
      </Section>

      {!!bundle && <>
        <Section index={1} title="Profissional">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingTop: 6, paddingBottom: 12 }}>
            {[{ id: null as string | null, name: 'Primeiro disponível', photo: undefined as string | undefined }, ...team].map(b => {
              const on = d.barberId === b.id;
              return <Tap key={b.id ?? 'any'} accessibilityRole="button" accessibilityLabel={b.id ? b.name : 'Primeiro disponível'} accessibilityState={{ selected: on }} aria-pressed={on} scaleTo={0.94}
                onPress={() => { if (!on) haptic.select(); update({ barberId: b.id, startsAt: '' }); }} style={s.person}>
                {b.id ? <Avatar name={b.name} photo={b.photo} size={64} selected={on} />
                  : <View style={[s.avatar, on && s.avatarOn]}><Users size={24} color={on ? c.bg : c.text} /></View>}
                <Text style={[s.personName, on && { color: c.text }]} numberOfLines={2}>{b.id ? b.name : 'Primeiro\ndisponível'}</Text>
              </Tap>;
            })}
          </ScrollView>
        </Section>

        <Section index={2} title="Data">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 10 }}>
            {strip.map(({ key, closed }) => {
              const on = d.dateKey === key;
              return <Tap key={key} accessibilityRole="button" accessibilityLabel={`${dateLabel(key, 'EEEE, d MMMM')}${closed ? ', fechado' : ''}`} accessibilityState={{ selected: on, disabled: closed }} aria-pressed={on}
                disabled={closed} scaleTo={0.94} onPress={() => { if (!on) haptic.select(); update({ dateKey: key, startsAt: '' }); }}
                style={[s.day, { backgroundColor: surface }, on && s.lit, closed && { opacity: 0.32 }]}>
                <Text style={[s.dayWeek, on && { color: c.bg }]}>{dateLabel(key, 'EEEEEE')}</Text>
                <Text style={[s.dayNum, on && { color: c.bg }]}>{dateLabel(key, 'd')}</Text>
                <Text style={[s.dayMonth, on && { color: c.bg }]}>{closed ? 'fechado' : dateLabel(key, 'MMM')}</Text>
              </Tap>;
            })}
            <Tap accessibilityRole="button" accessibilityLabel="Escolher outra data no calendário" scaleTo={0.94} onPress={() => setCalendar(true)} style={[s.day, s.more]}>
              <Text style={s.dayWeek}>outra</Text>
              <Text style={[s.dayNum, { fontSize: 22 }]}>data</Text>
              <Text style={s.dayMonth}>calendário</Text>
            </Tap>
          </ScrollView>
          <CalendarSheet visible={calendar} days={days} selected={d.dateKey} onClose={() => setCalendar(false)} onSelect={key => { haptic.select(); update({ dateKey: key, startsAt: '' }); setCalendar(false); }} />
        </Section>

        <Section index={3} title="Horário">
          {loading ? <ActivityIndicator accessibilityLabel="Carregando horários" color={c.violet} />
            : error ? <><Notice text={error} /><Button label="Tentar novamente" secondary onPress={() => setReload(v => v + 1)} /></>
            : slots.length === 0 ? <Text style={ui.detail}>Sem horários livres neste dia{d.barberId ? ' com esse profissional' : ''}. Tente outra data.</Text>
            : PERIODS.map(([period, label]) => {
                const items = slots.filter(slot => slot.period === period);
                return items.length > 0 && <Reveal key={`${period}-${d.dateKey}-${d.barberId}`} index={PERIODS.findIndex(p => p[0] === period)} style={{ marginBottom: 18 }}>
                  <Text style={[ui.label, { marginTop: 0 }]}>{label}</Text>
                  <View style={s.grid}>{items.map(slot => <Choice filled key={slot.startsAt} label={slot.label} selected={d.startsAt === slot.startsAt} onPress={() => { if (d.startsAt !== slot.startsAt) haptic.select(); update({ startsAt: slot.startsAt }); }} style={[s.slot, { backgroundColor: surface }, d.startsAt === slot.startsAt && s.lit]} />)}</View>
                </Reveal>;
              })}
        </Section>

        {!!d.startsAt && <Section index={1} title="Seus dados">
          {session && profile
            ? <View style={s.line}>
                <View style={{ flex: 1 }}><Text style={s.lineName}>{profile.name}</Text><Text style={ui.detail}>{maskPhone(profile.phone.slice(2))}</Text></View>
              </View>
            : <>
                <Text style={ui.detail}>Para o estabelecimento saber quem vem, entre ou crie sua conta (celular e senha). O horário escolhido fica guardado.</Text>
                <View style={{ marginTop: 14 }}><Button label="Entrar ou criar conta" secondary onPress={() => router.push({ pathname: '/entrar', params: { voltar: '1' } })} /></View>
              </>}
        </Section>}
      </>}
    </ScrollView>
    {footer}
  </SafeAreaView>;
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, width: '100%', maxWidth: 520, alignSelf: 'center' },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, alignItems: 'center', justifyContent: 'center', marginRight: 6 },
  title: { fontFamily: theme.fonts.display, fontSize: 34, lineHeight: 40, color: c.text },
  wrap: { flexDirection: 'row', gap: 8 },
  unit: { flex: 1, borderWidth: 1, borderColor: c.line, borderRadius: 16 },
  unitOn: { borderColor: c.violet },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  lineName: { flex: 1, fontFamily: theme.fonts.medium, fontSize: 15, color: c.text },
  linePrice: { fontFamily: theme.fonts.medium, fontSize: 15, color: c.text, minWidth: 56, textAlign: 'right', fontVariant: ['tabular-nums'] },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  editText: { fontFamily: theme.fonts.bold, fontSize: 14, color: c.violet },
  person: { width: 88, minHeight: 112, alignItems: 'center', gap: 8 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center' },
  avatarOn: { backgroundColor: c.violet, borderColor: c.violet, ...ui.halo },
  personName: { fontFamily: theme.fonts.medium, fontSize: 13, lineHeight: 18, color: c.muted, textAlign: 'center' },
  summary: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.lineStrong, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20, gap: 12, width: '100%', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  sumRow: { flexDirection: 'row', alignItems: 'center' },
  sumTitle: { fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 30, color: c.text },
  day: { width: 68, minHeight: 96, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line },
  dayWeek: { fontFamily: theme.fonts.medium, fontSize: 13, color: c.muted },
  dayNum: { fontFamily: theme.fonts.display, fontSize: 30, lineHeight: 34, color: c.text },
  dayMonth: { fontFamily: theme.fonts.body, fontSize: 12, color: c.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  slot: { width: '31.5%', minHeight: 50, alignItems: 'center', borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line },
  lit: { backgroundColor: c.violet, borderColor: c.violet, ...ui.halo },
  more: { backgroundColor: 'transparent', borderWidth: 1, borderColor: c.lineStrong, borderStyle: 'dashed' },
});
