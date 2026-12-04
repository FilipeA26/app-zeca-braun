import { localDateKey } from '@/src/lib/slots';
import { dateShift, normalize, periodBounds, type Period, type Sale, type SaleItem } from './data';

export const cents = (value: number) => Math.round(Number(value) * 100);
export const itemValue = (item: SaleItem) => cents(item.unit_price) * Number(item.qty);
export const earned = (item: SaleItem) => Math.round(itemValue(item) * Number(item.commission_pct) / 100);

function add(map: Map<string, number>, key: string, value: number) {
  map.set(key, (map.get(key) ?? 0) + value);
}

export function salesSummary(sales: Sale[]) {
  const methods = new Map<string, number>();
  const types = new Map<string, number>();
  const staff = new Map<string, number>();
  const services = new Map<string, number>();
  let gross = 0, fees = 0, commission = 0, subtotal = 0, discounts = 0, tips = 0;
  for (const sale of sales) {
    const value = cents(sale.total);
    gross += value;
    fees += cents(sale.fees);
    subtotal += cents(sale.subtotal);
    discounts += Math.min(cents(sale.discount), cents(sale.subtotal));
    tips += cents(sale.tip);
    if (sale.staff_id) commission += cents(sale.tip);

    const paid = sale.order_payments.reduce((sum, item) => sum + cents(item.amount), 0);
    let change = Math.max(0, paid - value);
    const payments = sale.order_payments.slice().sort((a, b) => Number(normalize(b.method_name) === 'dinheiro') - Number(normalize(a.method_name) === 'dinheiro'));
    for (const payment of payments) {
      const amount = cents(payment.amount), deducted = Math.min(change, amount);
      change -= deducted;
      add(methods, payment.method_name, amount - deducted);
    }
    for (const item of sale.order_items) {
      const line = itemValue(item);
      add(types, item.kind === 'servico' ? 'Serviços' : 'Produtos', line);
      add(staff, item.staff_id ?? sale.staff_id ?? '', line);
      if (item.kind === 'servico') add(services, item.name, Number(item.qty));
      commission += earned(item);
    }
  }
  return { gross, fees, net: gross - fees, subtotal, discounts, tips, commission, methods, types, staff, services,
    average: sales.length ? Math.round(gross / sales.length) : 0 };
}

export type SalesLine = { key: string; name: string; kind: SaleItem['kind']; qty: number; total: number };
export function salesLines(sales: Sale[], kind: 'todos' | SaleItem['kind'], person?: string) {
  const items = new Map<string, SalesLine>();
  for (const sale of sales) {
    for (const item of sale.order_items) {
      if ((kind !== 'todos' && item.kind !== kind) || (person && person !== (item.staff_id ?? sale.staff_id))) continue;
      const key = item.kind + ':' + (item.service_id ?? item.product_id ?? item.name);
      const line = items.get(key) ?? { key, name: item.name, kind: item.kind, qty: 0, total: 0 };
      line.qty += Number(item.qty);
      line.total += itemValue(item);
      items.set(key, line);
    }
  }
  return [...items.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export type Accrued = { service: number; product: number; tip: number };
export function commissions(sales: Sale[]) {
  const people = new Map<string, Accrued>();
  function person(id: string) {
    const value = people.get(id) ?? { service: 0, product: 0, tip: 0 };
    people.set(id, value);
    return value;
  }
  for (const sale of sales) {
    if (sale.staff_id) person(sale.staff_id).tip += cents(sale.tip);
    for (const item of sale.order_items) {
      const id = item.staff_id ?? sale.staff_id;
      if (!id) continue;
      person(id)[item.kind === 'servico' ? 'service' : 'product'] += earned(item);
    }
  }
  return people;
}

export function heatmap(visits: { starts_at: string; ends_at: string }[], range: Period) {
  const map = Array.from({ length: 24 }, () => Array<number>(7).fill(0));
  const bounds = periodBounds(range);
  const end = Date.parse(bounds.end);
  const start = Date.parse(bounds.start);
  for (const visit of visits) {
    const from = Math.max(Date.parse(visit.starts_at), start);
    const through = Math.min(Date.parse(visit.ends_at), end);
    const step = 3_600_000;
    for (let hour = Math.floor(from / step) * step; hour < through; hour += step) {
      const date = new Date(hour - 3 * step);
      map[date.getUTCHours()][date.getUTCDay()]++;
    }
  }
  return map;
}

export function periodFor(days: number) {
  const end = localDateKey(new Date());
  const start = days ? dateShift(end, 1 - days) : end.slice(0, 8) + '01';
  return { start, end };
}

