import { supabase } from './supabase';

export type Plan = {
  id: string; business_id: string; name: string; description: string | null;
  cuts_per_month: number; price: number; position: number; active: boolean;
};
export type Pix = { pix_key: string | null; pix_name: string | null };
export type Subscription = {
  id: string; business_id: string; plan_id: string; customer_id: string;
  customer_name: string; customer_phone: string; plan_name: string;
  cuts_per_month: number; price: number; status: 'pending' | 'active' | 'expired' | 'cancelled';
  paid_at: string | null; period_end: string | null; cuts_used: number; created_at: string;
};
export type SubscriptionAction = 'confirm_payment' | 'use_cut' | 'cancel';
export type PlanInput = Pick<Plan, 'name' | 'cuts_per_month' | 'price'> & Partial<Pick<Plan, 'id' | 'description' | 'position' | 'active'>>;

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export function subscriptionStatus(subscription: Subscription, now = Date.now()): Subscription['status'] {
  return subscription.status === 'active' && subscription.period_end && Date.parse(subscription.period_end) <= now
    ? 'expired' : subscription.status;
}

async function plans(businessId: string, activeOnly: boolean): Promise<Plan[]> {
  const query = supabase.from('plans').select('*').eq('business_id', businessId);
  if (activeOnly) query.eq('active', true);
  const { data, error } = await query.order('position').order('name').order('id');
  fail(error);
  return (data ?? []).map(row => ({ ...row, price: Number(row.price) } as Plan));
}

export const listPlans = (businessId: string) => plans(businessId, true);
export const allPlans = (businessId: string) => plans(businessId, false);

export async function getPix(businessId: string): Promise<Pix> {
  const { data, error } = await supabase.from('businesses').select('pix_key,pix_name').eq('id', businessId).single();
  fail(error);
  return data as Pix;
}

export async function savePix(businessId: string, pix: Pix): Promise<void> {
  const { error } = await supabase.from('businesses').update({
    pix_key: pix.pix_key?.trim() || null,
    pix_name: pix.pix_name?.trim() || null,
  }).eq('id', businessId);
  fail(error);
}

export async function savePlan(businessId: string, input: PlanInput): Promise<void> {
  const { id, ...fields } = input;
  const table = supabase.from('plans');
  const { error } = await (id
    ? table.update(fields).eq('business_id', businessId).eq('id', id)
    : table.insert({ ...fields, business_id: businessId }));
  fail(error);
}

export async function mySubscription(businessId: string, customerId?: string): Promise<Subscription | null> {
  const id = customerId ?? (await supabase.auth.getSession()).data.session?.user.id;
  if (!id) return null;
  const { data, error } = await supabase.from('subscriptions').select('*')
    .eq('business_id', businessId).eq('customer_id', id).neq('status', 'cancelled')
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  fail(error);
  return data ? { ...data, price: Number(data.price) } as Subscription : null;
}

export async function businessSubscriptions(businessId: string): Promise<Subscription[]> {
  const { data, error } = await supabase.from('subscriptions').select('*').eq('business_id', businessId)
    .order('created_at', { ascending: false });
  fail(error);
  return (data ?? []).map(row => ({ ...row, price: Number(row.price) } as Subscription))
    .sort((a, b) => Number(b.status === 'pending') - Number(a.status === 'pending'));
}

export async function subscribe(planId: string): Promise<string> {
  const { data, error } = await supabase.rpc('subscribe', { p_plan: planId });
  fail(error);
  return data as string;
}

export async function subscriptionAction(id: string, action: SubscriptionAction): Promise<void> {
  const { error } = await supabase.rpc('subscription_action', { p_id: id, p_action: action });
  fail(error);
}

export const cancelPending = (id: string) => subscriptionAction(id, 'cancel');

export type CustomerSubscription = Subscription & { business: { name: string; slug: string } | null };

export async function mySubscriptions(customerId?: string): Promise<CustomerSubscription[]> {
  const id = customerId ?? (await supabase.auth.getSession()).data.session?.user.id;
  if (!id) return [];
  const { data, error } = await supabase.from('subscriptions').select('*, business:businesses(name, slug)')
    .eq('customer_id', id).order('created_at', { ascending: false });
  fail(error);
  return (data ?? []).map(row => ({ ...row, price: Number(row.price) } as unknown as CustomerSubscription));
}
