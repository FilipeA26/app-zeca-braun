import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useBusiness } from '@/src/components/BusinessContext';
import { Button, Notice, Tap, c, ui } from '@/src/components/ui';
import { errorMessage } from '@/src/lib/api';

export const layout = StyleSheet.create({
  nav: { flexDirection: 'row', gap: 8, marginVertical: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 8 },
  group: { gap: 8, marginTop: 12 },
  divider: { borderBottomColor: c.line, borderBottomWidth: 1, paddingVertical: 14, gap: 4 },
  option: { minHeight: 48, minWidth: 48, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.line, borderRadius: 12 },
  selected: { borderColor: c.violet, backgroundColor: c.surfaceHi },
});

export function Option({ label, accessibilityLabel, role = 'button', selected, onPress, disabled, danger }: {
  label: string; accessibilityLabel?: string; role?: 'button' | 'tab'; selected?: boolean; onPress: () => void; disabled?: boolean; danger?: boolean;
}) {
  return <Tap accessibilityRole={role} accessibilityLabel={accessibilityLabel} accessibilityState={{ selected, disabled }} onPress={onPress} disabled={disabled}
    style={[layout.option, selected && layout.selected, disabled && { opacity: 0.4 }]}>
    <Text style={[ui.choiceText, (selected || danger) && { color: danger ? c.danger : c.violet }]}>{label}</Text>
  </Tap>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View>
    <Text style={ui.label}>{label}</Text>
    <TextInput {...props} style={[ui.input, props.style]} accessibilityLabel={label} placeholderTextColor={c.muted} />
  </View>;
}

export function useQuery<T>(load: () => Promise<T>) {
  const revision = useRef(0);
  const [data, setData] = useState<T>();
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    const request = ++revision.current;
    setError('');
    try {
      const fresh = await load();
      if (request === revision.current) setData(fresh);
    } catch (e) {
      if (request === revision.current) setError(errorMessage(e));
    }
  }, [load]);
  useEffect(() => {
    void refresh();
    return () => { revision.current++; };
  }, [refresh]);
  return { data, error, refresh };
}

export function useSave(id: string, refresh: () => Promise<void>) {
  const { business, reload } = useBusiness();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const reset = () => { setError(''); setSaved(false); };
  async function save(write: () => Promise<void>, after?: () => void) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    reset();
    try {
      await write();
      after?.();
      setSaved(true);
      await Promise.all([refresh(), business.id === id ? reload() : undefined]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, saved, save, reset };
}

export function QueryNotice({ error, refresh }: { error: string; refresh: () => void }) {
  return error ? <View><Notice text={error} /><Button label="Tentar novamente" onPress={refresh} secondary /></View> : null;
}

export function SaveNotice({ error, saved }: { error: string; saved: boolean }) {
  return error ? <Notice text={error} /> : saved ? <Text accessibilityLiveRegion="polite" style={ui.detail}>Alterações salvas.</Text> : null;
}

