import { useCallback, useState } from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { Reveal } from '@/src/components/Reveal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Extrapolation, FadeIn, ReduceMotion, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ArrowRight, ArrowUpRight, MessageCircle, Navigation, Phone, Store, Headset } from 'lucide-react-native';
import { router, useFocusEffect } from 'expo-router';
import { PAYMENT_LABEL } from '@/src/data/units';
import { useBusiness, SEGMENT_LABEL } from '@/src/components/BusinessContext';
import { useAuth } from '@/src/components/AuthContext';
import type { Appointment, Barber, Business, Slot, Unit, Weekday } from '@/src/lib/types';
import { atLocalTime, findNextFreeSlot, localDateKey } from '@/src/lib/slots';
import { api } from '@/src/lib/api';
import { directionsUrl, instagramUrl, reviewsUrl, telUrl, whatsappUrl } from '@/src/lib/links';
import { haptic } from '@/src/lib/haptics';
import { useBooking } from '@/src/components/BookingContext';
import { ServiceList } from '@/src/components/ServiceList';
import { Segmented } from '@/src/components/Segmented';
import { TAB_BAR_SPACE } from '@/src/components/TabBar';
import { Avatar, LiveDot, Row, RoundAction, Stars, Tap, appointmentLabel, appointmentNames, c, dateLabel, durationLabel, maskPhone, openStatus, openUrl, priceLabel, timeLabel, useStageScene, useSurface } from '@/src/components/ui';
import { StagePhoto, useStage } from '@/src/components/stage';
import { unitPhoto } from '@/src/components/unitPhotos';
import { DUR, EASE, enterBar, enterFade, exitBar } from '@/src/motion';
import { theme } from '@/src/theme';

type Tab = 'servicos' | 'equipe' | 'avaliacoes' | 'sobre';
const TABS: { id: Tab; label: string }[] = [
  { id: 'servicos', label: 'Serviços' },
  { id: 'equipe', label: 'Equipe' },
  { id: 'avaliacoes', label: 'Avaliações' },
  { id: 'sobre', label: 'Sobre' },
];
const WEEK: { day: Weekday; label: string }[] = [
  { day: 1, label: 'Segunda' }, { day: 2, label: 'Terça' }, { day: 3, label: 'Quarta' }, { day: 4, label: 'Quinta' },
  { day: 5, label: 'Sexta' }, { day: 6, label: 'Sábado' }, { day: 0, label: 'Domingo' },
];
const PAD = 22;
// A foto da unidade troca por um crossfade longo (é a "cena"; não está no caminho do dedo).
const photoIn = FadeIn.duration(DUR.reveal + 200).easing(EASE).reduceMotion(ReduceMotion.System);

