import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Platform, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, BarChart3, CalendarDays, Receipt, Settings2, Wallet } from 'lucide-react-native';
import { useAuth } from '@/src/components/AuthContext';
import { Button, Notice, Page, Tap, c, ui } from '@/src/components/ui';
import { LiveAgenda } from '@/src/components/painel/LiveAgenda';
import { Services } from '@/src/components/painel/Services';
import { Staff } from '@/src/components/painel/Staff';
import { Settings } from '@/src/components/painel/Settings';
import { Clube } from '@/src/components/painel/Clube';
import { CashDesk } from '@/src/components/painel/CashDesk';
import { NewSale, SalesDesk } from '@/src/components/painel/SalesDesk';
import { OrderDesk } from '@/src/components/painel/OrderDesk';
import { useOperation } from '@/src/components/painel/operationShared';
import { Option, QueryNotice, layout, useQuery } from '@/src/components/painel/shared';
import { Reviews } from '@/src/components/vitrine/Reviews';
import { PageLink } from '@/src/components/painel/PageLink';
import { Gestao } from '@/src/components/gestao/Gestao';
import { appointmentOrder, unitOptions } from '@/src/lib/operation';
import type { Appointment, Membership } from '@/src/lib/types';

const sections = [
  { label: 'Agenda', Icon: CalendarDays },
  { label: 'Caixa', Icon: Wallet },
  { label: 'Vendas', Icon: Receipt },
  { label: 'Gestão', Icon: BarChart3 },
  { label: 'Configurações', Icon: Settings2 },
] as const;
const settings = ['Página', 'Serviços', 'Equipe', 'Horários e dados', 'Clube', 'Avaliações'] as const;
type PanelSection = (typeof sections)[number]['label'];

export default function Painel() {
  const { negocio, boasVindas } = useLocalSearchParams<{ negocio?: string; boasVindas?: string }>();
  const router = useRouter();
  const { ready, session, memberships } = useAuth();
  const member = session && memberships.find(m => m.businessId === negocio);
  const back = () => router.canGoBack() ? router.back() : router.replace('/perfil');

  if (!ready) return <Page title="Painel do negócio"><ActivityIndicator color={c.violet} accessibilityLabel="Carregando" /></Page>;
  if (!member) return <Page title="Painel do negócio">
    <BackButton onPress={back} />
    <Notice text="Você precisa fazer parte da equipe deste negócio para acessar o painel." />
  </Page>;
  return <Panel key={session?.user.id + ':' + member.businessId} member={member} welcome={boasVindas === '1'} back={back} />;
}

function BackButton({ onPress }: { onPress: () => void }) {
  return <Tap accessibilityRole="button" accessibilityLabel="Voltar" onPress={onPress}
    style={{ minHeight: 48, alignSelf: 'flex-start', flexDirection: 'row', gap: 8, alignItems: 'center' }}>
    <ArrowLeft size={18} color={c.text} />
    <Text style={ui.rowTitle}>Voltar</Text>
  </Tap>;
}

