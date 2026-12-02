import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { DUR, EASE, STAGGER } from '@/src/motion';

/**
 * Entrada em sequência: sobe 12 px e aparece, uma batida (35 ms) depois do irmão anterior.
 * Feito com valor compartilhado, não com animação de layout: no web a `entering` com atraso
 * deixava o elemento preso em `position: absolute` por cima da página.
 */
export function Reveal({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) { p.set(1); return; }
    p.set(withDelay(Math.min(index, 8) * STAGGER, withTiming(1, { duration: DUR.base, easing: EASE })));
  }, []);
  const animated = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 12 }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/**
 * "Pousa" no lugar: nasce em 60% (nunca do zero), passa 6% do ponto e assenta.
 * `overshoot={false}` para o que é pequeno e frequente (o check do serviço).
 */
export function Pop({ children, style, overshoot = true, duration = DUR.reveal }: { children: ReactNode; style?: StyleProp<ViewStyle>; overshoot?: boolean; duration?: number }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) { p.set(1); return; }
    p.set(withTiming(1, { duration, easing: EASE }));
  }, []);
  const animated = useAnimatedStyle(() => {
    const v = p.get();
    // 0 → 0,6 → (0,7 do tempo) 1,06 → 1
    const scale = overshoot ? (v < 0.7 ? 0.6 + (v / 0.7) * 0.46 : 1.06 - ((v - 0.7) / 0.3) * 0.06) : 0.6 + v * 0.4;
    return { opacity: Math.min(1, v * 2), transform: [{ scale }] };
  });
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
