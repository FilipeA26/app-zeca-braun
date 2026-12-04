import { useCallback, useEffect, useId, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Button, Notice, Section, c, dateLabel, maskPhone, priceLabel, ui } from '@/src/components/ui';
import { allPlans, businessSubscriptions, getPix, savePix, savePlan, subscriptionAction, subscriptionStatus,
  type Pix, type Plan, type Subscription, type SubscriptionAction } from '@/src/lib/clube';
import { localDateKey } from '@/src/lib/slots';
import { supabase } from '@/src/lib/supabase';
import { Field, Option, QueryNotice, SaveNotice, layout, useQuery, useSave } from './shared';

const pixReady = (pix: Pix) => Boolean(pix.pix_key?.trim() && pix.pix_name?.trim());
const subscriptionLabels = { pending: 'Aguardando pagamento', active: 'Ativa', expired: 'Vencida', cancelled: 'Cancelada' };
const actionLabels = { confirm_payment: 'Confirmar pagamento', use_cut: 'Usar 1 corte', cancel: 'Cancelar assinatura' };
const actionPrompts = {
  confirm_payment: 'Confirme somente após verificar o recebimento do Pix.',
  use_cut: 'Registrar 1 corte nesta assinatura?',
  cancel: 'Cancelar esta assinatura?',
};

