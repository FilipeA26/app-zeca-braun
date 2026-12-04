import { useEffect, type ReactNode } from 'react';
import { ScrollView, View, Text, Image, Pressable, StyleSheet, type ViewStyle, type StyleProp, type PressableProps } from 'react-native';
import { Reveal } from '@/src/components/Reveal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from 'expo-router';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Linking from 'expo-linking';
import { Star } from 'lucide-react-native';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useStage } from '@/src/components/stage';
import { theme } from '@/src/theme';
import { DUR, EASE } from '@/src/motion';
import { isOpenNow, localDateKey } from '@/src/lib/slots';
import type { Appointment, Unit } from '@/src/lib/types';

export const c = theme.colors;

// ── Formatação ─────────────────────────────────────────────────────────────
export const dateLabel = (key: string, pattern = 'EEEEEE, d MMM') =>
  format(new Date(`${key}T12:00:00`), pattern, { locale: ptBR }).replaceAll('.', '').replace(/^sab(?=,|$)/, 'sáb');
export const timeLabel = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
export const appointmentLabel = (iso: string) => `${dateLabel(localDateKey(new Date(iso)))} às ${timeLabel(iso)}`;
export const maskPhone = (value: string) => {
  const p = value.replace(/\D/g, '').slice(0, 11);
  if (p.length <= 2) return p;
  const cut = p.length > 10 ? 7 : 6;
  return `(${p.slice(0, 2)}) ${p.length > 6 ? `${p.slice(2, cut)}-${p.slice(cut)}` : p.slice(2)}`;
};
export const priceLabel = (price: number | null) =>
  price === null ? 'Consultar' : `R$ ${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: Number.isInteger(price) ? 0 : 2, maximumFractionDigits: 2 }).format(price)}`;
