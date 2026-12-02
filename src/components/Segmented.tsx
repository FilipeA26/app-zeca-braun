import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type LayoutRectangle, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Tap } from '@/src/components/ui';
import { haptic } from '@/src/lib/haptics';
import { DUR, EASE_MOVE } from '@/src/motion';
import { theme } from '@/src/theme';

const c = theme.colors;

/**
 * Escolha entre irmãos com um destaque que desliza até o item tocado.
 * `pill`: fundo claro atrás do item (seletor de unidade). `line`: traço embaixo (abas da vitrine).
 */
export function Segmented<T extends string>({ items, value, onChange, variant = 'line', style }: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  variant?: 'pill' | 'line';
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const [layouts, setLayouts] = useState<Partial<Record<T, LayoutRectangle>>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);

  useEffect(() => {
    const l = layouts[value];
    if (!l) return;
    const first = w.get() === 0;
    const cfg = { duration: reduce ? 0 : DUR.base, easing: EASE_MOVE };
    x.set(first ? l.x : withTiming(l.x, cfg));
    w.set(first ? l.width : withTiming(l.width, cfg));
  }, [value, layouts, reduce]);

  const mark = useAnimatedStyle(() => ({ width: w.get(), transform: [{ translateX: x.get() }] }));
  const pill = variant === 'pill';

  return <View accessibilityRole="tablist" style={[pill ? s.pillWrap : s.lineWrap, style]}>
    <Animated.View pointerEvents="none" style={[pill ? s.pillMark : s.lineMark, mark]} />
    {items.map(item => {
      const on = item.id === value;
      return <Tap key={item.id} accessibilityRole="tab" accessibilityState={{ selected: on }} scaleTo={0.95}
        onLayout={e => { const l = e.nativeEvent.layout; setLayouts(v => (v[item.id]?.x === l.x && v[item.id]?.width === l.width ? v : { ...v, [item.id]: l })); }}
        onPress={() => { if (!on) { haptic.select(); onChange(item.id); } }}
        style={pill ? s.pillItem : s.lineItem}>
        <Text style={[pill ? s.pillText : s.lineText, on && { color: pill ? c.bg : c.text }]}>{item.label}</Text>
      </Tap>;
    })}
  </View>;
}

const s = StyleSheet.create({
  pillWrap: { flexDirection: 'row', padding: 4, borderRadius: 24, backgroundColor: c.scrim, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(244,242,246,0.14)' },
  pillMark: { position: 'absolute', top: 4, bottom: 4, left: 0, borderRadius: 20, backgroundColor: c.text },
  pillItem: { minHeight: 40, paddingHorizontal: 16, justifyContent: 'center' },
  pillText: { fontFamily: theme.fonts.medium, fontSize: 14, color: c.text },
  lineWrap: { flexDirection: 'row', gap: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  lineMark: { position: 'absolute', bottom: -1, left: 0, height: 2, borderRadius: 1, backgroundColor: c.violet },
  lineItem: { minHeight: 52, paddingHorizontal: 10, justifyContent: 'center' },
  lineText: { fontFamily: theme.fonts.medium, fontSize: 15, color: c.muted },
});
