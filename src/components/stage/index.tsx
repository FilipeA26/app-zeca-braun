import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type ComponentRef } from 'react';
import { AccessibilityInfo, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { theme } from '@/src/theme';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import MeshLoader from './MeshLoader';
import { stageSource } from './source';
import type { SharedValue } from 'react-native-reanimated';
import type { StagePhotoProps, StagePhotoSource, StageRect } from './types';
export type { StagePhotoProps, StagePhotoSource, StageRect } from './types';

const KEY = 'zb:stage';
interface Selection { photo: StagePhotoSource; from: StageRect }
interface StageContextValue {
  active: boolean;
  photo: StagePhotoSource | null;
  transitioning: boolean;
  progress: SharedValue<number>;
  reduced: boolean;
  open: (photo: StagePhotoSource, fromRect: StageRect) => void;
  close: () => void;
}
const Context = createContext<StageContextValue | null>(null);
export function useStage() {
  const context = useContext(Context);
  if (!context) throw new Error('useStage precisa de StageProvider');
  return context;
}

export function StageProvider({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const initialReduced = useReducedMotion();
  const [reduced, setReduced] = useState(initialReduced);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [active, setActive] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [pending, setPending] = useState<boolean | null>(null);
  const progress = useSharedValue(0);
  const touched = useRef(false);
  const serial = useRef(0);
  const storageQueue = useRef(Promise.resolve());
  const persist = useCallback((photo: StagePhotoSource | null) => {
    storageQueue.current = storageQueue.current.catch(() => {}).then(async () => {
      if (!photo) await AsyncStorage.removeItem(KEY);
      else {
        // Store a resolved URI, never a Metro numeric asset ID that changes on builds.
        const resolved = stageSource(photo);
        if (resolved?.uri) await AsyncStorage.setItem(KEY, JSON.stringify({ uri: resolved.uri }));
      }
    });
    void storageQueue.current.catch(error => console.warn('Palco: nao foi possivel salvar a foto', error));
  }, []);
  useEffect(() => {
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    let mounted = true;
    void AsyncStorage.getItem(KEY).then(raw => {
      if (!mounted || touched.current || !raw) return;
      try {
        const saved: unknown = JSON.parse(raw);
        if (typeof saved !== 'object' || !saved || !('uri' in saved) || typeof saved.uri !== 'string') return;
        setSelection({ photo: { uri: saved.uri }, from: { x: 0, y: 0, width, height } });
        progress.set(1);
        setActive(true);
      } catch { /* A corrupt preference must never prevent using the app. */ }
    }).catch(error => console.warn('Palco: nao foi possivel restaurar a foto', error));
    return () => { mounted = false; sub.remove(); };
  }, [height, width, progress]);
  const finish = useCallback((id: number, opening: boolean) => {
    if (id !== serial.current) return;
    setTransitioning(false);
    if (!opening) { setSelection(null); setActive(false); }
  }, []);
  const animate = useCallback((opening: boolean, id: number) => {
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(finish, id, opening);
    };
    if (reduced) progress.set(withTiming(opening ? 1 : 0, { duration: 180, easing: Easing.bezier(0.23, 1, 0.32, 1), reduceMotion: ReduceMotion.Never }, done));
    else progress.set(withSpring(opening ? 1 : 0, { duration: 400, dampingRatio: 1, overshootClamping: true, reduceMotion: ReduceMotion.Never }, done));
  }, [finish, progress, reduced]);
  const open = useCallback((photo: StagePhotoSource, from: StageRect) => {
    if (![from.x, from.y, from.width, from.height].every(Number.isFinite) || from.width <= 0 || from.height <= 0) return;
    touched.current = true;
    serial.current += 1;
    setSelection({ photo, from });
    setActive(true);
    setTransitioning(true);
    progress.set(0);
    persist(photo);
    setPending(true);
  }, [animate, persist, progress]);
  const close = useCallback(() => {
    if (!selection) return;
    touched.current = true;
    serial.current += 1;
    setTransitioning(true);
    persist(null);
    setPending(false);
  }, [animate, persist, selection]);
  const ready = useCallback(() => {
    if (pending === null) return;
    setPending(null);
    animate(pending, serial.current);
  }, [animate, pending]);
  const value = useMemo(() => ({ active, photo: selection?.photo ?? null, transitioning, open, close, progress, reduced }), [active, close, open, selection, transitioning, progress, reduced]);
  const overlayStyle = useAnimatedStyle(() => ({ opacity: reduced ? 1 : 1 - Math.max(0, (progress.get() - 0.88) / 0.12) }));
  return <Context.Provider value={value}>
    <View style={styles.root}>{children}
      {selection && transitioning && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.transition, overlayStyle]} testID="stage-transition">
        <MeshLoader photo={selection.photo} from={selection.from} width={width} height={height} progress={progress} reduced={reduced} onReady={ready} />
      </Animated.View>}
    </View>
  </Context.Provider>;
}

