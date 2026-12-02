import { View, Text, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { useBusiness } from '@/src/components/BusinessContext';
import { whatsappUrl } from '@/src/lib/links';
import { useBooking } from '@/src/components/BookingContext';
import { Reveal } from '@/src/components/Reveal';
import { Page, Section, Button, ui, c, priceLabel, openUrl } from '@/src/components/ui';
import { theme } from '@/src/theme';

/** Clube de assinatura. Sem plano publicado pela barbearia, a tela não inventa preço: abre a lista de espera no WhatsApp. */
export default function Club() {
  const { draft } = useBooking();
  const { business, units } = useBusiness();
  const unit = units.find(u => u.id === draft.unitId) ?? units[0];
  // Planos ainda não existem no banco: o clube abre pela lista de espera no WhatsApp.
  const plans: { id: string; name: string; pricePerMonth: number; benefits: string[] }[] = [];
  const ask = (text: string) => openUrl(whatsappUrl(business.whatsapp ?? unit.phone, text));

  return <Page title="Clube" subtitle="Corte quantas vezes quiser no mês, com um valor fixo.">
    {/* Cartão de membro: o único destaque da tela */}
    <Reveal index={1} style={s.card}>
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="club-base" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#1D1A24" />
            <Stop offset="1" stopColor="#121016" />
          </LinearGradient>
          <RadialGradient id="club-light" cx="0.85" cy="0.1" r="0.9">
            <Stop offset="0" stopColor={c.violet} stopOpacity={0.32} />
            <Stop offset="1" stopColor={c.violet} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#club-base)" />
        <Rect width="100%" height="100%" fill="url(#club-light)" />
      </Svg>
      <View style={s.cardTop}>
        <Text style={s.cardBrand} numberOfLines={1}>{business.name}</Text>
        <Text style={s.cardTag}>{plans.length ? 'Aberto' : 'Em breve'}</Text>
      </View>
      <View>
        <Text style={s.cardTitle}>Clube</Text>
        <Text style={s.cardUnit}>Unidade {unit.name}</Text>
      </View>
    </Reveal>

    {plans.length === 0
      ? <Section index={2} title="Ainda não abriu">
          <Text style={ui.text}>Os planos da unidade {unit.name} ainda não foram publicados. Entre na lista e o estabelecimento te chama no WhatsApp quando abrir.</Text>
          <View style={{ marginTop: 22 }}>
            <Button label="Quero entrar na lista" onPress={() => ask(`Olá! Quero saber dos planos de assinatura da ${business.name} (unidade ${unit.name}) quando abrirem.`)} />
          </View>
        </Section>
      : plans.map((plan, i) => <Section key={plan.id} index={i + 2} title={plan.name}>
          <Text style={s.price}>{priceLabel(plan.pricePerMonth)}<Text style={ui.detail}> por mês</Text></Text>
          {plan.benefits.map(b => <View key={b} style={s.benefit}><Check size={16} color={c.violet} /><Text style={[ui.text, { flex: 1 }]}>{b}</Text></View>)}
          <View style={{ marginTop: 16 }}><Button label="Assinar pelo WhatsApp" onPress={() => ask(`Olá! Quero assinar o plano ${plan.name} (unidade ${unit.name}).`)} /></View>
        </Section>)}
  </Page>;
}

const s = StyleSheet.create({
  card: { marginTop: 28, aspectRatio: 1.6, borderRadius: 24, overflow: 'hidden', padding: 22, justifyContent: 'space-between', borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardBrand: { flex: 1, marginRight: 12, fontFamily: theme.fonts.display, fontSize: 22, color: c.text },
  cardTag: { fontFamily: theme.fonts.medium, fontSize: 12, color: c.text, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(244,242,246,0.3)', overflow: 'hidden' },
  cardTitle: { fontFamily: theme.fonts.display, fontSize: 56, lineHeight: 58, letterSpacing: -1.6, color: c.text },
  cardUnit: { fontFamily: theme.fonts.body, fontSize: 13, color: c.muted, marginTop: 2 },
  price: { fontFamily: theme.fonts.display, fontSize: 40, color: c.text },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
});
