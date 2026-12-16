import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Pop, Reveal } from '@/src/components/Reveal';
import { Check, Plus } from 'lucide-react-native';
import { useBusiness, CATEGORY_LABEL } from '@/src/components/BusinessContext';
import { Chip, Tap, c, durationLabel, priceLabel } from '@/src/components/ui';
import { haptic } from '@/src/lib/haptics';
import { DUR } from '@/src/motion';
import { theme } from '@/src/theme';

const TOP_LABEL = { 1: 'Mais pedido', 2: '2º mais pedido', 3: '3º mais pedido' } as const;
const label = (cat: string) => CATEGORY_LABEL[cat] ?? cat.charAt(0).toUpperCase() + cat.slice(1);

/** Catálogo com filtro por categoria; cada linha entra ou sai da seleção (vários serviços num horário). */
export function ServiceList({ selected, onToggle, blocked, bleed = 0 }: { selected: string[]; onToggle: (id: string) => void; blocked?: (id: string) => string | undefined; bleed?: number }) {
  const { services } = useBusiness();
  const [filter, setFilter] = useState<string>('todos');
  // As categorias vêm do próprio catálogo: cada estabelecimento tem as suas.
  const categories = [...new Set(services.map(s => s.category).filter((x): x is NonNullable<typeof x> => !!x))];
  const items = filter === 'todos'
    ? [...services].sort((a, b) => (a.top ?? 9) - (b.top ?? 9))
    : services.filter(s => s.category === filter);
  const pick = (f: string) => { if (f !== filter) { haptic.select(); setFilter(f); } };

  if (!services.length) return <Text style={s.desc}>Este estabelecimento ainda não cadastrou serviços.</Text>;
  return <View>
    {categories.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.chips, { paddingHorizontal: bleed }]} style={{ marginHorizontal: -bleed }}>
      <Chip label="Todos" selected={filter === 'todos'} onPress={() => pick('todos')} />
      {categories.map(cat => <Chip key={cat} label={label(cat)} selected={filter === cat} onPress={() => pick(cat)} />)}
    </ScrollView>}
    {/* key no filtro: a lista nova entra em sequência, a antiga sai sem cerimônia */}
    <View key={filter}>
      {items.map((service, index) => {
        const reason = blocked?.(service.id);
        const on = selected.includes(service.id);
        return <Reveal key={service.id} index={index}>
          <Tap disabled={!!reason} accessibilityHint={reason} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !!reason }} aria-checked={on} scaleTo={0.985}
            accessibilityLabel={`${service.name}, ${durationLabel(service.durationMin)}, ${priceLabel(service.price)}`}
            onPress={() => { haptic.select(); onToggle(service.id); }} style={[s.row, !!reason && { opacity: 0.65 }]}>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[s.name, on && { color: c.violet }]}>{service.name}</Text>
              {!!reason && <Text style={s.desc}>{reason}</Text>}
              {!!service.description && <Text style={s.desc} numberOfLines={2}>{service.description}</Text>}
              <Text style={s.meta}>{durationLabel(service.durationMin)}{service.top && filter === 'todos' ? <Text style={s.top}>{`  ·  ${TOP_LABEL[service.top]}`}</Text> : null}</Text>
            </View>
            <Text style={s.price}>{priceLabel(service.price)}</Text>
            <View style={[s.toggle, on && s.toggleOn]}>
              {on ? <Pop key="on" overshoot={false} duration={DUR.quick}><Check size={17} color={c.bg} strokeWidth={2.6} /></Pop>
                : <Plus size={17} color={c.muted} />}
            </View>
          </Tap>
        </Reveal>;
      })}
    </View>
  </View>;
}

const s = StyleSheet.create({
  chips: { gap: 8, paddingTop: 4, paddingBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  name: { fontFamily: theme.fonts.medium, fontSize: 16, lineHeight: 22, color: c.text },
  desc: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 19, color: c.muted },
  meta: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 19, color: c.muted },
  top: { fontFamily: theme.fonts.medium, color: c.violet },
  price: { fontFamily: theme.fonts.medium, fontSize: 15, color: c.text, fontVariant: ['tabular-nums'] },
  toggle: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center' },
  toggleOn: { backgroundColor: c.violet, borderColor: c.violet },
});
