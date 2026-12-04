import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Clipboard, Platform, Share, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/src/components/AuthContext';
import { useBusiness } from '@/src/components/BusinessContext';
import { ClubPlans, useClubCatalog } from '@/src/components/ClubPlans';
import { Button, Notice, Page, Section, c, dateLabel, openUrl, priceLabel, ui } from '@/src/components/ui';
import { errorMessage } from '@/src/lib/api';
import { cancelPending, mySubscription, subscribe, subscriptionStatus, type Plan, type Subscription } from '@/src/lib/clube';
import { haptic } from '@/src/lib/haptics';
import { whatsappUrl } from '@/src/lib/links';
import { localDateKey } from '@/src/lib/slots';
import { supabase } from '@/src/lib/supabase';

export default function Club() {
  const { business, switching, failed, setSlug, reload } = useBusiness();
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const { session } = useAuth();
  useFocusEffect(useCallback(() => { if (slug) setSlug(slug); }, [slug, setSlug]));
  if (switching || (slug && business.slug !== slug)) return <Page title="Planos">
    {failed ? <><Notice text="Não foi possível carregar os planos." /><Button label="Tentar novamente" onPress={reload} /></>
      : <ActivityIndicator color={c.violet} accessibilityLabel="Carregando planos" />}
    <Button label="Voltar" secondary onPress={() => router.canGoBack() ? router.back() : router.replace('/buscar')} />
  </Page>;
  return <BusinessClub key={business.id + ':' + (session?.user.id ?? '')} />;
}