export default function Home() {
  const scene = useStageScene();
  const surface = useSurface();
  const { active: stageOn } = useStage();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { draft, update, toggleService, services, bundle, setUnit } = useBooking();
  const { business, units, barbers, services: catalog, slug } = useBusiness();
  const { session } = useAuth();
  const unit = units.find(u => u.id === draft.unitId) ?? units[0];
  // Serviço de referência para "próximo horário livre": o corte, se houver; senão o mais pedido.
  const DEFAULT_SERVICE = catalog.find(v => /^corte$/i.test(v.name)) ?? [...catalog].sort((a, b) => (a.top ?? 9) - (b.top ?? 9))[0];
  const contactPhone = business.whatsapp ?? unit?.phone ?? '';
  const [tab, setTab] = useState<Tab>('servicos');
  const [now, setNow] = useState(new Date());
  const [upcoming, setUpcoming] = useState<Appointment | null>(null);
  const [nextFree, setNextFree] = useState<Slot | null | undefined>(undefined);
  const probe = bundle ?? DEFAULT_SERVICE ?? { id: 'none', name: 'Serviço', durationMin: 30, price: null };
  const heroH = Math.round(Math.min(560, Math.max(420, height * 0.62)));

  // ── Rolagem: parallax da foto, título que se dissolve, cabeçalho de vidro que chega ──
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(e => { y.set(e.contentOffset.y); });
  const photoStyle = useAnimatedStyle(() => {
    const v = y.get();
    // Puxando para baixo (iOS): a foto estica presa no topo. Rolando: anda a 40% (descompasso = profundidade).
    return v < 0
      ? { transform: [{ translateY: v / 2 }, { scale: 1 + -v / heroH }] }
      : { transform: [{ translateY: v * 0.4 }, { scale: 1 }] };
  });
  const titleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [0, heroH * 0.45], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(y.get(), [0, heroH * 0.45], [0, -24], Extrapolation.CLAMP) }],
  }));
  const headerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(y.get(), [heroH - 140, heroH - 70], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(y.get(), [heroH - 140, heroH - 70], [-8, 0], Extrapolation.CLAMP) }],
  }));

  useFocusEffect(useCallback(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []));

  // Seu próximo horário neste estabelecimento (conta logada).
  useFocusEffect(useCallback(() => {
    let active = true;
    setUpcoming(null);
    if (!session) return;
    api.mine()
      .then(items => { if (active) setUpcoming(items.filter(a => a.businessSlug === slug && a.status === 'confirmed' && Date.parse(a.startsAt) >= Date.now())[0] ?? null); })
      .catch(() => {});
    return () => { active = false; };
  }, [session?.user.id, slug]));

  // Próximo horário livre da unidade para o que está selecionado (ou um corte).
  useFocusEffect(useCallback(() => {
    let active = true;
    setNextFree(undefined);
    const start = new Date();
    const from = atLocalTime(localDateKey(start), '00:00');
    const to = new Date(from.getTime() + 8 * 86400000);
    api.busy(unit.id, from.toISOString(), to.toISOString())
      .then(appointments => { if (active) setNextFree(findNextFreeSlot({ unit, service: probe, barberId: null, appointments, barbers, now: start })); })
      .catch(() => { if (active) setNextFree(null); });
    return () => { active = false; };
  }, [unit.id, probe.id, barbers]));

  const status = openStatus(unit, now);
  const team = barbers.filter(b => b.unitId === unit.id);
  const long = business.name.length > 14;
  const bottomSafe = Math.max(insets.bottom, 12);

  function bookNextFree() {
    if (!nextFree) return;
    if (!services.length) update({ serviceIds: [probe.id] });
    update({ dateKey: localDateKey(new Date(nextFree.startsAt)), startsAt: nextFree.startsAt, barberId: null });
    router.push('/agendar');
  }
  const startBooking = (barberId: string | null = null) => { update({ barberId, startsAt: '' }); router.push('/agendar'); };
  const nextLabel = nextFree === undefined ? 'Procurando…'
    : nextFree ? `${localDateKey(new Date(nextFree.startsAt)) === localDateKey(now) ? 'Hoje' : dateLabel(localDateKey(new Date(nextFree.startsAt)))} às ${timeLabel(nextFree.startsAt)}`
    : 'Sem horário em 7 dias';

  return <View style={[s.safe, scene]}>
    <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + bottomSafe + (bundle ? 96 : 32) }} keyboardShouldPersistTaps="handled">

      {/* ── Herói: foto da unidade (toque = Palco), fundida no fundo ── */}
      <View style={{ height: heroH, overflow: 'hidden' }}>
        <Animated.View key={unit.id} entering={photoIn} style={[StyleSheet.absoluteFill, photoStyle]}>
          <StagePhoto photo={unitPhoto(unit)} unitId={unit.id} style={[StyleSheet.absoluteFill, s.heroPhoto]} accessibilityLabel={`Foto da unidade ${unit.name}. Toque para usar como fundo do app`} />
        </Animated.View>
        {!stageOn && <Svg pointerEvents="none" style={s.heroFade} width="100%" height="100%">
          <Defs>
            <LinearGradient id="hero-fade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={c.bg} stopOpacity={0.55} />
              <Stop offset="0.22" stopColor={c.bg} stopOpacity={0} />
              <Stop offset="0.5" stopColor={c.bg} stopOpacity={0} />
              <Stop offset="0.86" stopColor={c.bg} stopOpacity={0.88} />
              <Stop offset="1" stopColor={c.bg} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#hero-fade)" />
        </Svg>}
        <View pointerEvents="box-none" style={[s.heroTop, { paddingTop: insets.top + 12 }]}>
          <Tap accessibilityRole="button" accessibilityLabel="Ver outros estabelecimentos" scaleTo={0.9} onPress={() => router.push('/explorar')} style={s.heroIcon}>
            <Store size={20} color={c.text} />
          </Tap>
          {units.length > 1 && <Segmented variant="pill" value={unit.id} onChange={setUnit} items={units.map(u => ({ id: u.id, label: u.name }))} />}
        </View>
        <Animated.View pointerEvents="none" style={[s.heroTitle, titleStyle]}>
          <View style={s.heroCol}>
            <Text accessibilityRole="header" style={[s.brand, long && s.brandLong]} numberOfLines={2}>{business.name}</Text>
            <Text style={s.sub}>{SEGMENT_LABEL[business.segment] ?? 'Estabelecimento'} · {unit.name}</Text>
          </View>
        </Animated.View>
      </View>

      {/* ── Identidade, status e ações ── */}
      <View style={s.body}>
        <Reveal index={1} style={s.metaRow}>
          {unit.rating && <Tap accessibilityRole="button" scaleTo={0.97} onPress={() => setTab('avaliacoes')} style={s.metaItem}>
            <Stars value={unit.rating.value} size={13} />
            <Text style={s.metaText}>{unit.rating.value.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}<Text style={s.metaMuted}> · {unit.rating.count} avaliações</Text></Text>
          </Tap>}
          <View style={s.metaItem}>
            <LiveDot on={status.open} />
            <Text style={s.metaText}>{status.text}</Text>
          </View>
        </Reveal>
        <Reveal index={2}><Text selectable style={s.address}>{unit.address} · {unit.district}, {unit.city.replace(' - MG', '')}</Text></Reveal>

        <Reveal index={3}>
          <Tap accessibilityRole="button" onPress={() => startBooking()} style={s.primary}>
            <Text style={s.primaryText}>Agendar horário</Text>
            <View style={s.primaryIcon}><ArrowRight color={c.violet} size={18} strokeWidth={2.4} /></View>
          </Tap>
        </Reveal>
        <Reveal index={4} style={s.actions}>
          <RoundAction icon={<MessageCircle size={20} color={c.text} />} label="WhatsApp" onPress={() => openUrl(whatsappUrl(contactPhone, `Olá! Vim pelo app (${business.name}, unidade ${unit.name}).`))} />
          <RoundAction icon={<Phone size={20} color={c.text} />} label="Ligar" onPress={() => openUrl(telUrl(unit.phone || contactPhone))} />
          <RoundAction icon={<Navigation size={20} color={c.text} />} label="Rotas" onPress={() => openUrl(directionsUrl(unit, business.name))} />
          <RoundAction icon={<Headset size={20} color={c.text} />} label="Contato" onPress={() => router.push('/contato')} />
        </Reveal>

        {/* Seu próximo horário ou o próximo livre */}
        <Reveal index={5}>
          {upcoming && upcoming.unitId === unit.id
            ? <Tap accessibilityRole="button" scaleTo={0.985} onPress={() => router.push('/agenda')} style={s.nextRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.nextLabel}>Seu próximo horário</Text>
                  <Text style={s.nextValue}>{appointmentLabel(upcoming.startsAt)}</Text>
                  <Text style={s.nextDetail}>{appointmentNames(upcoming)}</Text>
                </View>
                <ArrowUpRight color={c.muted} size={22} />
              </Tap>
            : <Tap accessibilityRole="button" scaleTo={0.985} disabled={!nextFree} onPress={bookNextFree} style={s.nextRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.nextLabel}>Próximo horário livre</Text>
                  <Animated.Text key={nextLabel} entering={enterFade} style={s.nextValue}>{nextLabel}</Animated.Text>
                  <Text style={s.nextDetail} numberOfLines={1}>{probe.name} · {durationLabel(probe.durationMin)}</Text>
                </View>
                {!!nextFree && <View style={s.reserve}><Text style={s.reserveText}>Reservar</Text></View>}
              </Tap>}
        </Reveal>
      </View>

      {/* ── Abas da vitrine ── */}
      <Reveal index={6} style={s.tabsWrap}>
        <Segmented value={tab} onChange={setTab} items={TABS} />
      </Reveal>
      <Animated.View key={`${tab}-${unit.id}`} entering={enterFade} style={s.panel}>
        {tab === 'servicos' && <ServiceList selected={draft.serviceIds} onToggle={toggleService} bleed={PAD} />}
        {tab === 'equipe' && <Team unit={unit} team={team} role={business.segment === 'barbearia' ? 'Barbeiro' : 'Profissional'} onBook={startBooking} />}
        {tab === 'avaliacoes' && <Reviews unit={unit} business={business} />}
        {tab === 'sobre' && <About unit={unit} units={units} business={business} now={now} onSwitch={setUnit} />}
      </Animated.View>
    </Animated.ScrollView>

    {/* ── Cabeçalho de vidro: chega quando a foto sai ── */}
    <Animated.View pointerEvents="box-none" style={[s.header, { paddingTop: insets.top + 8 }, headerStyle]}>
      <View style={{ flex: 1 }} pointerEvents="none">
        <Text style={s.headerBrand} numberOfLines={1}>{business.name}</Text>
        <Text style={s.headerSub}>{unit.name} · {status.open ? 'aberto' : 'fechado'}</Text>
      </View>
      <Tap accessibilityRole="button" accessibilityLabel="Agendar horário" onPress={() => startBooking()} style={s.headerButton}>
        <Text style={s.headerButtonText}>Agendar</Text>
      </Tap>
    </Animated.View>

    {/* ── Sacola: sobe com mola quando há serviço escolhido ── */}
    {!!bundle && <Animated.View entering={enterBar} exiting={exitBar} style={[s.bag, { bottom: bottomSafe + 64 + 10, backgroundColor: stageOn ? surface : c.barGlass }]}>
      <View style={{ flex: 1 }}>
        <Text style={s.bagTitle} numberOfLines={1}>{services.length === 1 ? services[0].name : `${services.length} serviços`}</Text>
        <Animated.Text key={`${bundle.durationMin}-${bundle.price}`} entering={enterFade} style={s.bagDetail}>{durationLabel(bundle.durationMin)} · {priceLabel(bundle.price)}</Animated.Text>
      </View>
      <Tap accessibilityRole="button" onPress={() => { haptic.light(); startBooking(draft.barberId); }} style={s.bagButton}>
        <Text style={s.bagButtonText}>Escolher horário</Text>
        <ArrowRight color={c.bg} size={16} strokeWidth={2.4} />
      </Tap>
    </Animated.View>}
  </View>;
}

