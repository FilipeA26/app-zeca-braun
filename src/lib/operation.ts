import { supabase } from './supabase';
import { api } from './api';
import type { Appointment } from './types';

export type Method = { id: string; name: string; fee_pct: number; active: boolean };
export type Product = { id: string; name: string; price: number; stock: number };
export type Order = {
  id: string; number: number; business_id: string; unit_id: string; appointment_id: string | null;
  staff_id: string | null; customer_name: string | null; customer_phone: string | null;
  created_at: string; created_by: string | null; status: 'open' | 'paid' | 'cancelled'; discount: number; tip: number;
  subtotal: number; total: number; fees: number; closed_at: string | null; cash_session_id: string | null;
};
export type OrderItem = {
  id: string; order_id: string; kind: 'servico' | 'produto'; name: string;
  service_id: string | null; product_id: string | null; qty: number; unit_price: number;
  staff_id: string | null; commission_pct: number;
};
export type Payment = { id: string; method_id: string; method_name: string; amount: number; fee_pct: number };
export type CashSession = {
  id: string; unit_id: string; opened_by: string | null; closed_by: string | null; opened_at: string; opening_amount: number; closed_at: string | null;
  counted_amount: number | null; note: string | null;
};
export type CashMove = {
  id: string; cash_session_id: string; kind: 'suprimento' | 'sangria'; amount: number;
  description: string | null; created_at: string; created_by: string | null;
};

export function result<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}
export const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const isCash = (name: string) => name.trim().toLocaleLowerCase('pt-BR') === 'dinheiro';

export function amount(value: string, fallback?: number) {
  const trimmed = value.trim();
  if (!trimmed && fallback !== undefined) return fallback;
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(trimmed)) throw new Error('INVALID_AMOUNT');
  const parsed = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed > 99999999) throw new Error('INVALID_AMOUNT');
  return parsed;
}
export function operationError(cause: unknown) {
  const error = cause instanceof Error ? cause.message : '';
  const messages: Record<string, string> = {
    FORBIDDEN: 'Sua conta não tem permissão para decidir este pedido.',
    NOT_CHANGEABLE: 'O atendimento já terminou ou não está mais confirmado.',
    NOT_PENDING: 'Este pedido já foi respondido ou cancelado.',
    SLOT_TAKEN: 'A troca ocuparia o próximo horário do profissional, que já está reservado.',
    STAFF_CANNOT_SERVICE: 'O profissional não realiza todos os serviços solicitados.',
    ORDER_CLOSED: 'Esta comanda já foi fechada.',
    INVALID_AMOUNT: 'Informe um valor válido com até duas casas decimais.',
    INVALID_QUANTITY: 'Informe uma quantidade inteira maior que zero.',
    TIP_STAFF_REQUIRED: 'Escolha o colaborador da comanda antes de lançar uma gorjeta.',
    CASH_TENDERED_LOW: 'O dinheiro entregue é menor que o pagamento em dinheiro.',
    OVERPAID: 'Ajuste os pagamentos para que o recebido corresponda ao total.',
    ABSENT_ORDER: 'Confirme a presença do cliente antes de finalizar.',
    INVALID_PAYMENT: 'Informe um pagamento positivo que caiba no saldo da comanda.',
    PRICE_REQUIRED: 'Informe o preço do item antes de adicioná-lo.',
    ORDER_EMPTY: 'Adicione pelo menos um item à comanda.',
    PAYMENT_MISSING: 'O total dos pagamentos ainda não cobre a comanda.',
    ORDER_NOT_OPEN: 'A comanda já foi alterada. Atualize os dados antes de tentar novamente.',
    CASH_REQUIRED: 'Abra o caixa desta unidade antes de finalizar a comanda.',
    INSUFFICIENT_STOCK: 'Saldo de estoque insuficiente para esta venda.',
    DISCOUNT_TOO_HIGH: 'O desconto deve ser menor ou igual ao subtotal.',
    CASH_OPEN: 'Já existe um caixa aberto nesta unidade.',
    CASH_CHANGED: 'Este caixa já foi fechado em outra sessão. Atualize os dados.',
  };
  if (error.includes('duplicate key') && error.includes('cash')) return messages.CASH_OPEN;
  return Object.entries(messages).find(([code]) => error.includes(code))?.[1] ?? apiError(error);
}
function apiError(message: string) {
  if (/stock|estoque/i.test(message)) return 'Confira o estoque disponível para esta venda.';
  if (/network|fetch/i.test(message)) return 'Verifique sua conexão e tente novamente.';
  return 'Não foi possível concluir a operação. Atualize os dados e tente novamente.';
}