export function StageBackground() {
  const { photo, active, progress, reduced } = useStage();
  const fadeStyle = useAnimatedStyle(() => ({ opacity: reduced ? progress.get() : Math.max(0, (progress.get() - 0.65) / 0.35) }));
  if (!active || !photo) return null;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fadeStyle]} testID="stage-background">
    <Image source={photo} resizeMode="cover" blurRadius={4} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.bg, opacity: 0.55 }]} />
  </Animated.View>;
}

export function StageCollapseButton() {
  const { active, close } = useStage();
  if (!active) return null;
  return <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Recolher foto de fundo" style={({ pressed }) => [styles.collapse, { opacity: pressed ? 0.7 : 1 }]}>
    <Text style={styles.collapseText}>Recolher</Text>
  </Pressable>;
}

export function StagePhoto({ photo, unitId, style, children, accessibilityLabel }: StagePhotoProps) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const { open, close, active, progress } = useStage();
  const photoStyle = useAnimatedStyle(() => ({ opacity: 1 - 0.86 * progress.get() }));
  return <Pressable ref={ref} disabled={!photo} testID={`stage-photo-${unitId}`} accessibilityRole="button"
    accessibilityLabel={accessibilityLabel ?? 'Usar foto da unidade como fundo'}
    accessibilityHint="A foto cresce e permanece atrás das telas do aplicativo."
    onLongPress={active ? close : undefined}
    onPress={event => {
      if (!photo) return;
      const { locationX, locationY } = event.nativeEvent;
      // The mesh starts with the thumbnail's real corners (the full-bleed hero has square ones).
      const radius = StyleSheet.flatten([styles.thumbnail, style])?.borderRadius;
      ref.current?.measureInWindow((x, y, width, height) => open(photo, { x, y, width, height, radius: typeof radius === 'number' ? radius : 0, touchX: locationX / width, touchY: locationY / height }));
    }}
    style={({ pressed }) => [styles.thumbnail, style, { opacity: pressed ? 0.9 : 1, backgroundColor: active ? 'transparent' : theme.colors.surface }]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, photoStyle]}>
    {photo && <Image source={photo} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />}
    {/* Real colour, no tint: only a neutral ink veil from the bottom keeps the caption legible. */}
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs><LinearGradient id={`veil-${unitId}`} x1="0" y1="1" x2="0" y2="0">
        <Stop offset="0" stopColor={theme.colors.bg} stopOpacity={0.7} />
        <Stop offset="0.55" stopColor={theme.colors.bg} stopOpacity={0} />
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill={`url(#veil-${unitId})`} />
    </Svg>
    </Animated.View>
    {children}
  </Pressable>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  transition: { zIndex: 100, overflow: 'hidden' },
  thumbnail: { aspectRatio: 4 / 5, borderRadius: 20, overflow: 'hidden', minHeight: 48, backgroundColor: theme.colors.surface },
  collapse: { minHeight: 48, minWidth: 48, justifyContent: 'center', paddingHorizontal: 16 },
  collapseText: { color: theme.colors.text, fontFamily: theme.fonts.medium, fontSize: 14 },
});
