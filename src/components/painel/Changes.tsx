import { useCallback, useEffect, useId } from 'react';
import { Text, View } from 'react-native';
import { appointmentNames, Button, ui } from '@/src/components/ui';
import { money, result, roundMoney } from '@/src/lib/operation';
import { supabase } from '@/src/lib/supabase';
import type { Appointment } from '@/src/lib/types';
import { layout, useQuery } from './shared';

type Request = { id: string; appointment_id: string; service_names: string; duration_min: number; price: number | null; note: string | null };

export function useChanges(businessId: string, appointmentId?: string | null, reload?: () => Promise<void>) {
  const key = useId();
  const query = useQuery(useCallback(async () => {
    if (appointmentId === null) return new Map<string, Request>();
    const pending = supabase.from('change_requests').select('id,appointment_id,service_names,duration_min,price,note')
      .eq('business_id', businessId).eq('status', 'pending');
    if (appointmentId) pending.eq('appointment_id', appointmentId);
    return new Map<string, Request>((result(await pending) ?? []).map(row => [row.appointment_id, row]));
  }, [businessId, appointmentId]));
  const { refresh } = query;
  useEffect(() => {
    if (appointmentId === null) return;
    const channel = supabase.channel('changes:' + key)
      .on('postgres_changes', { schema: 'public', table: 'change_requests', event: '*',
        filter: appointmentId ? 'appointment_id=eq.' + appointmentId : 'business_id=eq.' + businessId },
      () => { void refresh(); void reload?.(); })
      .subscribe(state => { if (state === 'SUBSCRIBED') void refresh(); });
    return () => { void supabase.removeChannel(channel); };
  }, [businessId, appointmentId, key, refresh, reload]);
  return query;
}

export function ChangeCard({ appointment, request, busy, decide }: {
  appointment: Appointment; request: Request; busy: boolean; decide: (approve: boolean) => void;
}) {
  const minutes = request.duration_min - (appointment.durationMin ??
    (Date.parse(appointment.endsAt) - Date.parse(appointment.startsAt)) / 60000);
  const delta = request.price == null || appointment.price == null ? null : roundMoney(request.price - appointment.price);
  const price = delta == null ? request.price == null ? 'Preço a consultar' : 'Novo preço ' + money(request.price)
    : (delta > 0 ? '+' : '') + money(delta);
  return <View style={layout.divider}>
    <Text style={ui.rowTitle}>Pedido de troca</Text>
    <Text style={ui.text}>Cliente pediu: {appointmentNames(appointment)} → {request.service_names}</Text>
    <Text style={ui.detail}>{minutes > 0 ? '+' : ''}{minutes} min · {price}</Text>
    {!!request.note && <Text style={ui.text}>{request.note}</Text>}
    <View style={layout.actions}>
      <Button label="Autorizar" disabled={busy} onPress={() => decide(true)} />
      <Button label="Recusar" secondary disabled={busy} onPress={() => decide(false)} />
    </View>
  </View>;
}
