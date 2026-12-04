import { useEffect, useState, type ComponentProps } from 'react';
import { StyleSheet, Text, View, type LayoutRectangle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Tabs } from 'expo-router';
import { useStage } from '@/src/components/stage';
import { Tap } from '@/src/components/ui';
import { haptic } from '@/src/lib/haptics';
import { DUR, EASE_MOVE } from '@/src/motion';
import { theme } from '@/src/theme';

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
const c = theme.colors;

/** Altura total que a barra ocupa (para o conteúdo não ficar embaixo dela). */
export const TAB_BAR_SPACE = 64 + 16;

/**
 * Barra flutuante em pílula. O destaque desliza até a aba tocada (transform + width de um
 * elemento absoluto sem filhos: não re-diagrama nada). A troca de tela em si é um crossfade curto.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BarProps) {
  const insets = useSafeAreaInsets();
  const { active: stage } = useStage();
  const reduce = useReducedMotion();
  const [layouts, setLayouts] = useState<Record<number, LayoutRectangle>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);

  useEffect(() => {
    const l = layouts[state.index];
    if (!l) return;
    const cfg = { duration: reduce ? 0 : DUR.base, easing: EASE_MOVE };
    x.set(w.get() === 0 ? l.x : withTiming(l.x, cfg));
    w.set(w.get() === 0 ? l.width : withTiming(l.width, cfg));
  }, [state.index, layouts, reduce]);

  const pill = useAnimatedStyle(() => ({ width: w.get(), transform: [{ translateX: x.get() }] }));

  return <View pointerEvents="box-none" style={[s.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
    <View style={[s.bar, { backgroundColor: stage ? c.surfaceGlass : c.barGlass }]} accessibilityRole="tablist">
      <Animated.View pointerEvents="none" style={[s.pill, pill]} />
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const color = focused ? c.text : c.muted;
        const label = typeof options.title === 'string' ? options.title : route.name;
        return <Tap key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label} scaleTo={0.94}
          onLayout={e => { const l = e.nativeEvent.layout; setLayouts(v => (v[index]?.x === l.x && v[index]?.width === l.width ? v : { ...v, [index]: l })); }}
          onPress={() => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) { haptic.select(); navigateToTab(route.key); }
          }}
          style={s.item}>
          {options.tabBarIcon?.({ focused, color, size: 21 })}
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={[s.label, route.name === 'agenda' && s.longLabel, { color }]}>{label}</Text>
        </Tap>;
      })}
    </View>
  </View>;
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: 16 },
  bar: {
    flexDirection: 'row', width: '100%', maxWidth: 440, height: 64, padding: 6, borderRadius: 32,
    borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong,
    shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12,
  },
  pill: { position: 'absolute', top: 6, bottom: 6, left: 0, borderRadius: 26, backgroundColor: c.surfaceHi },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: 26 },
  longLabel: { fontSize: 8.5 },
  label: { fontFamily: theme.fonts.medium, fontSize: 10 },
});