function Team({ unit, team, role, onBook }: { unit: Unit; team: Barber[]; role: string; onBook: (barberId: string | null) => void }) {
  if (!team.length) return <View>
    <Text style={s.p}>A equipe da unidade {unit.name} ainda não foi cadastrada no app. Agende com o primeiro profissional disponível.</Text>
    <Row title="Primeiro disponível" onPress={() => onBook(null)} right={<ArrowRight color={c.muted} size={18} />} />
  </View>;
  return <View>
    {team.map((b, i) => <Reveal key={b.id} index={i}>
      <Tap accessibilityRole="button" accessibilityLabel={`Agendar com ${b.name}`} scaleTo={0.985} onPress={() => onBook(b.id)} style={s.listRow}>
        <Avatar name={b.name} photo={b.photo} size={60} />
        <View style={{ flex: 1 }}>
          <Text style={s.rowTitle}>{b.name}</Text>
          <Text style={s.rowDetail}>{role} · {unit.name}</Text>
        </View>
        <Text style={s.link}>Agendar</Text>
      </Tap>
    </Reveal>)}
  </View>;
}

function Reviews({ unit, business }: { unit: Unit; business: Business }) {
  const r = unit.rating;
  if (!r) return <Text style={s.p}>Esta unidade ainda não tem avaliações registradas.</Text>;
  const prep = r.source === 'Striva' ? 'na' : 'no';
  return <View>
    <Reveal index={0} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 18 }}>
      <Text style={s.score}>{r.value.toLocaleString('pt-BR', { minimumFractionDigits: 1 })}</Text>
      <View style={{ paddingBottom: 16, gap: 8 }}>
        <Stars value={r.value} size={18} />
        <Text style={s.rowDetail}>{r.count} avaliações {prep} {r.source}</Text>
      </View>
    </Reveal>
    <Reveal index={1}><Text style={s.p}>Nota lida em {dateLabel(r.checkedAt, "d 'de' MMMM")}. As avaliações completas ficam na página original.</Text></Reveal>
    <Reveal index={2}><Row link title={`Ler as avaliações ${prep} ${r.source}`} onPress={() => openUrl(r.source === 'Striva' && business.slug === 'zeca-braun' ? 'https://agenda.strivaapp.com/unidade-2' : reviewsUrl(unit, business.name))} right={<ArrowUpRight color={c.muted} size={18} />} /></Reveal>
    <Reveal index={3}><Row link title="Avaliar no Google" onPress={() => openUrl(reviewsUrl(unit, business.name))} right={<ArrowUpRight color={c.muted} size={18} />} /></Reveal>
  </View>;
}