export async function orderCatalog(id: string) {
  const [methods, products, services, staff] = await Promise.all([
    supabase.from('payment_methods').select('id,name,fee_pct,active').eq('business_id', id).eq('active', true).order('position'),
    supabase.from('products').select('id,name,price,stock').eq('business_id', id).eq('active', true).order('name'),
    api.allServices(id),
    api.allStaff(id),
  ]);
  return {
    methods: (result(methods) ?? []) as Method[], products: (result(products) ?? []) as Product[],
    services, staff,
  };
}
export async function unitOptions(id: string) {
  return (result(await supabase.from('units').select('id,name,hours,active').eq('business_id', id).order('position')) ?? []) as { id: string; name: string; hours: import('./types').WeekHours; active: boolean }[];
}
export async function openCash(businessId: string, unitId: string) {
  return result(await supabase.from('cash_sessions').select('*').eq('business_id', businessId)
    .eq('unit_id', unitId).is('closed_at', null).maybeSingle()) as CashSession | null;
}
export async function getOrder(businessId: string, id: string) {
  const [order, items, payments] = await Promise.all([
    supabase.from('orders').select('*').eq('business_id', businessId).eq('id', id).single(),
    supabase.from('order_items').select('*').eq('order_id', id).order('created_at'),
    supabase.from('order_payments').select('*').eq('order_id', id).order('created_at'),
  ]);
  const row = result(order) as Order;
  const appointment = row.appointment_id ? await api.managedAppointment(businessId, row.appointment_id) : undefined;
  return { order: row, appointment, items: (result(items) ?? []) as OrderItem[], payments: (result(payments) ?? []) as Payment[] };
}

export async function createWalkIn(businessId: string, unitId: string, staffId: string | null, name: string) {
  return result(await supabase.from('orders').insert({
    business_id: businessId, unit_id: unitId, staff_id: staffId, customer_name: name.trim() || null,
  }).select('*').single()) as Order;
}

export async function appointmentOrder(businessId: string, appointment: Appointment) {
  const query = () => supabase.from('orders').select('*').eq('business_id', businessId).eq('appointment_id', appointment.id).maybeSingle();
  const current = result(await query()) as Order | null;
  if (current) return current;

  const services = await api.allServices(businessId);
  const serviceIds = appointment.serviceIds ?? (appointment.serviceId ? [appointment.serviceId] : []);
  const draft = await supabase.from('orders').insert({
    business_id: businessId, unit_id: appointment.unitId, appointment_id: appointment.id,
    customer_id: appointment.customerId, customer_name: appointment.customerName, customer_phone: appointment.customerPhone, staff_id: appointment.barberId,
  }).select('*').single();
  if (draft.error?.code === '23505') {
    const existing = result(await query()) as Order | null;
    if (existing) return existing;
  }
  const order = result(draft) as Order;
  const names = appointment.serviceNames?.split(' + ') ?? [];
  const items = serviceIds.flatMap((id, index) => {
    const service = services.find(item => item.id === id);
    if (!service || service.price === null) return [];
    return [{
      order_id: order.id, business_id: businessId, kind: 'servico', service_id: service.id,
      name: names[index] || service.name, qty: 1, unit_price: service.price, staff_id: appointment.barberId,
    }];
  });
  if (items.length) {
    result(await supabase.from('order_items').insert(items));
  }
  return order;
}

export async function finishOrder(order: Order) {
  if (!await openCash(order.business_id, order.unit_id)) throw new Error('CASH_REQUIRED');
  const closed = result(await supabase.rpc('close_order', { p_order: order.id })) as Order;
  return closed;
}

export function orderTotals(items: OrderItem[], payments: Payment[], discount: number, tip: number) {
  const subtotal = roundMoney(items.reduce((sum, item) => sum + Number(item.unit_price) * Number(item.qty), 0));
  const total = roundMoney(subtotal - discount + tip);
  const paid = roundMoney(payments.reduce((sum, item) => sum + Number(item.amount), 0));
  return { subtotal, total, paid, balance: roundMoney(total - paid) };
}
