import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Notice, c, priceLabel, ui } from './ui';
import { getPix, listPlans, type Pix, type Plan } from '@/src/lib/clube';

export const cutsLabel = (cuts: number) => cuts === 1 ? '1 corte por mês' : `${cuts} cortes por mês`;

export function useClubCatalog(businessId: string) {
  const [catalog, setCatalog] = useState<{ plans: Plan[]; pix: Pix } | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    let live = true;
    setError(false);
    Promise.all([listPlans(businessId), getPix(businessId)]).then(([plans, pix]) => {
      if (live) setCatalog({ plans, pix });
    }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [businessId, attempt]));
  return { catalog, error, retry: () => setAttempt(value => value + 1) };
}

export function ClubPlans({ source, selected, busy, onSelect, continueLabel = 'Assinar plano' }: {
  source: ReturnType<typeof useClubCatalog>;
  selected?: string;
  busy?: boolean;
  onSelect: (plan: Plan) => void;
  continueLabel?: string;
}) {
  const { catalog, error, retry } = source;
  if (error) return <>
    <Notice text="Não foi possível carregar os planos e os dados de pagamento." />
    <Button label="Tentar de novo" secondary onPress={retry} />
  </>;
  if (!catalog) return <ActivityIndicator color={c.violet} accessibilityLabel="Carregando planos" />;
  if (!catalog.plans.length) return <Text accessibilityRole="header" style={ui.heading}>Planos em breve</Text>;
  const configured = Boolean(catalog.pix.pix_key?.trim());
  const plans = selected
    ? [...catalog.plans].sort((a, b) => Number(b.id === selected) - Number(a.id === selected))
    : catalog.plans;
  return <>{plans.map(plan => <View key={plan.id} style={[ui.row, { borderBottomWidth: 1, gap: 10 }]}>
    <Text accessibilityRole="header" style={[ui.heading, { marginBottom: 0 }]}>{plan.name}</Text>
    <Text style={ui.text}>{priceLabel(plan.price)} por mês · {cutsLabel(plan.cuts_per_month)}</Text>
    {!!plan.description && <Text style={ui.detail}>{plan.description}</Text>}
    <Button label={configured ? continueLabel : 'Pagamento ainda não configurado'}
      disabled={busy || !configured} secondary={plan.id !== selected} onPress={() => onSelect(plan)} />
  </View>)}</>;
}