function About({ unit, units, business, now, onSwitch }: { unit: Unit; units: Unit[]; business: Business; now: Date; onSwitch: (id: string) => void }) {
  const today = new Date(atLocalTime(localDateKey(now), '12:00')).getUTCDay();
  const others = units.filter(u => u.id !== unit.id);
  const phone = business.whatsapp ?? unit.phone;
  return <View>
    <Text style={[s.h, { marginTop: 4 }]}>Horário</Text>
    {WEEK.map(({ day, label }, i) => {
      const h = unit.hours[day];
      const isToday = day === today;
      return <Reveal key={day} index={i} style={[s.hourRow, isToday && s.hourToday]}>
        <Text style={[s.hourDay, isToday && { color: c.text, fontFamily: theme.fonts.bold }]}>{label}{isToday ? '  ·  hoje' : ''}</Text>
        <Text style={[s.hourValue, !h && { color: c.muted }]}>{h ? `${h.open} – ${h.close}` : 'Fechado'}</Text>
      </Reveal>;
    })}
    <Text style={s.h}>Endereço</Text>
    {!!business.about && <Text style={[s.p, { marginTop: 4 }]}>{business.about}</Text>}
    <Text selectable style={s.p}>{unit.address}{unit.district ? `, ${unit.district}` : ''}{'\n'}{unit.city}{unit.cep ? ` · CEP ${unit.cep}` : ''}</Text>
    <Row link title="Abrir rotas no mapa" onPress={() => openUrl(directionsUrl(unit, business.name))} right={<ArrowUpRight color={c.muted} size={18} />} />
    {!!unit.payments?.length && <>
      <Text style={s.h}>Pagamento no local</Text>
      <Text style={s.p}>{unit.payments.map(p => PAYMENT_LABEL[p]).join('  ·  ')}</Text>
    </>}
    <Text style={s.h}>Contato</Text>
    {!!phone && <Row link title={`${maskPhone(phone.slice(2))} · WhatsApp`} onPress={() => openUrl(whatsappUrl(phone, `Olá! Vim pelo app (${business.name}).`))} right={<ArrowUpRight color={c.muted} size={18} />} />}
    {!!business.instagram && <Row link title={`@${business.instagram} · Instagram`} onPress={() => openUrl(instagramUrl(business.instagram!))} right={<ArrowUpRight color={c.muted} size={18} />} />}
    <Row title="Todas as formas de contato" onPress={() => router.push('/contato')} right={<ArrowRight color={c.muted} size={18} />} />
    {others.length > 0 && <>
      <Text style={s.h}>Outra unidade</Text>
      {others.map(u => <Row key={u.id} title={u.name} detail={`${u.address} · ${u.district}`} onPress={() => onSwitch(u.id)} right={<ArrowRight color={c.muted} size={18} />} />)}
    </>}
  </View>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  heroPhoto: { aspectRatio: 'auto', height: '100%', borderRadius: 0 },
  heroFade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: -2 },
  heroTop: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surfaceGlass, borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center' },
  brandLong: { fontSize: 48, lineHeight: 50, letterSpacing: -1.4 },
  heroTitle: { position: 'absolute', left: 0, right: 0, bottom: 18, alignItems: 'center' },
  heroCol: { width: '100%', maxWidth: 560, paddingHorizontal: PAD },
  brand: { fontFamily: theme.fonts.display, fontSize: 64, lineHeight: 66, letterSpacing: -2, color: c.text },
  sub: { fontFamily: theme.fonts.medium, fontSize: 14, color: c.text, opacity: 0.82, marginTop: 4, letterSpacing: 0.2 },
  body: { paddingHorizontal: PAD, paddingTop: 6, width: '100%', maxWidth: 560, alignSelf: 'center' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 },
  metaText: { fontFamily: theme.fonts.medium, fontSize: 13, color: c.text },
  metaMuted: { fontFamily: theme.fonts.body, color: c.muted },
  address: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 20, color: c.muted, marginTop: 4 },
  primary: { marginTop: 24, minHeight: 60, borderRadius: 18, backgroundColor: c.violet, paddingLeft: 22, paddingRight: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', ...{ shadowColor: c.violet, shadowOpacity: 0.32, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 8 } },
  primaryText: { fontFamily: theme.fonts.bold, fontSize: 16, color: c.bg, letterSpacing: 0.1 },
  primaryIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 24 },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 28, paddingTop: 22, paddingBottom: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line, minHeight: 56 },
  nextLabel: { fontFamily: theme.fonts.medium, fontSize: 13, color: c.muted },
  nextValue: { fontFamily: theme.fonts.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.6, color: c.text, marginTop: 2 },
  nextDetail: { fontFamily: theme.fonts.body, fontSize: 13, color: c.muted },
  reserve: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: c.surfaceHi, justifyContent: 'center' },
  reserveText: { fontFamily: theme.fonts.bold, fontSize: 14, color: c.violet },
  tabsWrap: { marginTop: 28, paddingHorizontal: PAD - 10, width: '100%', maxWidth: 560, alignSelf: 'center' },
  panel: { paddingHorizontal: PAD, paddingTop: 18, width: '100%', maxWidth: 560, alignSelf: 'center' },
  p: { fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 22, color: c.text, marginBottom: 8 },
  h: { fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.4, color: c.text, marginTop: 28, marginBottom: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  rowTitle: { fontFamily: theme.fonts.medium, fontSize: 16, color: c.text },
  rowDetail: { fontFamily: theme.fonts.body, fontSize: 13, color: c.muted, marginTop: 2 },
  link: { fontFamily: theme.fonts.bold, fontSize: 14, color: c.violet },
  mono: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.surfaceHi, alignItems: 'center', justifyContent: 'center' },
  monoText: { fontFamily: theme.fonts.display, fontSize: 26, color: c.text },
  score: { fontFamily: theme.fonts.display, fontSize: 96, lineHeight: 100, letterSpacing: -3, color: c.text },
  hourRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 12, marginHorizontal: -12, borderRadius: 12 },
  hourToday: { backgroundColor: c.surface },
  hourDay: { fontFamily: theme.fonts.body, fontSize: 14, color: c.muted },
  hourValue: { fontFamily: theme.fonts.medium, fontSize: 14, color: c.text, fontVariant: ['tabular-nums'] },
  header: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: c.headerGlass, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  headerBrand: { fontFamily: theme.fonts.display, fontSize: 24, lineHeight: 28, color: c.text },
  headerSub: { fontFamily: theme.fonts.body, fontSize: 12, color: c.muted },
  headerButton: { minHeight: 40, paddingHorizontal: 18, borderRadius: 20, backgroundColor: c.violet, justifyContent: 'center' },
  headerButtonText: { fontFamily: theme.fonts.bold, fontSize: 14, color: c.bg },
  bag: { position: 'absolute', left: 16, right: 16, maxWidth: 440, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, paddingLeft: 20, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
  bagTitle: { fontFamily: theme.fonts.medium, fontSize: 15, color: c.text },
  bagDetail: { fontFamily: theme.fonts.body, fontSize: 13, color: c.muted, marginTop: 2, fontVariant: ['tabular-nums'] },
  bagButton: { minHeight: 48, borderRadius: 18, backgroundColor: c.violet, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8 },
  bagButtonText: { fontFamily: theme.fonts.bold, fontSize: 14, color: c.bg },
});