function BusinessClub() {
  const { business, switching } = useBusiness();
  const { ready, session } = useAuth();
  const { plano, negocio } = useLocalSearchParams<{ plano?: string; negocio?: string }>();
  const selected = negocio === business.id ? plano : undefined;
  const customerId = session?.user.id;
  const source = useClubCatalog(business.id);
  const [subscription, setSubscription] = useState<Subscription | null | undefined>(customerId ? undefined : null);
  const [readError, setReadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [copied, setCopied] = useState(false);
  const lock = useRef(false);

  useFocusEffect(useCallback(() => {
    if (!customerId) return;
    let live = true;
    let request = 0;
    function refresh() {
      const seq = ++request;
      mySubscription(business.id, customerId).then(value => {
        if (live && seq === request) { setSubscription(value); setReadError(false); }
      }).catch(() => { if (live && seq === request) setReadError(true); });
    }
    refresh();
    const channel = supabase.channel(`clube-cliente:${business.id}:${customerId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscriptions', filter: `customer_id=eq.${customerId}` }, refresh)
      .subscribe();
    const interval = setInterval(refresh, 15_000);
    return () => { live = false; clearInterval(interval); void supabase.removeChannel(channel); };
  }, [business.id, customerId, attempt]));

  async function change(action: () => Promise<unknown>) {
    if (lock.current || switching) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
      haptic.success();
      setConfirmCancel(false);
      setCopied(false);
      setSubscription(undefined);
      setAttempt(value => value + 1);
    } catch (e) {
      haptic.warning();
      if (e instanceof Error && e.message.includes('ALREADY_SUBSCRIBED')) {
        setError('Você já tem uma assinatura ativa ou aguardando confirmação neste estabelecimento.');
        setAttempt(value => value + 1);
      } else if (e instanceof Error && e.message.includes('INVALID_PLAN')) {
        setError('Esse plano não está mais disponível.');
        source.retry();
      } else setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function choose(plan: Plan) {
    if (switching || !ready || !source.catalog?.pix.pix_key?.trim()) return;
    if (!customerId) {
      router.setParams({ plano: plan.id, negocio: business.id });
      router.push({ pathname: '/entrar', params: { voltar: '1' } });
      return;
    }
    void change(() => subscribe(plan.id));
  }

  async function copyKey(key: string) {
    setError('');
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(key);
      } else {
        const result = Clipboard.setString(key) as unknown;
        if (result === false) throw new Error('Clipboard unavailable');
      }
      setCopied(true);
    } catch {
      if (Platform.OS === 'web') setError('Selecione a chave Pix para copiar.');
      else {
        try { await Share.share({ message: key }); }
        catch { setError('Selecione a chave Pix para copiar.'); }
      }
    }
  }

  const status = subscription && subscriptionStatus(subscription);
  const pix = source.catalog?.pix;
  const key = pix?.pix_key?.trim();
  const blocked = status === 'pending' || status === 'active';

  return <Page title="Clube" subtitle={business.name}>
    <Button label="Voltar" secondary onPress={() => router.canGoBack() ? router.back()
      : router.replace({ pathname: '/negocio/[slug]', params: { slug: business.slug, tab: 'planos' } })} />
    {!ready || switching ? <ActivityIndicator color={c.violet} accessibilityLabel="Carregando clube" /> : <>
      {!!error && <Notice text={error} />}
      {readError ? <Section title="Sua assinatura">
        <Notice text="Não foi possível consultar sua assinatura." />
        <Button secondary label="Tentar de novo" onPress={() => setAttempt(value => value + 1)} />
      </Section> : subscription === undefined ? <ActivityIndicator color={c.violet} accessibilityLabel="Carregando assinatura" /> : null}
      {subscription && status === 'pending' && <Section title="Aguardando confirmação">
        <View style={{ gap: 12 }}>
          <Text style={ui.text}>{subscription.plan_name} · {priceLabel(subscription.price)}</Text>
          {source.error || !source.catalog ? <Text style={ui.detail}>
            {source.error ? 'Não foi possível consultar os dados Pix.' : 'Carregando dados Pix…'}
          </Text> : key ? <>
            <Text style={ui.text}>Pague no app do seu banco usando a chave Pix do estabelecimento.</Text>
            {!!pix?.pix_name && <Text style={ui.detail}>Recebedor: {pix.pix_name}</Text>}
            <Text selectable style={ui.text}>{key}</Text>
            <Button secondary label={copied ? 'Chave copiada' : 'Copiar chave Pix'} onPress={() => void copyKey(key)} />
            {business.whatsapp && <Button label="Já paguei — avisar a barbearia" onPress={() => {
              const message = `Olá! Sou ${subscription.customer_name}. Fiz o Pix de ${priceLabel(subscription.price)} pelo plano ${subscription.plan_name} no app BarberShop. Podem conferir o pagamento?`;
              openUrl(whatsappUrl(business.whatsapp!, message));
            }} />}
          </> : <Text style={ui.text}>Pagamento ainda não configurado</Text>}
          {confirmCancel && <Text style={ui.text}>Confirma o cancelamento desta solicitação?</Text>}
          <Button secondary disabled={busy} label={confirmCancel ? 'Confirmar cancelamento' : 'Cancelar solicitação'}
            onPress={() => confirmCancel ? void change(() => cancelPending(subscription.id)) : setConfirmCancel(true)} />
          {confirmCancel && <Button secondary label="Manter solicitação" disabled={busy} onPress={() => setConfirmCancel(false)} />}
        </View>
      </Section>}
      {subscription && (status === 'active' || status === 'expired') && <Section
        title={status === 'expired' ? 'Vencida' : subscription.period_end
          ? `Ativo até ${dateLabel(localDateKey(new Date(subscription.period_end)), 'dd/MM')}` : 'Ativo'}>
        <Text style={ui.text}>{subscription.plan_name}</Text>
        <Text style={ui.detail}>{subscription.cuts_used} de {subscription.cuts_per_month} cortes usados</Text>
      </Section>}
      <View style={{ marginTop: 28 }}>
        {!blocked && !!source.catalog?.plans.length && <Text accessibilityRole="header" style={ui.heading}>Planos</Text>}
        {(!blocked || source.error) && <ClubPlans source={source} selected={selected} busy={busy || readError || subscription === undefined} onSelect={choose} />}
      </View>
    </>}
  </Page>;
}
