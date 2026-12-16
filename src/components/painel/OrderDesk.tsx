import { ChangeCard, useChanges } from './Changes';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { Button, Notice, appointmentLabel, c, openUrl, ui } from '@/src/components/ui';
import { api } from '@/src/lib/api';
import { telUrl, whatsappUrl } from '@/src/lib/links';
import { amount, finishOrder, getOrder, isCash, money, openCash, orderCatalog, orderTotals, result, roundMoney } from '@/src/lib/operation';
import { supabase } from '@/src/lib/supabase';
import type { Appointment, Membership } from '@/src/lib/types';
import { Field, Option, QueryNotice, layout, useQuery } from './shared';
import { AmountRow, OperationDialog, useOperation } from './operationShared';

type Props = { member: Membership; orderId: string; appointment?: Appointment; onDismiss: () => void; onChanged: () => void; onCash: (unitId: string) => void };

export function OrderDesk(props: Props) {
  const { member, orderId, onDismiss } = props;
  const id = member.businessId;
  const query = useQuery(useCallback(() => getOrder(id, orderId), [id, orderId]));
  const catalog = useQuery(useCallback(() => orderCatalog(id), [id]));
  return query.data && catalog.data ? <OrderEditor {...props} appointment={query.data.appointment ?? props.appointment} bundle={query.data} catalog={catalog.data}
    refresh={query.refresh} catalogRefresh={catalog.refresh} error={query.error || catalog.error} /> :
    <OperationDialog title="Comanda" onClose={onDismiss}>
      <QueryNotice error={query.error || catalog.error} refresh={() => { void query.refresh(); void catalog.refresh(); }} />
      {!query.error && !catalog.error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando comanda" />}
    </OperationDialog>;
}

function OrderEditor({ member, appointment, onDismiss, onChanged, onCash, bundle, catalog, refresh, catalogRefresh, error }: Props & {
  bundle: Awaited<ReturnType<typeof getOrder>>;
  catalog: Awaited<ReturnType<typeof orderCatalog>>;
  refresh: () => Promise<void>;
  catalogRefresh: () => Promise<void>;
  error: string;
}) {
  const { order, items, payments } = bundle;
  const id = order.business_id;
  const staff = catalog.staff.filter(person => person.unitId === order.unit_id && (person.active || person.id === order.staff_id));
  const [presence, setPresence] = useState(appointment?.status === 'no_show' ? 'absent' : appointment?.arrivedAt ? 'arrived' : '');
  const [add, setAdd] = useState<'servico' | 'produto'>();
  const [itemId, setItemId] = useState('');
  const [lineStaff, setLineStaff] = useState<string | null>(null);
  const [editingStaff, setEditingStaff] = useState<string>();
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [discount, setDiscount] = useState(String(order.discount).replace('.', ','));
  const [tip, setTip] = useState(String(order.tip).replace('.', ','));
  const [methodId, setMethodId] = useState('');
  const [payment, setPayment] = useState('');
  const [tendered, setTendered] = useState('');
  const [cashNeeded, setCashNeeded] = useState(false);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [legacyAction, setLegacyAction] = useState<'cancelled' | 'done'>();
  const op = useOperation(refresh);
  const open = order.status === 'open';
  const changes = useChanges(id, order.appointment_id, refresh);
  const pending = appointment && changes.data?.get(appointment.id);
  const [needsPrice, setNeedsPrice] = useState<{ serviceId: string; name: string }[]>([]);

  function decide(approve: boolean) {
    if (!pending) return;
    void op.run(async () => {
      const response = await supabase.rpc('decide_change', { p_id: pending.id, p_approve: approve });
      if (response.error) {
        await Promise.all([changes.refresh(), refresh()]);
        throw new Error(response.error.message);
      }
      if (approve) {
        const missing = response.data?.needsPrice ?? [];
        setNeedsPrice(missing);
        setAdd(missing.length ? 'servico' : undefined);
        setItemId(missing[0]?.serviceId ?? '');
        setLineStaff(null);
        setPrice('');
        setQuantity('1');
        setEditingStaff(undefined);
        await catalogRefresh();
      }
      await changes.refresh();
      onChanged();
    });
  }

  const missingServices = (appointment?.serviceIds ?? []).filter(serviceId => {
    const service = catalog.services.find(row => row.id === serviceId);
    return service?.price === null && !items.some(item => item.service_id === serviceId);
  });
  for (const { serviceId } of needsPrice) {
    if (!items.some(item => item.service_id === serviceId) && !missingServices.includes(serviceId)) missingServices.push(serviceId);
  }
  const requested = needsPrice.find(item => item.serviceId === itemId);
  const selectedService = requested
    ? { id: itemId, name: requested.name, price: null }
    : catalog.services.find(item => item.id === itemId);
  const selectedProduct = catalog.products.find(item => item.id === itemId);
  const method = catalog.methods.find(item => item.id === methodId);
  const chosenCash = !!method && isCash(method.name);
  const parsePreview = (value: string, fallback = 0) => {
    try { return amount(value, fallback); } catch { return fallback; }
  };
  const totals = orderTotals(items, payments, open ? parsePreview(discount) : Number(order.discount), open ? parsePreview(tip) : Number(order.tip));
  const applied = parsePreview(payment, Math.max(0, totals.balance));
  const change = chosenCash && tendered.trim() ? roundMoney(Math.max(0, parsePreview(tendered) - applied)) : 0;
  const feeEstimate = roundMoney(payments.reduce((sum, item) => sum + roundMoney(Number(item.amount) * Number(item.fee_pct) / 100), 0));

  function changePresence(next: 'arrived' | 'absent' | 'confirmed') {
    if (!appointment) return;
    void op.run(async () => {
      if (next === 'absent') {
        result(await supabase.rpc('mark_arrived', { p_id: appointment.id, p_arrived: false }));
        await api.setStatus(appointment.id, 'no_show');
      } else {
        if (presence === 'absent') await api.setStatus(appointment.id, 'confirmed');
        result(await supabase.rpc('mark_arrived', { p_id: appointment.id, p_arrived: next === 'arrived' }));
      }
      setPresence(next);
      onChanged();
    });
  }

  function discountAndTip() {
    const nextDiscount = amount(discount, 0);
    const nextTip = amount(tip, 0);
    if (nextDiscount > totals.subtotal) throw new Error('DISCOUNT_TOO_HIGH');
    if (nextTip > 0 && !order.staff_id) throw new Error('TIP_STAFF_REQUIRED');
    return { discount: nextDiscount, tip: nextTip };
  }

  async function updateOrder(fields: { discount?: number; tip?: number; status?: 'cancelled'; staff_id?: string | null }) {
    result(await supabase.from('orders').update(fields).eq('business_id', id).eq('id', order.id)
      .eq('status', 'open').select('id').single());
  }

  function addItem() {
    void op.run(async () => {
      const qty = Number(quantity);
      if (!Number.isInteger(qty) || qty < 1 || qty > 9999) throw new Error('INVALID_QUANTITY');
      const item = add === 'servico' ? selectedService : selectedProduct;
      if (!item) return;
      const addedStock = items.filter(row => row.product_id === itemId).reduce((sum, row) => sum + Number(row.qty), 0);
      if (add === 'produto' && selectedProduct && addedStock + qty > Number(selectedProduct.stock)) throw new Error('INSUFFICIENT_STOCK');
      const unitPrice = item.price ?? (price.trim() ? amount(price) : undefined);
      if (unitPrice === undefined) throw new Error('PRICE_REQUIRED');
      result(await supabase.from('order_items').insert({
        order_id: order.id, business_id: id, kind: add, name: item.name, qty, unit_price: unitPrice, staff_id: lineStaff,
        service_id: add === 'servico' ? item.id : null, product_id: add === 'produto' ? item.id : null,
      }));
    }, () => { setAdd(undefined); setItemId(''); setPrice(''); setQuantity('1'); setLineStaff(null); });
  }
  function addPayment() {
    if (!method) return;
    void op.run(async () => {
      const fields = discountAndTip();
      const due = orderTotals(items, payments, fields.discount, fields.tip).balance;
      const value = amount(payment, Math.max(0, due));
      if (value <= 0 || value > due) throw new Error('INVALID_PAYMENT');
      if (chosenCash && tendered.trim() && amount(tendered) < value) throw new Error('CASH_TENDERED_LOW');
      if (fields.discount !== Number(order.discount) || fields.tip !== Number(order.tip)) await updateOrder(fields);
      result(await supabase.from('order_payments').insert({
        business_id: id, order_id: order.id, method_id: method.id, method_name: method.name, fee_pct: method.fee_pct, amount: value,
      }));
    }, () => { setPayment(''); setTendered(''); setMethodId(''); });
  }
  function finalize() {
    void op.run(async () => {
      const fields = discountAndTip();
      if (!await openCash(id, order.unit_id)) { setCashNeeded(true); throw new Error('CASH_REQUIRED'); }
      const checked = orderTotals(items, payments, fields.discount, fields.tip);
      if (checked.balance < 0) throw new Error('OVERPAID');
      if (presence === 'absent') throw new Error('ABSENT_ORDER');
      const productsInOrder = items.filter(item => item.product_id);
      if (productsInOrder.length) {
        const latest = result(await supabase.from('products').select('id,stock').eq('business_id', id)
          .in('id', [...new Set(productsInOrder.map(item => item.product_id))])) ?? [];
        if (latest.some(product => Number(product.stock) < productsInOrder.filter(item => item.product_id === product.id)
          .reduce((sum, item) => sum + Number(item.qty), 0))) throw new Error('INSUFFICIENT_STOCK');
      }
      if (fields.discount !== Number(order.discount) || fields.tip !== Number(order.tip)) await updateOrder(fields);
      await finishOrder(order);
      setCashNeeded(false);
      onChanged();
      await catalogRefresh();
    });
  }

  return <OperationDialog title={'Comanda #' + order.number} onClose={onDismiss} busy={op.busy}>
    <View>
      <Text style={[ui.heading, { marginBottom: 4 }]}>{order.customer_name || 'Venda de balcão'}</Text>
      <Text style={ui.detail}>{appointment ? appointmentLabel(appointment.startsAt) + ' · ' + (appointment.barberName || 'Sem profissional') : 'Venda avulsa'}</Text>
      {order.closed_at && <Text style={ui.detail}>Recebido em {appointmentLabel(order.closed_at)}</Text>}
      {!!order.customer_phone && <View style={layout.actions}>
        <Option label="WhatsApp" onPress={() => openUrl(whatsappUrl(order.customer_phone!, ''))} />
        <Option label="Ligar" onPress={() => openUrl(telUrl(order.customer_phone!))} />
      </View>}
      {appointment && open && appointment.status !== 'cancelled' && <View style={layout.actions}>
        <Option label="Cliente chegou" selected={presence === 'arrived'} disabled={op.busy} onPress={() => changePresence('arrived')} />
        <Option label="Ausente" selected={presence === 'absent'} disabled={op.busy} onPress={() => changePresence('absent')} />
        {!!presence && <Option label="Confirmado" disabled={op.busy} onPress={() => changePresence('confirmed')} />}
      </View>}
      {!appointment && open && <View>
        <Text style={ui.detail}>Colaborador da venda</Text>
        <ScrollView horizontal contentContainerStyle={layout.nav}>
          {staff.map(person => <Option key={person.id} label={person.name} selected={person.id === order.staff_id} disabled={op.busy}
            onPress={() => void op.run(() => updateOrder({ staff_id: person.id }))} />)}
        </ScrollView>
      </View>}
    </View>

    <QueryNotice error={changes.error} refresh={changes.refresh} />
    {appointment && pending && <ChangeCard appointment={appointment} request={pending} busy={op.busy} decide={decide} />}
    <QueryNotice error={error} refresh={() => { void refresh(); void catalogRefresh(); }} />
    <View>
      <Text accessibilityRole="header" style={ui.heading}>Serviços e produtos</Text>
      {!items.length && <Text style={ui.detail}>Nenhum item na comanda.</Text>}
      {items.map(item => <View key={item.id} style={layout.divider}>
        <AmountRow label={item.qty + ' × ' + item.name} value={roundMoney(Number(item.qty) * Number(item.unit_price))} />
        <Text style={ui.detail}>{staff.find(person => person.id === (item.staff_id ?? order.staff_id))?.name ?? 'Sem colaborador'}</Text>
        {open && <View style={layout.actions}>
          {!!staff.length && <Option label="Colaborador do item" disabled={op.busy} onPress={() => setEditingStaff(editingStaff === item.id ? undefined : item.id)} />}
          <Option label="Remover item" accessibilityLabel={'Remover item ' + item.name} danger disabled={op.busy}
            onPress={() => void op.run(async () => { result(await supabase.from('order_items').delete().eq('id', item.id).eq('order_id', order.id).select('id').single()); })} />
        </View>}
        {editingStaff === item.id && open && <View style={layout.actions}>
          {staff.map(person => <Option key={person.id} label={person.name} selected={person.id === (item.staff_id ?? order.staff_id)} disabled={op.busy}
            onPress={() => void op.run(async () => {
              result(await supabase.from('order_items').update({ staff_id: person.id }).eq('id', item.id).eq('order_id', order.id).select('id').single());
            }, () => setEditingStaff(undefined))} />)}
        </View>}
      </View>)}
      {open && <>
        {!!missingServices.length && <Notice text={'Informe o valor de: ' + missingServices.map(serviceId => needsPrice.find(item => item.serviceId === serviceId)?.name ?? catalog.services.find(service => service.id === serviceId)?.name).join(', ') + '.'} />}
        <View style={layout.actions}>
          {missingServices.map(serviceId => <Option key={serviceId} disabled={op.busy}
            label={'Informar preço · ' + (needsPrice.find(item => item.serviceId === serviceId)?.name ?? catalog.services.find(item => item.id === serviceId)?.name)}
            onPress={() => { setItemId(serviceId); setAdd('servico'); setPrice(''); setQuantity('1'); setLineStaff(null); }} />)}
          <Option label="Adicionar serviço" selected={add === 'servico'} disabled={op.busy} onPress={() => { setAdd('servico'); setItemId(''); }} />
          <Option label="Adicionar produto" selected={add === 'produto'} disabled={op.busy} onPress={() => { setAdd('produto'); setItemId(''); }} />
        </View>
        {!!add && <View style={layout.group}>
          <ScrollView horizontal contentContainerStyle={layout.nav} keyboardShouldPersistTaps="handled">
            {add === 'servico'
              ? catalog.services.filter(item => item.active || missingServices.includes(item.id)).map(item => <Option key={item.id}
                label={item.name + ' · ' + (item.price === null ? 'Consultar' : money(item.price))} selected={itemId === item.id} disabled={op.busy}
                onPress={() => { setItemId(item.id); setPrice(''); }} />)
              : catalog.products.map(item => <Option key={item.id} label={item.name + ' · ' + money(item.price) + ' · ' + item.stock + ' em estoque'}
                selected={itemId === item.id} disabled={op.busy || item.stock <= 0} onPress={() => setItemId(item.id)} />)}
          </ScrollView>
          {add === 'produto' && !catalog.products.length && <Text style={ui.detail}>Cadastre produtos em Gestão para vender.</Text>}
          {!!itemId && <>
            <Field label="Quantidade" keyboardType="number-pad" maxLength={4} value={quantity} onChangeText={setQuantity} editable={!op.busy} />
            {add === 'servico' && selectedService?.price === null && <Field label="Preço do serviço" keyboardType="decimal-pad" value={price} onChangeText={setPrice} editable={!op.busy} />}
            {!!staff.length && <View style={layout.actions}>
              {staff.map(person => <Option key={person.id} label={person.name} selected={person.id === (lineStaff ?? order.staff_id)}
                disabled={op.busy} onPress={() => setLineStaff(person.id)} />)}
            </View>}
            <Button label="Incluir item" secondary disabled={op.busy} onPress={addItem} />
          </>}
        </View>}
      </>}
    </View>

    {open && <View>
      <Field label="Desconto" keyboardType="decimal-pad" value={discount} onChangeText={setDiscount} editable={!op.busy} />
      <Field label="Gorjeta" keyboardType="decimal-pad" value={tip} onChangeText={setTip} editable={!op.busy} />
      <View style={{ marginTop: 12 }}><Button label="Salvar desconto e gorjeta" secondary disabled={op.busy} onPress={() => void op.run(() => updateOrder(discountAndTip()))} /></View>
    </View>}

    <View>
      <Text accessibilityRole="header" style={ui.heading}>Pagamentos</Text>
      {payments.map(item => <View key={item.id} style={layout.divider}>
        <AmountRow label={item.method_name} value={Number(item.amount)} />
        <Text style={ui.detail}>Taxa {Number(item.fee_pct).toLocaleString('pt-BR')}%</Text>
        {open && <Option label="Remover pagamento" accessibilityLabel={'Remover pagamento ' + item.method_name} danger disabled={op.busy}
          onPress={() => void op.run(async () => { result(await supabase.from('order_payments').delete().eq('id', item.id).eq('order_id', order.id).select('id').single()); })} />}
      </View>)}
      {open && totals.balance > 0 && <>
        {!catalog.methods.length && <Text style={ui.detail}>Cadastre métodos de pagamento em Gestão.</Text>}
        <View style={layout.actions}>
          {catalog.methods.map(item => <Option key={item.id} label={item.name + ' · ' + Number(item.fee_pct).toLocaleString('pt-BR') + '%'}
            selected={item.id === methodId} disabled={op.busy} onPress={() => { setMethodId(item.id); setTendered(''); }} />)}
        </View>
        {!!method && <View style={layout.group}>
          <Field label="Valor do pagamento" keyboardType="decimal-pad" placeholder={totals.balance.toFixed(2).replace('.', ',')} value={payment} onChangeText={setPayment} editable={!op.busy} />
          {chosenCash && <>
            <Field label="Dinheiro entregue" keyboardType="decimal-pad" value={tendered} onChangeText={setTendered} editable={!op.busy} />
            <AmountRow label="Troco" value={change} />
          </>}
          <Button label="Adicionar pagamento" secondary disabled={op.busy || !!missingServices.length} onPress={addPayment} />
        </View>}
      </>}
    </View>

    <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12 }}>
      <Text accessibilityRole="header" style={ui.heading}>{order.status === 'paid' ? 'Recibo' : 'Total da comanda'}</Text>
      <AmountRow label="Subtotal" value={open ? totals.subtotal : Number(order.subtotal)} />
      <AmountRow label="Desconto" value={open ? parsePreview(discount) : Number(order.discount)} />
      <AmountRow label="Gorjeta" value={open ? parsePreview(tip) : Number(order.tip)} />
      <AmountRow label="Total" value={open ? totals.total : Number(order.total)} />
      <AmountRow label="Recebido" value={totals.paid} />
      <AmountRow label="Taxas" value={open ? feeEstimate : Number(order.fees)} />
      {open && <AmountRow label={totals.balance < 0 ? 'Recebido a mais' : 'Falta receber'} value={Math.abs(totals.balance)} />}
    </View>
    {!!op.error && <Notice text={op.error} />}
    {cashNeeded && open && <Button label="Ir para o caixa da unidade" secondary disabled={op.busy} onPress={() => onCash(order.unit_id)} />}
    {open && <Button label={op.busy ? 'Salvando…' : 'Finalizar comanda'} disabled={op.busy || !!missingServices.length} onPress={finalize} />}
    {open && appointment?.status === 'confirmed' && <>
      {legacyAction ? <View style={layout.group}>
        <Text style={ui.text}>{legacyAction === 'cancelled' ? 'Cancelar este horário e a comanda aberta?' : 'Marcar este atendimento como concluído sem registrar uma venda?'}</Text>
        <View style={layout.actions}>
          <Option label="Confirmar alteração" danger={legacyAction === 'cancelled'} disabled={op.busy} onPress={() => void op.run(async () => {
            if (legacyAction === 'cancelled') {
              await api.cancel(appointment.id);
              await updateOrder({ status: 'cancelled' });
            } else {
              await api.setStatus(appointment.id, 'done');
              await updateOrder({ status: 'cancelled' });
            }
            onChanged();
          }, onDismiss)} />
          <Option label="Manter atendimento" disabled={op.busy} onPress={() => setLegacyAction(undefined)} />
        </View>
      </View> : <View style={layout.actions}>
        <Option label="Concluir sem venda" disabled={op.busy || !!payments.length} onPress={() => setLegacyAction('done')} />
        <Option label="Cancelar horário" danger disabled={op.busy || !!payments.length} onPress={() => setLegacyAction('cancelled')} />
      </View>}
    </>}
    {open && !appointment && <>
      {confirmCancel && <Text style={ui.text}>Cancelar esta venda avulsa?</Text>}
      <Option label={confirmCancel ? 'Confirmar cancelamento da venda' : 'Cancelar venda'} danger disabled={op.busy} onPress={() => {
        if (!confirmCancel) { setConfirmCancel(true); return; }
        void op.run(() => updateOrder({ status: 'cancelled' }), onChanged);
      }} />
    </>}
    {order.status === 'cancelled' && <Text style={ui.detail}>Venda cancelada.</Text>}
    {order.status === 'paid' && member.role === 'dono' && <>
      {confirmReopen && <Text style={ui.text}>Reabrir devolve os produtos ao estoque e retira a venda dos totais do caixa até uma nova finalização.</Text>}
      <Option label={confirmReopen ? 'Confirmar reabertura' : 'Reabrir comanda'} disabled={op.busy} onPress={() => {
        if (!confirmReopen) { setConfirmReopen(true); return; }
        void op.run(async () => {
          result(await supabase.rpc('reopen_order', { p_order: order.id }));
          onChanged();
          await catalogRefresh();
        }, () => setConfirmReopen(false));
      }} />
    </>}
  </OperationDialog>;
}
