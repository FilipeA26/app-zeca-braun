import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { theme } from '@/src/theme';
import { dateLabel, useSurface } from '@/src/components/ui';

const c = theme.colors;
const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const pad = (n: number) => String(n).padStart(2, '0');
const monthKey = (key: string) => key.slice(0, 7);
const shiftMonth = (month: string, delta: number) => {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

/** Calendário mensal em folha inferior. `days` = chaves "aaaa-mm-dd" da janela; `closed` = fechado nesse dia. */
export function CalendarSheet({ visible, days, selected, onSelect, onClose }: {
  visible: boolean;
  days: { key: string; closed: boolean }[];
  selected: string;
  onSelect: (key: string) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const surface = useSurface();
  const reduce = useReducedMotion();
  const open = useMemo(() => new Map(days.map(d => [d.key, !d.closed])), [days]);
  const first = monthKey(days[0]?.key ?? selected);
  const last = monthKey(days[days.length - 1]?.key ?? selected);
  const [month, setMonth] = useState(monthKey(selected));
  const [shown, setShown] = useState(visible);
  // Ao abrir, volta para o mês da data escolhida.
  if (visible !== shown) { setShown(visible); if (visible) setMonth(monthKey(selected)); }
  const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7)) - 1;
  const lead = new Date(Date.UTC(y, m, 1)).getUTCDay();
  const total = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => `${month}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  const title = dateLabel(`${month}-01`, 'MMMM yyyy');
  return <Modal visible={visible} transparent animationType={reduce ? 'fade' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
    <View style={s.backdrop}>
      <Pressable accessibilityRole="button" accessibilityLabel="Fechar calendário" onPress={onClose} style={StyleSheet.absoluteFill} />
      <View style={[s.sheet, { backgroundColor: surface, paddingBottom: 20 + insets.bottom }]} accessibilityViewIsModal>
        <View style={s.head}>
          <Text accessibilityRole="header" style={s.title}>{title.charAt(0).toUpperCase() + title.slice(1)}</Text>
          <View style={s.nav}>
            <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" disabled={month <= first} onPress={() => setMonth(shiftMonth(month, -1))} style={[s.icon, month <= first && s.off]}><ChevronLeft size={20} color={c.text} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" disabled={month >= last} onPress={() => setMonth(shiftMonth(month, 1))} style={[s.icon, month >= last && s.off]}><ChevronRight size={20} color={c.text} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onClose} style={s.icon}><X size={20} color={c.muted} /></Pressable>
          </View>
        </View>
        <View style={s.row}>{WEEK.map((w, i) => <Text key={i} style={s.week}>{w}</Text>)}</View>
        <View style={s.grid}>{cells.map((key, i) => {
          if (!key) return <View key={`e${i}`} style={s.cell} />;
          const enabled = open.get(key) === true;
          const isSelected = key === selected;
          return <Pressable key={key} disabled={!enabled} onPress={() => onSelect(key)} accessibilityRole="button"
            accessibilityLabel={`${dateLabel(key, "EEEE, d 'de' MMMM")}${enabled ? '' : open.has(key) ? ', fechado' : ', indisponível'}`}
            accessibilityState={{ disabled: !enabled, selected: isSelected }}
            style={({ pressed }) => [s.cell, { opacity: pressed ? 0.7 : 1 }]}>
            <View style={[s.day, isSelected && s.lit]}>
              <Text style={[s.dayText, !enabled && s.dayOff, isSelected && { color: c.bg, fontFamily: theme.fonts.bold }]}>{Number(key.slice(8))}</Text>
            </View>
          </Pressable>;
        })}</View>
        <Text style={s.note}>Fechado aos domingos · agenda aberta até {dateLabel(days[days.length - 1]?.key ?? selected, "d 'de' MMMM")}</Text>
      </View>
    </View>
  </Modal>;
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: c.scrim },
  sheet: { backgroundColor: c.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 20, width: '100%', maxWidth: 520, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  title: { fontFamily: theme.fonts.display, fontSize: 28, lineHeight: 36, color: c.text },
  nav: { flexDirection: 'row' },
  icon: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.3 },
  row: { flexDirection: 'row', marginBottom: 4 },
  week: { width: `${100 / 7}%`, textAlign: 'center', fontFamily: theme.fonts.medium, fontSize: 12, lineHeight: 20, color: c.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 48, alignItems: 'center', justifyContent: 'center' },
  day: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  lit: { backgroundColor: c.violet, shadowColor: c.violet, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
  dayText: { fontFamily: theme.fonts.medium, fontSize: 15, color: c.text, fontVariant: ['tabular-nums'] },
  dayOff: { color: c.muted, opacity: 0.4 },
  note: { fontFamily: theme.fonts.body, fontSize: 12, lineHeight: 18, color: c.muted, marginTop: 12 },
});
