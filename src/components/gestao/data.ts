import { supabase } from '@/src/lib/supabase';
import { atLocalTime, localDateKey } from '@/src/lib/slots';

export type Method = { id: string; name: string; fee_pct: number; active: boolean; position: number };
export type Product = { id: string; name: string; category: string | null; price: number; cost: number | null; stock: number; min_stock: number; active: boolean };
export type Move = { id: string; kind: 'entrada' | 'saida' | 'venda' | 'ajuste'; qty: number; unit_cost: number | null; note: string | null; created_at: string };
export type Customer = { customer_id: string; name: string; phone: string | null; visits: number; no_shows: number; last_visit: string | null; next_visit: string | null; spent: number; birthdate: string | null };
export type Visit = { id: string; starts_at: string; ends_at: string; status: string; service_names: string | null; price: number | null; orders: { total: number; status: string } | null };
export type Expense = { id: string; description: string; category: string | null; supplier: string | null; amount: number; due_date: string; paid_at: string | null; method_name: string | null };
export type Payout = { id: string; staff_id: string; kind: 'vale' | 'pagamento'; amount: number; note: string | null; created_at: string };
export type Person = { id: string; name: string };
export type SaleItem = { kind: 'servico' | 'produto'; service_id: string | null; product_id: string | null; name: string; qty: number; unit_price: number; staff_id: string | null; commission_pct: number };
export type Sale = { id: string; staff_id: string | null; subtotal: number; total: number; fees: number; discount: number; tip: number; closed_at: string; order_items: SaleItem[]; order_payments: { method_name: string; amount: number }[] };
export type Period = { start: string; end: string };

const DAY = 86_400_000;
export const todayKey = () => localDateKey(new Date());
export const dateShift = (key: string, days: number) => localDateKey(new Date(atLocalTime(key, '00:00').getTime() + days * DAY));
export const periodBounds = (period: Period) => ({
  start: atLocalTime(period.start, '00:00').toISOString(),
  end: atLocalTime(dateShift(period.end, 1), '00:00').toISOString(),
});
export const displayDate = (key: string) => key.slice(0, 10).split('-').reverse().join('/');
export const dateInput = (input: string) => input.replace(/\D/g, '').slice(0, 8).replace(/^(\d{2})(\d)/, '$1/$2').replace(/^(\d{2}\/\d{2})(\d)/, '$1/$2');
export function parseDate(value: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return null;
  const key = value.split('/').reverse().join('-');
  const date = new Date(key + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === key ? key : null;
}
export const decimal = (value: string) => /^\d{1,8}([,.]\d{1,2})?$/.test(value.trim()) ? Number(value.trim().replace(',', '.')) : NaN;
export const integer = (value: string) => /^\d{1,9}$/.test(value.trim()) ? Number(value.trim()) : NaN;
export const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const percent = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
export const normalize = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

async function checked<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

async function pages<T>(query: { range: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }> }) {
  const result: T[] = [];
  const size = 500;
  for (let offset = 0; ; offset += size) {
    const page = await checked(query.range(offset, offset + size - 1)) ?? [];
    result.push(...page);
    if (page.length < size) return result;
  }
}

const saleFields = 'id,staff_id,subtotal,total,fees,discount,tip,closed_at,order_items(kind,service_id,product_id,name,qty,unit_price,staff_id,commission_pct),order_payments(method_name,amount)';