export function Clube({ id }: { id: string }) {
  const load = useCallback(async () => {
    const [pix, plans] = await Promise.all([getPix(id), allPlans(id)]);
    return { pix, plans };
  }, [id]);
  const query = useQuery(load);
  const save = useSave(id, query.refresh);
  const [draft, setDraft] = useState<Plan | 'new'>();
  const [blocked, setBlocked] = useState(false);
  const ready = !!query.data && pixReady(query.data.pix);
  const pix = query.data?.pix;

  function toggle(plan: Plan) {
    setBlocked(false);
    void save.save(async () => {
      if (!plan.active && !pixReady(await getPix(id))) {
        setBlocked(true);
        throw new Error('PIX_NOT_CONFIGURED');
      }
      await savePlan(id, { id: plan.id, name: plan.name, cuts_per_month: plan.cuts_per_month, price: plan.price, active: !plan.active });
    });
  }

  return <>
    <Section title="Recebimento por Pix">
      <QueryNotice error={query.error} refresh={query.refresh} />
      <SaveNotice error={blocked ? 'Salve a chave Pix e o nome do recebedor antes de ativar planos.' : save.error} saved={save.saved} />
      {!query.data && !query.error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando dados do Clube" />}
      {pix && <PixForm key={JSON.stringify(pix)} pix={{ key: pix.pix_key ?? '', name: pix.pix_name ?? '' }} busy={save.busy}
        submit={(key, name) => {
          setBlocked(false);
          void save.save(() => savePix(id, { pix_key: key, pix_name: name }));
        }} />}
    </Section>
    {query.data && <Section title="Planos">
      {!ready && <Notice text="Salve a chave Pix e o nome do recebedor para ativar planos." />}
      {!query.data.plans.length && <Text style={ui.detail}>Nenhum plano cadastrado.</Text>}
      {!draft && <Button label="Adicionar plano" disabled={save.busy} onPress={() => { save.reset(); setBlocked(false); setDraft('new'); }} />}
      {draft && <PlanForm plan={draft === 'new' ? undefined : draft} busy={save.busy} close={() => setDraft(undefined)}
        submit={fields => void save.save(() => savePlan(id, draft === 'new'
          ? { ...fields, active: false }
          : { id: draft.id, ...fields }), () => setDraft(undefined))} />}
      {query.data.plans.map(plan => <View key={plan.id} style={layout.divider}>
        <Text style={ui.rowTitle}>{plan.name}</Text>
        <Text style={ui.detail}>{plan.cuts_per_month} {plan.cuts_per_month === 1 ? 'corte' : 'cortes'} por mês · {priceLabel(plan.price)} · {plan.active ? 'Ativo' : 'Inativo'}</Text>
        {!!plan.description && <Text style={ui.text}>{plan.description}</Text>}
        {!draft && <View style={layout.actions}>
          <Option label="Editar plano" accessibilityLabel={'Editar plano ' + plan.name} disabled={save.busy}
            onPress={() => { save.reset(); setBlocked(false); setDraft(plan); }} />
          <Option label={plan.active ? 'Desativar plano' : 'Ativar plano'} disabled={save.busy || (!plan.active && !ready)}
            onPress={() => toggle(plan)} />
        </View>}
      </View>)}
    </Section>}
    <Subscriptions id={id} />
  </>;
}

function Subscriptions({ id }: { id: string }) {
  const load = useCallback(() => businessSubscriptions(id), [id]);
  const { data, error, refresh } = useQuery(load);
  const save = useSave(id, refresh);
  const channelId = useId();
  const [online, setOnline] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState<{ id: string; action: SubscriptionAction }>();

  useEffect(() => {
    const channel = supabase.channel('painel:clube:' + id + ':' + channelId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscriptions', filter: 'business_id=eq.' + id }, () => void refresh())
      .subscribe(status => {
        setOnline(status === 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') void refresh();
      });
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => { clearInterval(timer); void supabase.removeChannel(channel); };
  }, [id, channelId, refresh]);

  function actions(row: Subscription) {
    const status = subscriptionStatus(row, now);
    const result: SubscriptionAction[] = [];
    if (status === 'pending') result.push('confirm_payment');
    if (status === 'active' && row.cuts_used < row.cuts_per_month) result.push('use_cut');
    if (status !== 'cancelled') result.push('cancel');
    return result;
  }

  return <Section title="Assinaturas">
    <Text style={ui.detail}>{online ? 'Ao vivo' : 'Conectando às assinaturas…'}</Text>
    {!online && <Option label="Atualizar assinaturas" onPress={refresh} />}
    <QueryNotice error={error} refresh={refresh} />
    <SaveNotice error={save.error} saved={save.saved} />
    {!data && !error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando assinaturas" />}
    {data && !data.length && <Text style={ui.detail}>Nenhuma assinatura cadastrada.</Text>}
    {data?.map(row => {
      const status = subscriptionStatus(row, now);
      const available = actions(row);
      const selected = pending?.id === row.id && available.includes(pending.action) ? pending.action : undefined;
      const phone = row.customer_phone.replace(/^55(?=\d{10,11}$)/, '');
      return <View key={row.id} style={layout.divider}>
        <Text style={ui.detail}>{subscriptionLabels[status]}</Text>
        <Text style={ui.rowTitle}>{row.customer_name}</Text>
        {!!phone && <Text style={ui.detail}>{maskPhone(phone)}</Text>}
        <Text style={ui.text}>{row.plan_name} · {priceLabel(row.price)}</Text>
        {(status === 'active' || status === 'expired') && <>
          {row.period_end && <Text style={ui.detail}>{status === 'active' ? 'Ativa até' : 'Venceu em'} {dateLabel(localDateKey(new Date(row.period_end)), 'dd/MM/yyyy')}</Text>}
          <Text style={ui.detail}>{row.cuts_used} de {row.cuts_per_month} cortes usados</Text>
        </>}
        {selected ? <View style={layout.group}>
          <Text style={ui.text}>{actionPrompts[selected]}</Text>
          <View style={layout.actions}>
            <Option label="Confirmar" disabled={save.busy} danger={selected === 'cancel'}
              onPress={() => void save.save(() => subscriptionAction(row.id, selected), () => setPending(undefined))} />
            <Option label="Voltar" disabled={save.busy} onPress={() => setPending(undefined)} />
          </View>
        </View> : !!available.length && <View style={layout.actions}>
          {available.map(action => <Option key={action} label={actionLabels[action]} disabled={save.busy}
            danger={action === 'cancel'} onPress={() => { save.reset(); setPending({ id: row.id, action }); }} />)}
        </View>}
      </View>;
    })}
  </Section>;
}

function PixForm({ pix, busy, submit }: {
  pix: { key: string; name: string }; busy: boolean; submit: (key: string, name: string) => void;
}) {
  const [key, setKey] = useState(pix.key);
  const [name, setName] = useState(pix.name);
  const [error, setError] = useState('');
  return <View style={layout.group}>
    <Text style={ui.detail}>O cliente verá estes dados para pagar pelo app do banco. Salve os dois campos para ativar planos.</Text>
    <Field label="Chave Pix obrigatória" value={key} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} editable={!busy} />
    <Field label="Nome do recebedor obrigatório" value={name} onChangeText={setName} editable={!busy} />
    {!!error && <Notice text={error} />}
    <Button label="Salvar dados Pix" disabled={busy} onPress={() => {
      if (!key.trim() || !name.trim()) {
        setError('Preencha a chave Pix e o nome do recebedor.');
        return;
      }
      setError('');
      submit(key.trim(), name.trim());
    }} />
  </View>;
}

type PlanFields = { name: string; description: string; cuts_per_month: number; price: number };

function PlanForm({ plan, busy, submit, close }: {
  plan?: { name: string; description?: string | null; cuts_per_month: number; price: number };
  busy: boolean; submit: (fields: PlanFields) => void; close: () => void;
}) {
  const [name, setName] = useState(plan?.name ?? '');
  const [description, setDescription] = useState(plan?.description ?? '');
  const [cuts, setCuts] = useState(plan ? String(plan.cuts_per_month) : '');
  const [price, setPrice] = useState(plan ? String(plan.price).replace('.', ',') : '');
  const [error, setError] = useState('');

  function submitPlan() {
    const cutCount = Number(cuts);
    const amount = Number(price.trim().replace(',', '.'));
    if (!name.trim()) return setError('Informe o nome do plano.');
    if (!/^\d{1,2}$/.test(cuts) || cutCount < 1 || cutCount > 31) return setError('Informe de 1 a 31 cortes por mês.');
    if (!/^\d{1,8}([,.]\d{1,2})?$/.test(price.trim()) || amount <= 0) return setError('Informe um preço mensal acima de zero com até duas casas decimais.');
    setError('');
    submit({ name: name.trim(), description: description.trim(), cuts_per_month: cutCount, price: amount });
  }

  return <View style={layout.divider}>
    <Text style={ui.heading}>{plan ? 'Editar plano' : 'Novo plano'}</Text>
    <Field label="Nome do plano" value={name} onChangeText={setName} editable={!busy} />
    <Field label="Descrição" value={description} onChangeText={setDescription} multiline editable={!busy} />
    <Field label="Cortes por mês" value={cuts} onChangeText={setCuts} keyboardType="number-pad" maxLength={2} editable={!busy} />
    <Field label="Preço mensal em reais" value={price} onChangeText={setPrice} keyboardType="decimal-pad" editable={!busy} />
    {!plan && <Text style={ui.detail}>O plano começa inativo. Você pode ativá-lo após salvar os dados Pix.</Text>}
    {!!error && <Notice text={error} />}
    <View style={layout.group}>
      <Button label="Salvar plano" disabled={busy} onPress={submitPlan} />
      <Button label="Cancelar edição" disabled={busy} onPress={close} secondary />
    </View>
  </View>;
}

