import { useRef, useState, type ReactNode } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { Tap, c, ui } from '@/src/components/ui';
import { money, operationError } from '@/src/lib/operation';

export function useOperation(refresh?: () => Promise<void>) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(write: () => Promise<unknown>, done?: () => void) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await write();
      await refresh?.();
      done?.();
    } catch (cause) {
      setError(operationError(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run, clear: () => setError('') };
}

export function AmountRow({ label, value }: { label: string; value: number }) {
  return <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 7 }}>
    <Text style={[ui.text, { flex: 1 }]}>{label}</Text>
    <Text style={[ui.rowTitle, { fontVariant: ['tabular-nums'], textAlign: 'right' }]}>{money(value)}</Text>
  </View>;
}

export function OperationDialog({ title, onClose, children, busy }: { title: string; onClose: () => void; children: ReactNode; busy?: boolean }) {
  return <Modal visible transparent animationType="none" onRequestClose={() => { if (!busy) onClose(); }}>
    <SafeAreaView style={{ flex: 1, backgroundColor: c.scrim, alignItems: 'center', justifyContent: 'center' }}>
      <View accessibilityViewIsModal style={{ flex: 1, width: '100%', maxWidth: 680, backgroundColor: c.bg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: c.line, paddingHorizontal: 20, minHeight: 68 }}>
          <Text accessibilityRole="header" style={[ui.heading, { flex: 1, marginBottom: 0 }]}>{title}</Text>
          <Tap accessibilityRole="button" accessibilityLabel="Fechar janela" disabled={busy} onPress={onClose}
            style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><X size={22} color={c.text} /></Tap>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 52, gap: 16 }}>
          {children}
        </ScrollView>
      </View>
    </SafeAreaView>
  </Modal>;
}
