import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { Check, ChevronLeft, Users, X } from 'lucide-react-native';
import { useAuth } from '@/src/components/AuthContext';
import { useBooking } from '@/src/components/BookingContext';
import { useBusiness } from '@/src/components/BusinessContext';
import { CalendarSheet } from '@/src/components/CalendarSheet';
import { useRestrictions } from '@/src/lib/customerServices';
import { ServiceList } from '@/src/components/ServiceList';
import { Avatar, Button, Choice, Notice, Page, Tap, c, dateLabel, durationLabel, maskPhone, priceLabel, timeLabel, ui, useStageScene, useSurface } from '@/src/components/ui';
import { BOOKING_WINDOW_DAYS } from '@/src/data/hours';
import { api, errorMessage } from '@/src/lib/api';
import { haptic } from '@/src/lib/haptics';
import { atLocalTime, findNextFreeSlot, getAvailableSlots, getBookableDays, localDateKey } from '@/src/lib/slots';
import type { Appointment } from '@/src/lib/types';
import { enterFade } from '@/src/motion';
import { theme } from '@/src/theme';

const subjects = ['Escolha os serviços', 'Escolha o profissional', 'Escolha a data e o horário', 'Revise o agendamento'];
const periods = [['manha', 'Manhã'], ['tarde', 'Tarde'], ['noite', 'Noite']] as const;
const dayMs = 86_400_000;
type BusyResult = { key: string; items: Appointment[]; failed: boolean };
type Exit = 'close' | { id: string; rescheduled: boolean };

function useOccupied(unitId: string | undefined, dateKey: string, days: number, reschedule: string | null, enabled: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<BusyResult>();
  const key = `${unitId}:${dateKey}:${days}:${reschedule}:${attempt}`;
  useFocusEffect(useCallback(() => {
    if (!enabled || !unitId) return;
    let active = true;
    setResult(undefined);
    const from = atLocalTime(dateKey, '00:00');
    api.busy(unitId, from.toISOString(), new Date(from.getTime() + days * dayMs).toISOString())
      .then(items => { if (active) setResult({ key, items: items.filter(item => item.id !== reschedule), failed: false }); })
      .catch(() => { if (active) setResult({ key, items: [], failed: true }); });
    return () => { active = false; };
  }, [dateKey, days, enabled, key, reschedule, unitId]));
  return { data: result?.key === key ? result : undefined, retry: () => setAttempt(current => current + 1) };
}

export default function BookingRoute() {
  const { negocio, anterior, remarcar } = useLocalSearchParams<{ negocio?: string; anterior?: string; remarcar?: string }>();
  const { business, switching, failed, setSlug, reload } = useBusiness();
  useFocusEffect(useCallback(() => { if (negocio) setSlug(negocio); }, [negocio, setSlug]));
  if (switching || (negocio && negocio !== business.slug)) return <Page title="Agendar horário">
    {failed ? <>
      <Notice text="Não foi possível carregar o estabelecimento." />
      <Button label="Tentar novamente" onPress={reload} />
    </> : <ActivityIndicator accessibilityLabel="Carregando estabelecimento" color={c.violet} />}
    <Button label="Voltar" secondary onPress={() => router.canGoBack() ? router.back() : router.replace('/buscar')} />
  </Page>;
  return anterior ? <RepeatBooking key={anterior} id={anterior} reschedule={remarcar === '1'} /> : <Booking />;
}

function RepeatBooking({ id, reschedule }: { id: string; reschedule: boolean }) {
  const { business, units } = useBusiness();
  const { update, setUnit } = useBooking();
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (loaded) return;
    let active = true;
    setError('');
    api.mine().then(items => {
      if (!active) return;
      const appointment = items.find(item => item.id === id && item.businessSlug === business.slug);
      if (!appointment) { setError('Agendamento não encontrado.'); return; }
      const unit = units.find(item => item.id === appointment.unitId) ?? units[0];
      if (!unit) { setError('Este estabelecimento ainda não tem unidades disponíveis.'); return; }
      setUnit(unit.id);
      update({
        unitId: unit.id, serviceIds: appointment.serviceIds ?? [appointment.serviceId],
        barberId: unit.id === appointment.unitId ? appointment.barberId : null,
        startsAt: '', dateKey: localDateKey(new Date()), rescheduleId: reschedule ? appointment.id : null,
      });
      setLoaded(true);
    }).catch(cause => { if (active) setError(errorMessage(cause)); });
    return () => { active = false; };
  }, [id, reschedule, business.slug, units, attempt, loaded]);

  if (loaded) return <Booking />;
  return <Page title="Agendar horário">
    {error ? <><Notice text={error} /><Button label="Tentar novamente" onPress={() => setAttempt(value => value + 1)} /></>
      : <ActivityIndicator accessibilityLabel="Carregando agendamento" color={c.violet} />}
    <Button label="Voltar" secondary onPress={() => router.canGoBack() ? router.back() : router.replace('/agenda')} />
  </Page>;
}

