import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { api, errorMessage } from '@/src/lib/api';
import { readRestrictions } from '@/src/lib/customerServices';
import { bundleServices } from '@/src/lib/slots';
import { supabase } from '@/src/lib/supabase';
import type { Appointment, Service } from '@/src/lib/types';
import { Button, Chip, Notice, c, priceLabel, ui } from './ui';

const labels = {
  pending: 'Aguardando o barbeiro', approved: 'Pedido autorizado',
  rejected: 'Pedido recusado', cancelled: 'Pedido cancelado',
};
export type Change = { id: string; appointment_id: string; service_names: string; status: keyof typeof labels };

export async function latestChanges(customer: string) {
  const { data, error } = await supabase.from('change_requests')
    .select('id,appointment_id,service_names,status').eq('customer_id', customer)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  const latest = new Map<string, Change>();
  for (const row of data ?? []) {
    if (!latest.has(row.appointment_id)) latest.set(row.appointment_id, row);
  }
  return latest;
}

const messages: Record<string, string> = {
  NOT_YOUR_APPOINTMENT: 'Este horário pertence a outra conta.',
  NOT_CHANGEABLE: 'Este horário não aceita mais alterações.',
  INVALID_SERVICE: 'Um serviço ficou indisponível. Reabra a seleção.',
  SAME_SERVICES: 'Escolha serviços diferentes dos atuais.',
  ALREADY_PENDING: 'Já existe um pedido aguardando resposta.',
  STAFF_CANNOT_SERVICE: 'O profissional não faz essa combinação. Reabra a seleção.',
  NOT_PENDING: 'O pedido já foi resolvido.',
};

export function CustomerChange({ a, change, refresh }: { a: Appointment; change?: Change; refresh: () => void }) {
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<Service[]>();
  const [ids, setIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = change?.status === 'pending';
  const original = a.serviceIds?.length ? a.serviceIds : [a.serviceId];
  const proposed = bundleServices(catalog?.filter(s => ids.includes(s.id)) ?? []);
  const same = ids.length === original.length && ids.every(id => original.includes(id));

  useEffect(() => {
    if (!open || !a.businessId) return;
    let active = true;
    Promise.all([api.allServices(a.businessId), readRestrictions(a.businessId)])
      .then(([services, off]) => {
        if (!active) return;
        const available = services.filter(s => s.active && (!a.barberId || !off.get(a.barberId)?.has(s.id)));
        setCatalog(available);
        setIds(available.filter(s => original.includes(s.id)).map(s => s.id));
      }).catch(() => { if (active) setError('Não foi possível carregar os serviços. Feche e tente novamente.'); });
    return () => { active = false; };
  }, [open, a.businessId, a.barberId, a.id]);

  async function submit() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = change?.status === 'pending'
        ? await supabase.rpc('cancel_change_request', { p_id: change.id })
        : await supabase.rpc('request_change', { p_appointment: a.id, p_service_ids: ids, p_note: note.trim() || null });
      if (result.error) throw new Error(result.error.message);
      setOpen(false);
      setNote('');
      refresh();
    } catch (e) {
      const code = Object.keys(messages).find(key => e instanceof Error && e.message.includes(key));
      setError(code ? messages[code] : errorMessage(e));
      if (code === 'NOT_PENDING' || code === 'ALREADY_PENDING') refresh();
    } finally { setBusy(false); }
  }

  return <View style={{ gap: 10 }}>
    {change && <Text style={ui.text}>{labels[change.status]} · {change.service_names}</Text>}
    {!!error && <Notice text={error} />}
    {pending ? <Button secondary disabled={busy} label="Cancelar pedido" onPress={submit} />
      : !open ? <Button secondary label="Pedir troca de serviço" onPress={() => {
        setCatalog(undefined); setError(''); setOpen(true);
      }} /> : <>
        <Text style={ui.text}>Quais serviços você quer manter ou incluir?</Text>
        {!catalog && !error && <Text style={ui.detail}>Buscando serviços…</Text>}
        {catalog?.length === 0 && <Text style={ui.detail}>Sem serviços disponíveis para troca.</Text>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {catalog?.map(s => <Chip key={s.id} label={s.name} selected={ids.includes(s.id)}
            onPress={() => !busy && setIds(old => old.includes(s.id) ? old.filter(id => id !== s.id) : [...old, s.id])} />)}
        </View>
        {proposed && <Difference a={a} proposed={proposed} />}
        {ids.length > 10 && <Notice text="Escolha até 10 serviços." />}
        <TextInput style={ui.input} editable={!busy} placeholderTextColor={c.muted} maxLength={200}
          accessibilityLabel="Observação opcional" placeholder="Observação opcional" value={note} onChangeText={setNote} />
        <Button label={busy ? 'Enviando…' : 'Enviar pedido'} disabled={busy || !proposed || same || ids.length > 10} onPress={submit} />
        <Button secondary disabled={busy} label="Fechar" onPress={() => { setOpen(false); setError(''); setNote(''); }} />
      </>}
  </View>;
}

function Difference({ a, proposed }: { a: Appointment; proposed: Service }) {
  const minutes = a.durationMin ?? Math.round((Date.parse(a.endsAt) - Date.parse(a.startsAt)) / 60000);
  const delta = proposed.durationMin - minutes;
  const cents = proposed.price == null || a.price == null ? null : Math.round((proposed.price - a.price) * 100);
  const difference = cents == null ? 'Diferença a consultar' : cents === 0 ? 'Mesmo preço'
    : (cents > 0 ? '+' : '−') + priceLabel(Math.abs(cents) / 100);
  return <View>
    <Text style={ui.text}>{proposed.durationMin} min · {priceLabel(proposed.price)}</Text>
    <Text style={ui.detail}>{delta ? (delta > 0 ? '+' : '') + delta + ' min' : 'Mesma duração'} · {difference}</Text>
  </View>;
}
