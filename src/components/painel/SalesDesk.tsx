import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { Button, Notice, appointmentLabel, c, ui } from '@/src/components/ui';
import { api } from '@/src/lib/api';
import { createWalkIn, money, result, unitOptions, type Order } from '@/src/lib/operation';
import { localDateKey } from '@/src/lib/slots';
import { supabase } from '@/src/lib/supabase';
import type { Membership } from '@/src/lib/types';
import { dayAfter, dayStart } from './LiveAgenda';
import { OperationDialog, useOperation } from './operationShared';
import { Field, Option, QueryNotice, layout, useQuery } from './shared';

export function NewSale({ member, unitId, onDismiss, onCreated }: {
  member: Membership; unitId?: string; onDismiss: () => void; onCreated: (id: string) => void;
}) {
  const { businessId, staffId } = member;
  const lookup = useQuery(useCallback(async () => {
    const [units, staff] = await Promise.all([unitOptions(businessId), api.allStaff(businessId)]);
    return { units: units.filter(row => row.active), staff: staff.filter(row => row.active) };
  }, [businessId]));
  const [selected, setSelected] = useState(unitId);
  const [staff, setStaff] = useState<string | null>(staffId);
  const [name, setName] = useState('');
  const op = useOperation();
  const units = lookup.data?.units ?? [];
  const unit = units.find(row => row.id === selected) ?? (units.length === 1 ? units[0] : undefined);
  const team = lookup.data?.staff.filter(row => row.unitId === unit?.id) ?? [];
  const person = team.find(row => row.id === staff);
  return <OperationDialog title="Venda de produto" onClose={onDismiss} busy={op.busy}>
    <QueryNotice error={lookup.error} refresh={lookup.refresh} />
    {!lookup.data && !lookup.error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando unidades" />}
    {lookup.data && <>
      <Text style={ui.detail}>Unidade</Text>
      {units.length ? <View style={layout.actions}>
        {units.map(row => <Option key={row.id} label={row.name} selected={row.id === unit?.id} disabled={op.busy} onPress={() => setSelected(row.id)} />)}
      </View> : <Notice text="Cadastre uma unidade ativa para vender." />}
      {!!team.length && <>
        <Text style={ui.detail}>Colaborador da venda</Text>
        <View style={layout.actions}>
          <Option label="Sem colaborador" selected={!person} disabled={op.busy} onPress={() => setStaff(null)} />
          {team.map(row => <Option key={row.id} label={row.name} selected={row.id === person?.id} disabled={op.busy} onPress={() => setStaff(row.id)} />)}
        </View>
      </>}
      <Field label="Nome do cliente (opcional)" autoCapitalize="words" value={name} onChangeText={setName} maxLength={80} editable={!op.busy} />
      {!!op.error && <Notice text={op.error} />}
      <Button label={op.busy ? 'Criando…' : 'Criar comanda avulsa'} disabled={!unit || op.busy} onPress={() => {
        if (unit) void op.run(async () => {
          const order = await createWalkIn(businessId, unit.id, person?.id ?? null, name);
          onCreated(order.id);
        });
      }} />
    </>}
  </OperationDialog>;
}

export function SalesDesk({ businessId, revision, onSell, onOrder }: {
  businessId: string; revision: number; onSell: () => void; onOrder: (id: string) => void;
}) {
  const [status, setStatus] = useState<Order['status']>('open');
  const [day, setDay] = useState(() => localDateKey(new Date()));
  const today = localDateKey(new Date());
  const [search, setSearch] = useState('');
  const { data, error, refresh } = useQuery(useCallback(async () => {
    const query = supabase.from('orders').select('*,units(name)').eq('business_id', businessId).eq('status', status);
    if (status === 'paid') query.gte('closed_at', dayStart(day)).lt('closed_at', dayStart(dayAfter(day, 1)));
    const rows = result(await query.order(status === 'paid' ? 'closed_at' : 'created_at', { ascending: false })) ?? [];
    return { status, day, rows: rows as (Order & { units: { name: string } | null })[] };
  }, [businessId, status, day]));
  useEffect(() => { if (revision > 0) void refresh(); }, [revision, refresh]);
  const filtered = data?.status === status && data.day === day ? data.rows.filter(order =>
    String(order.number).includes(search.trim()) || (order.customer_name ?? '').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))) : undefined;

  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
      <Text accessibilityRole="header" style={[ui.heading, { marginBottom: 0 }]}>Vendas</Text>
      <Button label="Vender produto" onPress={onSell} />
    </View>
    <ScrollView horizontal contentContainerStyle={layout.nav} keyboardShouldPersistTaps="handled">
      <Option role="tab" label="Em aberto" selected={status === 'open'} onPress={() => setStatus('open')} />
      <Option role="tab" label="Finalizadas" selected={status === 'paid'} onPress={() => setStatus('paid')} />
      <Option role="tab" label="Canceladas" selected={status === 'cancelled'} onPress={() => setStatus('cancelled')} />
    </ScrollView>
    {status === 'paid' && <View style={layout.actions}>
      <Option label="Dia anterior" onPress={() => setDay(dayAfter(day, -1))} />
      <Option label="Hoje" onPress={() => setDay(today)} selected={day === today} />
      <Option label="Próximo dia" onPress={() => setDay(dayAfter(day, 1))} disabled={day >= today} />
      {day !== today && <Text style={ui.detail}>{day.split('-').reverse().join('/')}</Text>}
    </View>}
    <Field label="Buscar por cliente ou comanda" value={search} onChangeText={setSearch} />
    <QueryNotice error={error} refresh={refresh} />
    {!filtered && !error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando vendas" />}
    {filtered && !filtered.length && <Text style={ui.detail}>Nenhuma comanda encontrada.</Text>}
    {filtered?.map(order => <View key={order.id} style={layout.divider}>
      <Text style={ui.rowTitle}>#{order.number} · {order.customer_name || 'Venda de balcão'}{status === 'paid' ? ' · ' + money(Number(order.total)) : ''}</Text>
      <Text style={ui.detail}>{[order.units?.name, order.appointment_id ? 'Atendimento' : 'Venda avulsa', appointmentLabel(order.closed_at ?? order.created_at)].filter(Boolean).join(' · ')}</Text>
      <View style={{ alignSelf: 'flex-start' }}><Option label={status === 'paid' ? 'Ver recibo' : 'Abrir comanda'}
        accessibilityLabel={(status === 'paid' ? 'Ver recibo' : 'Abrir comanda') + ' #' + order.number} onPress={() => onOrder(order.id)} /></View>
    </View>)}
  </View>;
}