function Booking() {
  const { passo } = useLocalSearchParams<{ passo?: string }>();
  const { draft, update, toggleService, services, bundle, setLast, resetBooking } = useBooking();
  const { business, units, barbers, switching } = useBusiness();
  const { ready: authReady, session, profile } = useAuth();
  const unit = units.find(item => item.id === draft.unitId) ?? units[0];
  const { off, retry } = useRestrictions(business.id);
  const chosen = barbers.find(b => b.id === draft.barberId);
  const blocked = chosen && off?.get(chosen.id);
  const team = barbers.filter(person => person.unitId === unit?.id && off &&
    services.every(service => !off.get(person.id)?.has(service.id)));
  const scene = useStageScene();
  const surface = useSurface();
  const [step, setStep] = useState(() => bundle ? passo === '3' ? 3 : passo === '2' ? 2 : 1 : 1);
  const [professionalChosen, setProfessionalChosen] = useState(() => draft.barberId !== null || passo === '3');
  const [calendar, setCalendar] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [exit, setExit] = useState<Exit>();
  const lock = useRef(false);

  const now = new Date();
  const today = localDateKey(now);
  const days = unit ? getBookableDays(unit, now).map(({ date, closed }) => ({ key: localDateKey(date), closed })) : [];
  const date = days.some(day => day.key === draft.dateKey) ? draft.dateKey : today;
  const strip = days.slice(0, 14);
  const picked = days.find(day => day.key === date);
  if (picked && !strip.some(day => day.key === date)) strip.push(picked);
  const nextByPerson = useOccupied(unit?.id, today, BOOKING_WINDOW_DAYS + 1, draft.rescheduleId, step === 2);
  const dayBusy = useOccupied(unit?.id, date, 1, draft.rescheduleId, step >= 3);
  const slots = unit && bundle && team.length && dayBusy.data && !dayBusy.data.failed
    ? getAvailableSlots({ unit, service: bundle, barberId: draft.barberId, date: atLocalTime(date, '12:00'), appointments: dayBusy.data.items, barbers: team, now })
    : [];
  const validSlot = slots.some(slot => slot.startsAt === draft.startsAt);
  const validServices = Boolean(bundle && services.length <= 10);

  usePreventRemove(!exit && (step > 1 || busy), () => {
    if (!lock.current) { setSubmitError(''); setStep(value => Math.max(1, value - 1)); }
  });

  useEffect(() => {
    if (!exit) return;
    if (exit === 'close') {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } else {
      resetBooking();
      router.replace({ pathname: '/confirmado', params: { id: exit.id, remarcado: exit.rescheduled ? '1' : '' } });
    }
  }, [exit]);

  function back() {
    if (lock.current) return;
    setSubmitError('');
    if (step > 1) setStep(step - 1);
    else setExit('close');
  }

  function selectDate(key: string) {
    if (key !== date) haptic.select();
    update({ dateKey: key, startsAt: '' });
    setSubmitError('');
  }

  async function confirm() {
    if (!unit || !validServices || !validSlot || lock.current || !authReady || switching) return;
    if (!session) { router.push({ pathname: '/entrar', params: { voltar: '1' } }); return; }
    lock.current = true;
    setBusy(true);
    setSubmitError('');
    try {
      const appointment = await api.book({ unitId: unit.id, serviceIds: services.map(service => service.id), barberId: draft.barberId,
        startsAt: draft.startsAt, rescheduleId: draft.rescheduleId });
      haptic.success();
      setLast({ ...appointment, businessName: business.name, businessSlug: business.slug, unitName: unit.name,
        unitAddress: unit.address, barberName: barbers.find(person => person.id === appointment.barberId)?.name });
      setExit({ id: appointment.id, rescheduled: Boolean(draft.rescheduleId) });
    } catch (error) {
      if (error instanceof Error && /STAFF_CANNOT_SERVICE|NO_STAFF_FOR_SERVICE/.test(error.message)) {
        retry();
        setStep(1);
        update({ startsAt: '' });
        setSubmitError(error.message.includes('NO_STAFF_FOR_SERVICE')
          ? 'Ninguém faz essa combinação. Ajuste os serviços.'
          : 'Esse profissional não faz todos os serviços. Troque de profissional ou ajuste a seleção.');
      } else setSubmitError(errorMessage(error));
      haptic.warning();
      if (error instanceof Error && /SLOT_TAKEN|INVALID_TIME/.test(error.message)) {
        update({ startsAt: '' });
        dayBusy.retry();
        setStep(3);
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const names = services.length === 1 ? '1 serviço' : `${services.length} serviços`;
  const allowed = !switching && !busy && Boolean(unit) && (
    step === 1 ? validServices && !!off && !services.some(s => blocked?.has(s.id))
    : step === 2 ? validServices && team.length > 0 && professionalChosen && (!draft.barberId || team.some(person => person.id === draft.barberId))
    : validServices && validSlot && (step !== 4 || authReady));
  const nextLabel = step === 1 ? 'Continuar' : step === 2 ? 'Ver horários' : step === 3 ? 'Revisar agendamento'
    : busy ? 'Confirmando…' : !session ? 'Entrar para confirmar' : draft.rescheduleId ? 'Confirmar remarcação' : 'Confirmar agendamento';

  return <SafeAreaView style={[ui.safe, scene]} edges={['top', 'bottom']}>
    <View style={s.header}>
      <View style={s.toolbar}>
        <Tap accessibilityRole="button" accessibilityLabel="Voltar" disabled={busy} onPress={back} style={s.iconButton}>
          <ChevronLeft size={22} color={c.text} />
        </Tap>
        <View style={s.brand}>
          {business.logo
            ? <Image source={{ uri: business.logo }} resizeMode="contain" style={s.logo} />
            : <Avatar name={business.name} size={34} />}
          <Text numberOfLines={1} style={s.brandName}>{business.name}</Text>
        </View>
        <Tap accessibilityRole="button" accessibilityLabel="Fechar agendamento" disabled={busy} onPress={() => setExit('close')} style={s.iconButton}>
          <X size={20} color={c.text} />
        </Tap>
      </View>
      <Text accessibilityLiveRegion="polite" style={s.stepLabel}>Passo {step} de 4 · {subjects[step - 1]}</Text>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.progress}>
        {subjects.map((subject, i) => <View key={subject} style={[s.segment, i < step && { backgroundColor: c.violet }]} />)}
      </View>
    </View>

    <ScrollView key={step} style={s.scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <Animated.View entering={enterFade} style={s.content}>
        <Text accessibilityRole="header" style={ui.heading}>{subjects[step - 1]}</Text>
        {!unit ? <Notice text="Este estabelecimento ainda não tem uma unidade disponível para agendamento." /> : <>
          {step === 1 && <>
            {units.length > 1 && !draft.rescheduleId && <View style={s.group}>
              <Text style={ui.rowTitle}>Unidade</Text>
              <View style={s.unitGroup}>{units.map(item => <Choice key={item.id} label={item.name} detail={item.district || item.address}
                selected={unit.id === item.id} style={s.unit} onPress={() => {
                  if (unit.id !== item.id) { haptic.select(); setProfessionalChosen(false); update({ unitId: item.id, barberId: null, startsAt: '' }); }
                }} />)}</View>
            </View>}
            {services.length > 10 && <Notice text="Selecione até 10 serviços para o mesmo horário." />}
            {chosen && <Button secondary label={`Trocar profissional · ${chosen.name}`} onPress={() => {
              setProfessionalChosen(false);
              update({ barberId: null, startsAt: '' });
            }} />}
            {services.some(s => blocked?.has(s.id)) && <Button secondary label="Remover serviços incompatíveis"
              onPress={() => update({ serviceIds: draft.serviceIds.filter(id => !blocked?.has(id)), startsAt: '' })} />}
            <ServiceList blocked={id => blocked?.has(id) && chosen ? `Não faz com ${chosen.name}` : undefined} selected={draft.serviceIds} onToggle={toggleService} bleed={24} />
          </>}

          {step === 2 && <>
            {!team.length ? <Text style={ui.detail}>{off ? 'Ninguém nesta unidade faz todos os serviços escolhidos. Volte e ajuste a seleção.' : 'Consultando profissionais…'}</Text> : <>
              {nextByPerson.data?.failed && <>
                <Notice text="Não foi possível consultar os próximos horários." />
                <Button label="Tentar novamente" secondary onPress={nextByPerson.retry} />
              </>}
              {[{ id: null, name: 'Qualquer profissional', photo: undefined }, ...team].map(person => {
                const selected = professionalChosen && draft.barberId === person.id;
                const slot = bundle && nextByPerson.data && !nextByPerson.data.failed
                  ? findNextFreeSlot({ unit, service: bundle, barberId: person.id, appointments: nextByPerson.data.items, barbers: team,
                      now, days: BOOKING_WINDOW_DAYS + 1 })
                  : null;
                const day = slot ? localDateKey(new Date(slot.startsAt)) : today;
                const detail = slot ? `${day === today ? 'Hoje' : dateLabel(day, 'EEEEEE, d MMM')}, ${timeLabel(slot.startsAt)}`
                  : !nextByPerson.data ? 'Consultando horários…' : nextByPerson.data.failed ? 'Horário indisponível para consulta' : 'Sem horário no período';
                return <Tap key={person.id ?? 'any'} accessibilityRole="button" accessibilityState={{ selected }}
                  accessibilityLabel={`${person.name}, ${detail}`} aria-pressed={selected}
                  style={s.person} onPress={() => {
                    if (selected) return;
                    haptic.select();
                    setProfessionalChosen(true);
                    update({ barberId: person.id, startsAt: '' });
                  }}>
                  {person.id ? <Avatar name={person.name} photo={person.photo} size={48} /> :
                    <View style={s.anyIcon}><Users size={20} color={c.text} /></View>}
                  <View style={{ flex: 1 }}>
                    <Text style={ui.rowTitle}>{person.name}</Text>
                    <Text style={ui.rowDetail}>{detail}</Text>
                  </View>
                  {selected && <Check size={20} color={c.violet} />}
                </Tap>;
              })}
            </>}
          </>}

          {step === 3 && <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.dateStrip}>
              {strip.map(day => {
                const selected = date === day.key;
                return <Tap key={day.key} accessibilityRole="button" accessibilityLabel={`${dateLabel(day.key, 'EEEE, d MMMM')}${day.closed ? ', fechado' : ''}`}
                  accessibilityState={{ selected, disabled: day.closed }} aria-pressed={selected} disabled={day.closed}
                  style={[s.day, selected && s.selected, day.closed && { opacity: 0.45 }]} onPress={() => selectDate(day.key)}>
                  <Text style={ui.detail}>{dateLabel(day.key, 'EEEEEE')}</Text>
                  <Text style={s.dayNumber}>{dateLabel(day.key, 'd')}</Text>
                  <Text style={ui.detail}>{day.closed ? 'Fechado' : dateLabel(day.key, 'MMM')}</Text>
                </Tap>;
              })}
            </ScrollView>
            <Button label="Outra data" secondary onPress={() => setCalendar(true)} />
            {!dayBusy.data ? <ActivityIndicator accessibilityLabel="Carregando horários" color={c.violet} /> :
              dayBusy.data.failed ? <>
                <Notice text="Não foi possível carregar os horários." />
                <Button label="Tentar novamente" secondary onPress={dayBusy.retry} />
              </> : !slots.length ? <Text style={ui.detail}>Sem horários livres neste dia. Escolha outra data.</Text> :
              periods.map(([period, label]) => {
                const items = slots.filter(slot => slot.period === period);
                return items.length ? <View key={period} style={s.group}>
                  <Text style={ui.rowTitle}>{label}</Text>
                  <View style={s.slots}>{items.map(slot => {
                    const selected = draft.startsAt === slot.startsAt;
                    return <Choice key={slot.startsAt} label={slot.label} selected={selected} style={[s.slot, selected && s.selected]}
                      onPress={() => { if (!selected) haptic.select(); setSubmitError(''); update({ startsAt: slot.startsAt, dateKey: date }); }} />;
                  })}</View>
                </View> : null;
              })}
          </>}

          {step === 4 && <>
            <View style={s.review}>
              <Text style={ui.detail}>Data e horário</Text>
              <Text style={ui.rowTitle}>{draft.startsAt ? `${dateLabel(date)} às ${timeLabel(draft.startsAt)}` : 'Escolha um horário'}</Text>
              {!validSlot && dayBusy.data && <Button secondary label="Escolher outro horário" onPress={() => setStep(3)} />}
            </View>
            <View style={s.review}>
              <Text style={ui.detail}>Unidade e profissional</Text>
              <Text style={ui.rowTitle}>{unit.name}</Text>
              <Text style={ui.text}>{team.find(person => person.id === draft.barberId)?.name ?? 'Qualquer profissional'}</Text>
            </View>
            <View style={s.review}>
              <Text style={ui.detail}>Serviços</Text>
              {services.map(service => <View key={service.id} style={s.reviewLine}>
                <Text style={[ui.rowTitle, { flex: 1 }]}>{service.name}</Text>
                <Text style={ui.detail}>{priceLabel(service.price)}</Text>
              </View>)}
            </View>
            <View style={s.review}>
              <Text style={ui.detail}>Seus dados</Text>
              {session && profile ? <>
                <Text style={ui.rowTitle}>{profile.name}</Text>
                <Text style={ui.detail}>{maskPhone(profile.phone.slice(2))}</Text>
              </> : <Text style={ui.text}>Entre com seu celular para confirmar.</Text>}
            </View>
          </>}
        </>}
      </Animated.View>
    </ScrollView>

    <View style={[s.footer, { backgroundColor: scene ? surface : c.bg }]}>
      {off === null && <Button secondary label="Falha ao consultar serviços. Tentar novamente" onPress={retry} />}
      {!!submitError && <Notice text={submitError} />}
      <View style={s.total}>
        <Text style={ui.rowTitle}>{bundle ? `${names} · ${durationLabel(bundle.durationMin)}` : 'Selecione um serviço'}</Text>
        {bundle && <Text style={s.price}>{priceLabel(bundle.price)}</Text>}
      </View>
      <Button label={nextLabel} disabled={!allowed} onPress={() => {
        if (step === 4) { void confirm(); return; }
        setSubmitError('');
        haptic.light();
        setStep(step + 1);
      }} />
    </View>
    <CalendarSheet visible={calendar && step === 3} days={days} selected={date} onClose={() => setCalendar(false)}
      onSelect={key => { selectDate(key); setCalendar(false); }} />
  </SafeAreaView>;
}

const s = StyleSheet.create({
  header: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, gap: 10, borderBottomWidth: 1, borderBottomColor: c.line },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: c.surface },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandName: { flex: 1, fontFamily: theme.fonts.display, color: c.text, fontSize: 22, lineHeight: 26 },
  logo: { width: 54, height: 32, borderRadius: 6, backgroundColor: '#000' },
  stepLabel: { fontFamily: theme.fonts.bold, fontSize: 13, lineHeight: 20, color: c.muted },
  progress: { flexDirection: 'row', gap: 5 },
  segment: { flex: 1, height: 3, borderRadius: 2, backgroundColor: c.lineStrong },
  scroll: { flex: 1 },
  body: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 22, paddingBottom: 28 },
  content: { gap: 12 },
  group: { gap: 8 },
  unitGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unit: { flexGrow: 1, flexBasis: 125, borderWidth: 1, borderColor: c.line },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.line },
  anyIcon: { width: 48, height: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 24, backgroundColor: c.surfaceHi },
  dateStrip: { gap: 8 },
  day: { width: 64, minHeight: 75, justifyContent: 'center', alignItems: 'center', backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.line },
  dayNumber: { fontFamily: theme.fonts.display, fontSize: 25, lineHeight: 28, color: c.text },
  selected: { borderColor: c.violet, backgroundColor: c.surfaceHi },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { width: '30%', minHeight: 48, alignItems: 'center', backgroundColor: c.surface, borderWidth: 1, borderColor: c.line },
  review: { paddingBottom: 12, gap: 4, borderBottomWidth: 1, borderBottomColor: c.line },
  reviewLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  footer: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 12, paddingBottom: 16, gap: 10, borderTopWidth: 1, borderTopColor: c.lineStrong },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  price: { fontFamily: theme.fonts.bold, fontSize: 15, color: c.text, fontVariant: ['tabular-nums'] },
});
