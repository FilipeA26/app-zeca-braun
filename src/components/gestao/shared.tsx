import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useEffect, useId, type ReactNode } from 'react';
import { supabase } from '@/src/lib/supabase';
import { Tap, c, ui } from '@/src/components/ui';
import { Option, QueryNotice, layout } from '@/src/components/painel/shared';
import { theme } from '@/src/theme';

export const styles = StyleSheet.create({
  section: { minWidth: 0, gap: 12, marginTop: 12 },
  group: { gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  split: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  field: { flex: 1, minWidth: 135 },
  form: { padding: 16, gap: 10, borderRadius: 14, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line },
  figure: { fontFamily: theme.fonts.bold, color: c.text, fontSize: 14, fontVariant: ['tabular-nums'], flexShrink: 0, textAlign: 'right' },
  heading: { ...ui.heading, marginBottom: 0 },
});

export function Menu<T extends string>({ items, value, change, compact }: {
  items: readonly T[]; value: T; change: (value: T) => void; compact?: boolean;
}) {
  if (compact) return <View accessibilityRole="tablist" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
    {items.map(item => <Tap key={item} accessibilityRole="tab" accessibilityState={{ selected: value === item }} onPress={() => change(item)}
      style={[layout.option, { paddingHorizontal: 6, flexGrow: 1 }, value === item && layout.selected]}>
      <Text style={[ui.choiceText, { fontSize: 13 }, value === item && { color: c.violet }]}>{item}</Text>
    </Tap>)}
  </View>;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', gap: 8, paddingVertical: 3 }}>
      {items.map(item => <Option key={item} role="tab" label={item} selected={value === item} onPress={() => change(item)} />)}
    </View>
  </ScrollView>;
}

export function Resource<T>({ query, children }: {
  query: { data: T | undefined; error: string; refresh: () => void }; children: (data: T) => ReactNode;
}) {
  if (query.error) return <QueryNotice error={query.error} refresh={query.refresh} />;
  if (query.data === undefined) return <ActivityIndicator accessibilityLabel="Carregando" color={c.violet} />;
  return <>{children(query.data)}</>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <Text style={ui.detail}>{children}</Text>;
}

export function useOrderRefresh(id: string, refresh: () => Promise<void>) {
  const instance = useId();
  useEffect(() => {
    const channel = supabase.channel('gestao-orders:' + id + ':' + instance)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: 'business_id=eq.' + id }, () => void refresh())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [id, instance, refresh]);
}