export const management = {
  methods: (id: string) => pages<Method>(supabase.from('payment_methods').select('id,name,fee_pct,active,position').eq('business_id', id).order('position').order('id')),
  async saveMethod(id: string, draft: Pick<Method, 'name' | 'fee_pct' | 'active'>, methodId?: string) {
    const query = supabase.from('payment_methods');
    await checked((methodId ? query.update(draft).eq('business_id', id).eq('id', methodId)
      : query.insert({ ...draft, business_id: id })).select('id').single());
  },
  async defaultMethods(id: string) {
    const current = await management.methods(id);
    if (current.length) return;
    await checked(supabase.from('payment_methods').insert(['Pix', 'Dinheiro', 'Débito', 'Crédito']
      .map((name, position) => ({ name, position, fee_pct: 0, business_id: id }))));
  },
  products: (id: string) => pages<Product>(supabase.from('products').select('id,name,category,price,cost,stock,min_stock,active').eq('business_id', id).order('name').order('id')),
  async saveProduct(id: string, draft: Pick<Product, 'name' | 'category' | 'price' | 'cost' | 'min_stock' | 'active'>, productId?: string) {
    const query = supabase.from('products');
    await checked((productId ? query.update(draft).eq('id', productId).eq('business_id', id)
      : query.insert({ ...draft, business_id: id })).select('id').single());
  },
  moves: (id: string, product: string) => pages<Move>(supabase.from('stock_moves').select('id,kind,qty,unit_cost,note,created_at').eq('business_id', id).eq('product_id', product).order('created_at', { ascending: false }).order('id')),
  async move(id: string, product: string, kind: 'entrada' | 'saida', qty: number, note: string, cost: number | null) {
    if (kind === 'saida') {
      const current = await checked(supabase.from('products').select('stock').eq('id', product).eq('business_id', id).single());
      if (qty > Number(current?.stock)) throw new Error('STOCK_INSUFFICIENT');
    }
    await checked(supabase.from('stock_moves').insert({
      business_id: id, product_id: product, kind, qty: kind === 'saida' ? -qty : qty, note, unit_cost: cost,
    }).select('id').single());
  },
  customers: (id: string) => pages<Customer>(supabase.rpc('business_customers', { p_business: id }).order('name').order('customer_id')),
  visits(id: string, customer: string) {
    const query = supabase.from('appointments').select('id,starts_at,ends_at,status,service_names,price,orders(total,status)')
      .eq('business_id', id).eq('customer_id', customer).order('starts_at', { ascending: false }).order('id');
    return pages<Visit>({ range: (start, end) => query.range(start, end).overrideTypes<Visit[], { merge: false }>() });
  },
  sales(id: string, range: Period, cumulative = false) {
    const bounds = periodBounds(range);
    const query = supabase.from('orders').select(saleFields).eq('business_id', id).eq('status', 'paid').lt('closed_at', bounds.end);
    if (!cumulative) query.gte('closed_at', bounds.start);
    return pages<Sale>(query.order('closed_at').order('id'));
  },
  occupancy(id: string, range: Period) {
    const bounds = periodBounds(range);
    return pages<Pick<Visit, 'starts_at' | 'ends_at'>>(supabase.from('appointments').select('starts_at,ends_at')
      .eq('business_id', id).in('status', ['confirmed', 'done']).lt('starts_at', bounds.end).gt('ends_at', bounds.start).order('starts_at').order('id'));
  },
  staff: (id: string) => pages<Person>(supabase.from('staff').select('id,name').eq('business_id', id).order('name').order('id')),
  payouts: (id: string, range: Period) => pages<Payout>(supabase.from('commission_payouts').select('id,staff_id,kind,amount,note,created_at')
    .eq('business_id', id).lt('created_at', periodBounds(range).end).order('created_at', { ascending: false }).order('id')),
  async payout(id: string, person: string, kind: Payout['kind'], amount: number, note: string | null) {
    await checked(supabase.from('commission_payouts').insert({ business_id: id, staff_id: person, kind, amount, note }).select('id').single());
  },
  expenses(id: string, range: Period) {
    const { start, end } = periodBounds(range);
    return pages<Expense>(supabase.from('expenses').select('id,description,category,supplier,amount,due_date,paid_at,method_name')
      .eq('business_id', id)
      .or(`and(due_date.gte.${range.start},due_date.lte.${range.end}),and(paid_at.gte.${start},paid_at.lt.${end}),and(paid_at.is.null,due_date.lt.${range.start})`)
      .order('due_date').order('id'));
  },
  async expense(id: string, draft: Pick<Expense, 'description' | 'category' | 'supplier' | 'amount' | 'due_date'>) {
    await checked(supabase.from('expenses').insert({ ...draft, business_id: id }).select('id').single());
  },
  async pay(id: string, expense: string, method: string | null) {
    await checked(supabase.from('expenses').update({ paid_at: new Date().toISOString(), method_name: method })
      .eq('business_id', id).eq('id', expense).is('paid_at', null).select('id').single());
  },
};