export const durationLabel = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ''}`);
export const openUrl = (url: string) => { Linking.openURL(url).catch(() => {}); };

/** "Aberto · fecha às 20:00" ou "Fechado · abre sáb às 08:00". */
export function openStatus(unit: Unit, now: Date) {
  const state = isOpenNow(unit, now);
  if (state.open) return { open: true, text: `Aberto · fecha às ${state.closesAt}` };
  const next = state.nextOpenAt;
  if (!next) return { open: false, text: 'Fechado' };
  const sameDay = localDateKey(new Date(next)) === localDateKey(now);
  return { open: false, text: `Fechado · abre ${sameDay ? 'hoje' : dateLabel(localDateKey(new Date(next)), 'EEEEEE')} às ${timeLabel(next)}` };
}
/** "Corte + Barba" de um agendamento (o banco guarda os nomes no momento da reserva). */
export const appointmentNames = (a: Appointment) => a.serviceNames ?? '';

// ── Palco ──────────────────────────────────────────────────────────────────
/** Superfície: translúcida quando o Palco está ativo, para a foto aparecer por trás. */
export function useSurface() { const { active } = useStage(); return active ? c.surfaceGlass : c.surface; }
/** Com o Palco ativo as telas ficam transparentes; as abas fora de foco continuam montadas e precisam sumir. */
export function useStageScene() {
  const { active } = useStage();
  const focused = useIsFocused();
  return active ? [{ backgroundColor: 'transparent' }, !focused && { display: 'none' as const }] : null;
}

// ── Toque ──────────────────────────────────────────────────────────────────
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Tudo que se toca no app: afunda 3% no toque (120 ms, curva única) e volta ao soltar.
 * Resposta no press-in, ação no press-out.
 */
export function Tap({ style, children, scaleTo = 0.97, disabled, ...rest }: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children?: ReactNode; scaleTo?: number }) {
  const scale = useSharedValue(1);
  const reduce = useReducedMotion();
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const to = (v: number) => { if (!reduce) scale.set(withTiming(v, { duration: DUR.press, easing: EASE })); };
  return <AnimatedPressable {...rest} disabled={disabled} hitSlop={rest.hitSlop ?? 6} pressRetentionOffset={16}
    onPressIn={e => { to(scaleTo); rest.onPressIn?.(e); }}
    onPressOut={e => { to(1); rest.onPressOut?.(e); }}
    style={[style, animated]}>{children}</AnimatedPressable>;
}

// ── Estrutura de tela ──────────────────────────────────────────────────────
export function Page({ title, subtitle, children, footer }: { title?: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  const scene = useStageScene();
  return <SafeAreaView style={[ui.safe, scene]} edges={['top']}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.page} showsVerticalScrollIndicator={false}>
      {(title || subtitle) && <Reveal index={0}>
        {!!title && <Text accessibilityRole="header" style={ui.title}>{title}</Text>}
        {!!subtitle && <Text style={ui.subtitle}>{subtitle}</Text>}
      </Reveal>}
      {children}
    </ScrollView>
    {footer}
  </SafeAreaView>;
}

/** Bloco com título; entra uma batida depois do título da tela (`index` = posição na tela). */
export function Section({ title, children, index = 1 }: { title: string; children: ReactNode; index?: number }) {
  return <Reveal index={index} style={ui.section}>
    <Text accessibilityRole="header" style={ui.heading}>{title}</Text>
    {children}
  </Reveal>;
}

// ── Peças ──────────────────────────────────────────────────────────────────
export function Button({ label, onPress, disabled = false, danger = false, secondary = false, icon }: { label: string; onPress: () => void; disabled?: boolean; danger?: boolean; secondary?: boolean; icon?: ReactNode }) {
  const bg = danger ? c.danger : secondary ? 'transparent' : c.violet;
  return <Tap accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={[ui.button, { backgroundColor: bg }, secondary && ui.buttonSecondary, disabled && { opacity: 0.38 }]}>
    {icon}
    <Text style={[ui.buttonText, { color: secondary ? c.text : c.bg }]}>{label}</Text>
  </Tap>;
}

/** Opção selecionável. */
export function Choice({ label, detail, selected, onPress, disabled = false, style, filled = false }: { label: string; detail?: string; selected: boolean; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>; filled?: boolean }) {
  return <Tap accessibilityRole="button" accessibilityLabel={`${label}${detail ? `, ${detail}` : ''}`} accessibilityState={{ selected, disabled }} aria-pressed={selected}
    disabled={disabled} onPress={onPress} style={[ui.choice, selected && !filled && ui.selected, style, disabled && { opacity: 0.32 }]}>
    <Text style={[ui.choiceText, selected && { color: filled ? c.bg : c.violet }]}>{label}</Text>
    {!!detail && <Text style={[ui.detail, selected && filled && { color: c.bg }]}>{detail}</Text>}
  </Tap>;
}

export function Notice({ text }: { text: string }) { return <Text accessibilityRole="alert" style={ui.notice}>{text}</Text>; }

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return <Tap accessibilityRole="button" accessibilityState={{ selected }} aria-pressed={selected} onPress={onPress} style={[ui.chip, selected && ui.chipOn]}>
    <Text style={[ui.chipText, selected && { color: c.bg }]}>{label}</Text>
  </Tap>;
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return <View accessible accessibilityLabel={`${value.toLocaleString('pt-BR')} de 5 estrelas`} style={{ flexDirection: 'row', gap: 2 }}>
    {[1, 2, 3, 4, 5].map(i => <Star key={i} size={size} color={c.text} fill={i <= Math.round(value) ? c.text : 'transparent'} strokeWidth={1.5} />)}
  </View>;
}

/** Ação secundária redonda (ícone + rótulo embaixo). */
export function RoundAction({ icon, label, onPress }: { icon: ReactNode; label: string; onPress: () => void }) {
  return <Tap accessibilityRole="link" accessibilityLabel={label} onPress={onPress} scaleTo={0.92} style={{ alignItems: 'center', gap: 8, minWidth: 72 }}>
    <View style={ui.round}>{icon}</View>
    <Text style={ui.roundText}>{label}</Text>
  </Tap>;
}

/** Linha de lista (hairline embaixo). */
export function Row({ title, detail, right, onPress, link = false }: { title: string; detail?: string; right?: ReactNode; onPress?: () => void; link?: boolean }) {
  return <Tap accessibilityRole={link ? 'link' : 'button'} onPress={onPress} scaleTo={0.985} style={ui.listRow}>
    <View style={{ flex: 1 }}>
      <Text style={ui.rowTitle}>{title}</Text>
      {!!detail && <Text style={ui.rowDetail}>{detail}</Text>}
    </View>
    {right}
  </Tap>;
}

/** Ponto de status que "respira" devagar quando aberto (ambiente; parado com movimento reduzido). */
export function LiveDot({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!on || reduce) { pulse.set(0); return; }
    let alive = true;
    const loop = () => {
      if (!alive) return;
      pulse.set(0);
      pulse.set(withTiming(1, { duration: 2200, easing: EASE }, done => { if (done) loop(); }));
    };
    loop();
    return () => { alive = false; };
  }, [on, reduce]);
  const halo = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - pulse.get()), transform: [{ scale: 1 + pulse.get() * 1.8 }] }));
  return <View style={{ width: 10, height: 10, alignItems: 'center', justifyContent: 'center' }}>
    {on && <Animated.View style={[ui.dotHalo, halo]} />}
    <View style={[ui.dot, { backgroundColor: on ? c.violet : c.muted }]} />
  </View>;
}

/** Foto da pessoa ou a inicial em serifa. */
export function Avatar({ name, photo, initials, size = 56, selected = false }: { name: string; photo?: string; initials?: string; size?: number; selected?: boolean }) {
  return <View style={[{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: selected ? c.violet : c.surfaceHi, alignItems: 'center', justifyContent: 'center', borderWidth: selected ? 2 : StyleSheet.hairlineWidth, borderColor: selected ? c.violet : c.lineStrong }, selected && ui.halo]}>
    {photo
      ? <Image source={{ uri: photo }} accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} />
      : <Text style={{ fontFamily: theme.fonts.display, fontSize: size * 0.46, color: selected ? c.bg : c.text }}>{initials || (name.trim()[0]?.toUpperCase() ?? '?')}</Text>}
  </View>;
}

export const ui = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.bg },
  page: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 132, width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { fontFamily: theme.fonts.display, fontSize: 48, lineHeight: 52, letterSpacing: -1.4, color: c.text },
  subtitle: { fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 23, color: c.muted, marginTop: 6 },
  section: { marginTop: 36 },
  heading: { fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.4, color: c.text, marginBottom: 14 },
  text: { fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 24, color: c.text },
  detail: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 20, color: c.muted },
  row: { paddingVertical: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line, gap: 6 },
  choice: { minHeight: 56, paddingVertical: 14, paddingHorizontal: 14, borderRadius: theme.radius.button, justifyContent: 'center' },
  choiceText: { fontFamily: theme.fonts.medium, fontSize: 15, lineHeight: 22, color: c.text },
  selected: { backgroundColor: c.surfaceHi },
  button: { minHeight: 54, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', gap: 10, justifyContent: 'center', alignItems: 'center' },
  buttonSecondary: { borderWidth: 1, borderColor: c.line },
  buttonText: { fontFamily: theme.fonts.bold, fontSize: 15, lineHeight: 22, letterSpacing: 0.1 },
  notice: { fontFamily: theme.fonts.medium, fontSize: 14, lineHeight: 22, color: c.danger, marginVertical: 12 },
  input: { minHeight: 54, borderRadius: 14, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, color: c.text, fontFamily: theme.fonts.body, fontSize: 16, paddingVertical: 14, paddingHorizontal: 16 },
  label: { fontFamily: theme.fonts.medium, fontSize: 13, color: c.muted, marginTop: 18, marginBottom: 8 },
  category: { fontFamily: theme.fonts.medium, fontSize: 13, lineHeight: 20, color: c.muted, marginTop: 20, marginBottom: 2 },
  halo: { shadowColor: c.violet, shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  chip: { minHeight: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: c.line, justifyContent: 'center' },
  chipOn: { backgroundColor: c.text, borderColor: c.text },
  chipText: { fontFamily: theme.fonts.medium, fontSize: 14, color: c.text },
  round: { width: 56, height: 56, borderRadius: 28, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
  roundText: { fontFamily: theme.fonts.medium, fontSize: 13, color: c.muted },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  rowTitle: { fontFamily: theme.fonts.medium, fontSize: 15, lineHeight: 22, color: c.text },
  rowDetail: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 19, color: c.muted, marginTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotHalo: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: c.violet },
});
