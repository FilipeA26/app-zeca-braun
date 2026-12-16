import { DailyStaff } from './DailyStaff';
import type { Membership } from '@/src/lib/types';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useAuth } from '@/src/components/AuthContext';
import { Button, Notice, c, timeLabel, ui } from '@/src/components/ui';
import { amount, isCash, money, result, roundMoney, type CashMove, type CashSession, type Order, type OrderItem, type Payment } from '@/src/lib/operation';
import { localDateKey } from '@/src/lib/slots';
import { supabase } from '@/src/lib/supabase';
import { dayAfter, dayStart } from './LiveAgenda';
import { AmountRow, OperationDialog, useOperation } from './operationShared';
import { Field, Option, QueryNotice, layout, useQuery } from './shared';

type CashOrder = Order & { order_items: OrderItem[]; order_payments: Payment[] };
type Props = { member: Membership; businessId: string; unitId: string; unitName: string; onSell: () => void; onOrder: (id: string) => void; revision: number };
type Mode = 'abrir' | 'suprimento' | 'sangria' | 'fechar';
const titles = { abrir: 'Abrir caixa', suprimento: 'Suprimento', sangria: 'Sangria', fechar: 'Fechar caixa' };
const sum = <T,>(rows: T[], value: (row: T) => number) => roundMoney(rows.reduce((total, row) => total + value(row), 0));

async function ledger(businessId: string, unitId: string, day: string) {
  const from = dayStart(day);
  const to = dayStart(dayAfter(day, 1));
  const [cash, staff] = await Promise.all([
    supabase.from('cash_sessions').select('*').eq('business_id', businessId).eq('unit_id', unitId)
      .lt('opened_at', to).or('closed_at.is.null,closed_at.gte.' + from).order('opened_at', { ascending: false }),
    supabase.from('staff').select('name,user_id').eq('business_id', businessId).not('user_id', 'is', null),
  ]);
  const sessions = (result(cash) ?? []) as CashSession[];
  const current = sessions.find(session => !session.closed_at);
  const paid = supabase.from('orders').select('*,order_items(*),order_payments(*)')
    .eq('business_id', businessId).eq('unit_id', unitId).eq('status', 'paid');
  const dayRange = (field: string) => 'and(' + field + '.gte.' + from + ',' + field + '.lt.' + to + ')';
  const sessionIds = sessions.map(session => session.id);
  paid.or(dayRange('closed_at') + (sessionIds.length ? ',cash_session_id.in.(' + sessionIds.join(',') + ')' : ''));
  const [sales, moves] = await Promise.all([
    paid,
    sessionIds.length ? supabase.from('cash_moves').select('*').eq('business_id', businessId).in('cash_session_id', sessionIds) : { data: [], error: null },
  ]);
  const orders = (result(sales) ?? []) as CashOrder[];
  const transfers = (result(moves) ?? []) as CashMove[];
  const expected = new Map(sessions.map(session => [session.id, roundMoney(Number(session.opening_amount)
    + sum(orders.filter(order => order.cash_session_id === session.id), order =>
      sum(order.order_payments.filter(payment => isCash(payment.method_name)), payment => Number(payment.amount)))
    + sum(transfers.filter(move => move.cash_session_id === session.id), move => Number(move.amount) * (move.kind === 'sangria' ? -1 : 1)))]));
  const sameDay = (date: string | null) => date != null && localDateKey(new Date(date)) === day;
  return {
    day, current, sessions, orders: orders.filter(order => sameDay(order.closed_at)),
    moves: transfers.filter(move => sameDay(move.created_at)),
    operators: new Map((result(staff) ?? []).map(person => [person.user_id, person.name])),
    expected, cashOnHand: current ? expected.get(current.id) ?? null : null,
  };
}