function Panel({ member, welcome, back }: { member: Membership; welcome: boolean; back: () => void }) {
  const [active, setActive] = useState<PanelSection>('Agenda');
  const [config, setConfig] = useState<(typeof settings)[number]>('Página');
  const [cashUnit, setCashUnit] = useState<string>();
  const [sale, setSale] = useState<{ unitId?: string }>();
  const [order, setOrder] = useState<{ id: string; appointment?: Appointment }>();
  const [revision, setRevision] = useState(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { width } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= 1024;
  const owner = member.role === 'dono';
  const id = member.businessId;
  const units = useQuery(useCallback(() => unitOptions(id), [id]));
  const available = units.data?.filter(unit => unit.active || unit.id === cashUnit) ?? [];
  const unit = available.find(row => row.id === cashUnit) ?? available[0];
  const open = useOperation();
  const changed = () => setRevision(value => value + 1);

  function select(section: PanelSection) {
    setActive(section);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function cash(unitId?: string) {
    if (unitId) setCashUnit(unitId);
    select('Caixa');
  }

  return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', width: '100%', maxWidth: 1600, alignSelf: 'center' }}>
      <View style={wide ? { width: 224, borderRightWidth: 1, borderRightColor: c.line, paddingHorizontal: 24, paddingTop: 22 }
        : { borderBottomWidth: 1, borderBottomColor: c.line, paddingHorizontal: 16, paddingTop: 4 }}>
        <BackButton onPress={back} />
        <Text accessibilityRole="header" style={[ui.heading, { marginBottom: 2 }]}>{member.businessName}</Text>
        {wide && <Text style={[ui.detail, { marginBottom: 20 }]}>BarberShop · Painel do negócio</Text>}
        <ScrollView horizontal={!wide} keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexDirection: wide ? 'column' : 'row', gap: 4, paddingVertical: 8 }}>
          <View accessibilityRole="tablist" style={{ flexDirection: wide ? 'column' : 'row', gap: 4 }}>
            {sections.filter(row => owner || (row.label !== 'Gestão' && row.label !== 'Configurações')).map(({ label, Icon }) => {
              const selected = active === label;
              return <Tap key={label} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => select(label)}
                style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 48, paddingHorizontal: wide ? 12 : 7, borderRadius: 10, backgroundColor: selected ? c.surfaceHi : c.bg }}>
                {wide && <Icon size={18} color={selected ? c.text : c.muted} />}
                <Text style={[ui.choiceText, { color: selected ? c.text : c.muted, fontSize: wide ? 15 : 13 }]}>{label}</Text>
              </Tap>;
            })}
          </View>
        </ScrollView>
      </View>

      <ScrollView ref={scroll} style={{ flex: 1, minWidth: 0 }} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ width: '100%', maxWidth: 1250, alignSelf: 'center', paddingHorizontal: wide ? 32 : 16, paddingTop: 20, paddingBottom: 64 }}>
        <View style={{ display: active === 'Agenda' ? 'flex' : 'none', gap: 12 }}>
          {owner && welcome && <Button label="Cadastre seus serviços" onPress={() => { setConfig('Serviços'); select('Configurações'); }} />}
          <LiveAgenda onOrder={orderId => setOrder({ id: orderId })} member={member} revision={revision} busy={open.busy} error={open.error} onCash={cash} onSell={unitId => setSale({ unitId })}
            onOpen={appointment => void open.run(async () => {
              const row = await appointmentOrder(id, appointment);
              setOrder({ id: row.id, appointment });
            })} />
        </View>
        {active === 'Caixa' && <>
          <QueryNotice error={units.error} refresh={units.refresh} />
          {available.length > 1 && <ScrollView horizontal contentContainerStyle={layout.nav}>
            {available.map(row => <Option key={row.id} label={row.name} selected={row.id === unit?.id} onPress={() => setCashUnit(row.id)} />)}
          </ScrollView>}
          {unit ? <CashDesk member={member} key={unit.id} businessId={id} unitId={unit.id} unitName={unit.name} revision={revision}
            onSell={() => setSale({ unitId: unit.id })} onOrder={orderId => setOrder({ id: orderId })} />
            : units.data ? <Notice text="Cadastre uma unidade ativa para operar o caixa." /> : !units.error && <ActivityIndicator color={c.violet} />}
        </>}
        {active === 'Vendas' && <SalesDesk businessId={id} revision={revision}
          onSell={() => setSale({ unitId: unit?.id })} onOrder={orderId => setOrder({ id: orderId })} />}
        {owner && active === 'Gestão' && <Gestao id={id} />}
        {owner && active === 'Configurações' && <>
          <Text accessibilityRole="header" style={ui.heading}>Configurações</Text>
          <ScrollView horizontal contentContainerStyle={layout.nav}>
            {settings.map(item => <Option key={item} role="tab" label={item} selected={config === item} onPress={() => setConfig(item)} />)}
          </ScrollView>
          {config === 'Página' && !!member.businessSlug && <PageLink slug={member.businessSlug} name={member.businessName} />}
          {config === 'Serviços' && <Services id={id} />}
          {config === 'Equipe' && <Staff id={id} />}
          {config === 'Horários e dados' && <Settings member={member} />}
          {config === 'Clube' && <Clube id={id} />}
          {config === 'Avaliações' && <View style={layout.group}><Reviews businessId={id} readOnly /></View>}
        </>}
      </ScrollView>
    </View>
    {sale && <NewSale member={member} unitId={sale.unitId} onDismiss={() => setSale(undefined)}
      onCreated={orderId => { setSale(undefined); setOrder({ id: orderId }); changed(); }} />}
    {order && <OrderDesk key={order.id} member={member} orderId={order.id} appointment={order.appointment}
      onDismiss={() => { setOrder(undefined); changed(); }} onChanged={changed}
      onCash={unitId => { setOrder(undefined); cash(unitId); }} />}
  </SafeAreaView>;
}
