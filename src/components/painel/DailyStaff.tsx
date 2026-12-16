import { useCallback, useEffect, useId, useState } from 'react';
import { Text, View } from 'react-native';
import { Tap, ui } from '@/src/components/ui';
import { api } from '@/src/lib/api';
import { money, result, roundMoney } from '@/src/lib/operation';
import { supabase } from '@/src/lib/supabase';
import type { Membership } from '@/src/lib/types';
import { layout, QueryNotice, useQuery, Option } from './shared';

type Sale = {
  id: string; number: number; staff_id: string | null; tip: number;
  order_items: { staff_id: string | null; qty: number; unit_price: number; commission_pct: number }[];
};

export function production(id: string, sales: Sale[]) {
  let produced = 0, tips = 0, commission = 0;
  const orders = [];
  for (const sale of sales) {
    const own = sale.staff_id === id;
    const items = sale.order_items.filter(item => (item.staff_id ?? sale.staff_id) === id);
    if (!own && !items.length) continue;
    if (own) tips += Number(sale.tip);
    let value = 0;
    for (const item of items) {
      const line = item.qty * item.unit_price;
      value += line;
      commission += roundMoney(line * item.commission_pct / 100);
    }
    produced += value;
    orders.push({ id: sale.id, number: sale.number, value });
  }
  return { produced, tips, commission, orders };
}

type Props = { member: Membership; unitId?: string; from: string; to: string; compact?: boolean; revision: number; onOrder: (id: string) => void };

export function DailyStaff(props: Props) {
  const { member: m, unitId, from } = props;
  return <Summary key={[m.businessId, m.role, m.staffId, unitId, from].join(':')} {...props} />;
}

function Summary({ member, unitId, from, to, compact, revision, onOrder }: Props) {
  const { businessId, role, staffId } = member;
  const [expanded, expand] = useState<string>();
  const channelId = useId();
  const load = useCallback(async () => {
    if (role === 'equipe' && !staffId) return [];
    const paid = supabase.from('orders').select('id,number,staff_id,tip,order_items(staff_id,qty,unit_price,commission_pct)')
      .eq('business_id', businessId).eq('status', 'paid').gte('closed_at', from).lt('closed_at', to).order('number');
    const visits = supabase.from('appointments').select('staff_id').eq('business_id', businessId)
      .in('status', ['confirmed', 'done']).gte('starts_at', from).lt('starts_at', to);
    if (unitId) {
      paid.eq('unit_id', unitId);
      visits.eq('unit_id', unitId);
    }
    const [staff, sales, appointments] = await Promise.all([api.allStaff(businessId), paid, visits]);
    const orders = result(sales) ?? [];
    const rows = result(appointments) ?? [];
    return staff.filter(person => (!unitId || person.unitId === unitId) && (role === 'dono' || person.id === staffId))
      .map(person => ({ ...person, ...production(person.id, orders), visits: rows.filter(row => row.staff_id === person.id).length }));
  }, [businessId, unitId, role, staffId, from, to]);
  const { data, refresh, error } = useQuery(load);
  useEffect(() => { if (revision) void refresh(); }, [revision, refresh]);
  useEffect(() => {
    const channel = supabase.channel('daily:' + channelId);
    for (const table of ['orders', 'appointments']) {
      channel.on('postgres_changes', { schema: 'public', table, event: '*', filter: 'business_id=eq.' + businessId }, () => void refresh());
    }
    channel.subscribe(state => { if (state === 'SUBSCRIBED') void refresh(); });
    return () => { void supabase.removeChannel(channel); };
  }, [channelId, businessId, refresh]);
  return <View style={layout.divider}>
    <Text style={ui.rowTitle}>Produção do dia</Text>
    <QueryNotice error={error} refresh={refresh} />
    {!error && !data?.length && <Text style={ui.detail}>{data ? 'Nenhum colaborador nesta seleção.' : 'Carregando…'}</Text>}
    <View style={compact ? layout.actions : layout.group}>
      {data?.map(person => {
        const open = expanded === person.id;
        return <View key={person.id} style={{ maxWidth: '100%' }}>
          <Tap accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ minHeight: 48, justifyContent: 'center' }}
            onPress={() => expand(open ? undefined : person.id)}>
            <Text style={ui.text}>{person.name} · {money(person.produced)}</Text>
            <Text style={ui.detail}>{person.orders.length} {person.orders.length === 1 ? 'comanda' : 'comandas'} · {person.visits} {person.visits === 1 ? 'atendimento' : 'atendimentos'}</Text>
            {(!compact || open) && <Text style={ui.detail}>Comissão {money(person.commission)} · Gorjetas {money(person.tips)}</Text>}
          </Tap>
          {open && !person.orders.length && <Text style={ui.detail}>Nenhuma comanda paga.</Text>}
          {open && person.orders.map(order => <Option key={order.id} label={'#' + order.number + ' · ' + money(order.value)} onPress={() => onOrder(order.id)} />)}
        </View>;
      })}
    </View>
  </View>;
}