export function CashDesk({ member, businessId, unitId, unitName, onSell, onOrder, revision }: Props) {
  const { session, profile } = useAuth();
  const [day, setDay] = useState(() => localDateKey(new Date()));
  const [tab, setTab] = useState<'Movimentações' | 'Caixas do dia' | 'Resumo do dia'>('Movimentações');
  const [mode, setMode] = useState<Mode>();
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const channelId = useId();
  const query = useQuery(useCallback(() => ledger(businessId, unitId, day), [businessId, unitId, day]));
  const { error, refresh } = query;
  const data = query.data?.day === day ? query.data : undefined;
  const op = useOperation(refresh);
  const today = localDateKey(new Date());
  const isToday = day === today;

  useEffect(() => { if (revision > 0) void refresh(); }, [revision, refresh]);
  useEffect(() => {
    const channel = supabase.channel('caixa:' + businessId + ':' + channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cash_moves', filter: 'business_id=eq.' + businessId }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: 'business_id=eq.' + businessId }, () => void refresh())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [businessId, channelId, refresh]);

  const snapshot = useMemo(() => {
    const orders = data?.orders ?? [];
    const moves = data?.moves ?? [];
    const byMethod = new Map<string, { amount: number; fees: number }>();
    const items = orders.flatMap(order => order.order_items);
    for (const order of orders) {
      for (const payment of order.order_payments) {
        const method = byMethod.get(payment.method_name) ?? { amount: 0, fees: 0 };
        method.amount = roundMoney(method.amount + Number(payment.amount));
        method.fees = roundMoney(method.fees + roundMoney(Number(payment.amount) * Number(payment.fee_pct) / 100));
        byMethod.set(payment.method_name, method);
      }
    }
    const gross = sum(orders, order => Number(order.total));
    const fees = sum(orders, order => Number(order.fees));
    return {
      gross, fees, net: roundMoney(gross - fees), byMethod,
      discounts: sum(orders, order => Number(order.discount)), tips: sum(orders, order => Number(order.tip)),
      supply: sum(moves.filter(move => move.kind === 'suprimento'), move => Number(move.amount)),
      withdrawal: sum(moves.filter(move => move.kind === 'sangria'), move => Number(move.amount)),
      services: sum(items.filter(item => item.kind === 'servico'), item => Number(item.qty) * Number(item.unit_price)),
      products: sum(items.filter(item => item.kind === 'produto'), item => Number(item.qty) * Number(item.unit_price)),
    };
  }, [data]);

  function operator(id: string | null) {
    if (!id) return 'Operador indisponível';
    if (id === session?.user.id) return profile?.name ?? 'Você';
    return data?.operators.get(id) ?? 'Operador ' + id.slice(0, 8);
  }

  function begin(action: Mode) {
    op.clear();
    setMode(action);
    setValue('');
    setNote('');
    setStatus('');
  }

  function commit() {
    if (!mode || !isToday) return;
    const active = data?.current;
    void op.run(async () => {
      const parsed = amount(value, mode === 'abrir' ? 0 : undefined);
      if (mode === 'abrir') {
        result(await supabase.from('cash_sessions').insert({ business_id: businessId, unit_id: unitId, opening_amount: parsed, note: note.trim() || null }));
      } else if (active) {
        const current = result(await supabase.from('cash_sessions').select('id').eq('id', active.id).is('closed_at', null).maybeSingle());
        if (!current) throw new Error('CASH_CHANGED');
        if (mode === 'fechar') {
          result(await supabase.from('cash_sessions').update({ closed_at: new Date().toISOString(), closed_by: session?.user.id, counted_amount: parsed })
            .eq('business_id', businessId).eq('unit_id', unitId).eq('id', active.id).is('closed_at', null).select('id').single());
          const expected = data?.cashOnHand;
          setStatus(expected == null ? 'Caixa fechado.' : 'Caixa fechado. Diferença: ' + money(roundMoney(parsed - expected)) + '.');
        } else {
          if (parsed <= 0) throw new Error('INVALID_AMOUNT');
          result(await supabase.from('cash_moves').insert({
            business_id: businessId, cash_session_id: active.id, kind: mode, amount: parsed, description: note.trim() || null,
          }));
        }
      }
    }, () => setMode(undefined));
  }

  const entries = [
    ...(data?.orders ?? []).map(order => ({
      id: order.id, at: order.closed_at!, label: 'Comanda #' + order.number,
      client: order.customer_name || 'Venda de balcão', kind: order.appointment_id ? 'Atendimento' : 'Venda avulsa',
      method: [...new Set(order.order_payments.map(payment => payment.method_name))].join(' · '),
      operator: operator(order.created_by), value: Number(order.total), order: true,
    })),
    ...(data?.moves ?? []).map(move => ({
      id: move.id, at: move.created_at, label: move.description || titles[move.kind],
      client: '', kind: titles[move.kind], method: 'Dinheiro', operator: operator(move.created_by),
      value: Number(move.amount) * (move.kind === 'sangria' ? -1 : 1), order: false,
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const matches = entries.filter(entry => (entry.label + ' ' + entry.client).toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')));
  let difference: number | null = null;
  if (mode === 'fechar' && data?.cashOnHand != null) {
    try { difference = roundMoney(amount(value) - data.cashOnHand); } catch {}
  }

  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
      <View>
        <Text accessibilityRole="header" style={[ui.heading, { marginBottom: 0 }]}>Caixa</Text>
        <Text style={ui.detail}>{unitName}{data && isToday ? data.current ? ' · Aberto às ' + timeLabel(data.current.opened_at) : ' · Fechado' : ''}</Text>
      </View>
      <Button label="Vender produto" onPress={onSell} />
    </View>
    <View style={layout.actions}>
      <Option label="Dia anterior" onPress={() => setDay(dayAfter(day, -1))} />
      <Option label="Hoje" selected={isToday} onPress={() => setDay(today)} />
      <Option label="Próximo dia" disabled={day >= today} onPress={() => setDay(dayAfter(day, 1))} />
    </View>
    {!isToday && <Text style={ui.text}>{day.split('-').reverse().join('/')}</Text>}
    <DailyStaff member={member} unitId={unitId} revision={revision} from={dayStart(day)} to={dayStart(dayAfter(day, 1))} onOrder={onOrder} />
    <QueryNotice error={error} refresh={refresh} />
    {!data && !error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando caixa" />}
    {data && <>
      {isToday && data.current && <>
        <View style={{ paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line }}>
          <AmountRow label="Dinheiro esperado na gaveta" value={data.cashOnHand ?? 0} />
          <AmountRow label="Valor de abertura" value={Number(data.current.opening_amount)} />
        </View>
        <View style={layout.actions}>
          <Option label="Suprimento" onPress={() => begin('suprimento')} />
          <Option label="Sangria" onPress={() => begin('sangria')} />
          <Option label="Fechar caixa" onPress={() => begin('fechar')} />
        </View>
      </>}
      {isToday && !data.current && <View style={layout.actions}><Button label="Abrir caixa" onPress={() => begin('abrir')} /></View>}
      {!!status && <Text accessibilityLiveRegion="polite" style={ui.text}>{status}</Text>}
      <ScrollView horizontal contentContainerStyle={layout.nav} keyboardShouldPersistTaps="handled">
        {(['Movimentações', 'Caixas do dia', 'Resumo do dia'] as const).map(item =>
          <Option key={item} role="tab" label={item} selected={tab === item} onPress={() => setTab(item)} />)}
      </ScrollView>
      {tab === 'Movimentações' && <>
        <Field label="Buscar por cliente ou comanda" value={search} onChangeText={setSearch} />
        {!matches.length && <Text style={ui.detail}>{search.trim() ? 'Nenhuma movimentação encontrada.' : 'Nenhuma movimentação neste dia.'}</Text>}
        {matches.map(entry => <View key={entry.id} style={layout.divider}>
          <AmountRow label={timeLabel(entry.at) + ' · ' + entry.label} value={entry.value} />
          <Text style={ui.detail}>{[entry.client, entry.kind, entry.method, entry.operator].filter(Boolean).join(' · ')}</Text>
          {entry.order && <View style={{ alignSelf: 'flex-start' }}>
            <Option label="Ver recibo" accessibilityLabel={'Ver recibo da ' + entry.label.toLowerCase()} onPress={() => onOrder(entry.id)} />
          </View>}
        </View>)}
      </>}
      {tab === 'Caixas do dia' && <>
        {!data.sessions.length && <Text style={ui.detail}>Nenhum caixa neste dia.</Text>}
        {data.sessions.map(row => <View key={row.id} style={layout.divider}>
          <Text style={ui.rowTitle}>{row.closed_at ? 'Fechado às ' + timeLabel(row.closed_at) : 'Aberto'} · {timeLabel(row.opened_at)}</Text>
          <Text style={ui.detail}>Abertura por {operator(row.opened_by)}</Text>
          {!!row.closed_at && <Text style={ui.detail}>Fechamento por {operator(row.closed_by)}</Text>}
          <AmountRow label="Valor de abertura" value={Number(row.opening_amount)} />
          {row.counted_amount != null && <>
            <AmountRow label="Valor contado" value={Number(row.counted_amount)} />
            {data.expected.has(row.id) && <AmountRow label="Diferença conforme movimentações" value={roundMoney(Number(row.counted_amount) - (data.expected.get(row.id) ?? 0))} />}
          </>}
          {!!row.note && <Text style={ui.detail}>{row.note}</Text>}
        </View>)}
      </>}
      {tab === 'Resumo do dia' && <>
        <View style={layout.divider}>
          <Text style={ui.heading}>Vendas do dia</Text>
          <AmountRow label="Receita bruta" value={snapshot.gross} />
          <AmountRow label="Taxas" value={snapshot.fees} />
          <AmountRow label="Receita líquida" value={snapshot.net} />
          <AmountRow label="Descontos" value={snapshot.discounts} />
          <AmountRow label="Gorjetas" value={snapshot.tips} />
          <AmountRow label="Suprimentos" value={snapshot.supply} />
          <AmountRow label="Sangrias" value={snapshot.withdrawal} />
        </View>
        <View style={layout.divider}>
          <Text style={ui.heading}>Itens antes de descontos</Text>
          <AmountRow label="Serviços" value={snapshot.services} />
          <AmountRow label="Produtos" value={snapshot.products} />
        </View>
        <View style={layout.divider}>
          <Text style={ui.heading}>Por método</Text>
          {!snapshot.byMethod.size && <Text style={ui.detail}>Nenhum pagamento neste dia.</Text>}
          {[...snapshot.byMethod].map(([name, totals]) => <View key={name}>
            <AmountRow label={name} value={totals.amount} />
            <Text style={ui.detail}>Líquido {money(roundMoney(totals.amount - totals.fees))} · Taxas {money(totals.fees)}</Text>
          </View>)}
        </View>
      </>}
    </>}
    {mode && <OperationDialog title={titles[mode]} busy={op.busy} onClose={() => setMode(undefined)}>
      {mode === 'fechar' && data?.cashOnHand != null && <AmountRow label="Dinheiro esperado" value={data.cashOnHand} />}
      <Field label={mode === 'fechar' ? 'Valor contado' : mode === 'abrir' ? 'Valor inicial' : 'Valor'} keyboardType="decimal-pad"
        editable={!op.busy} value={value} onChangeText={setValue} placeholder={mode === 'abrir' ? '0,00' : undefined} />
      {mode !== 'fechar' && <Field label="Observação opcional" maxLength={240} value={note} onChangeText={setNote} editable={!op.busy} />}
      {difference !== null && <AmountRow label="Diferença" value={difference} />}
      {!!op.error && <Notice text={op.error} />}
      <Button label={op.busy ? 'Salvando…' : 'Confirmar ' + titles[mode].toLocaleLowerCase('pt-BR')} disabled={op.busy} onPress={commit} />
    </OperationDialog>}
  </View>;
}
