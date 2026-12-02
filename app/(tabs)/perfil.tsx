import { View, Text } from 'react-native';
import { router } from 'expo-router';
import { LayoutDashboard, Store, Headset, LogOut, Plus } from 'lucide-react-native';
import { useBooking } from '@/src/components/BookingContext';
import { useBusiness } from '@/src/components/BusinessContext';
import { useAuth } from '@/src/components/AuthContext';
import { Page, Section, Button, Choice, Row, Avatar, ui, c, maskPhone } from '@/src/components/ui';

export default function Profile() {
  const { draft, setUnit } = useBooking();
  const { business, units } = useBusiness();
  const { session, profile, memberships, signOut } = useAuth();

  return <Page title="Perfil">
    <Section index={1} title="Sua conta">
      {session && profile
        ? <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Avatar name={profile.name} size={60} />
              <View style={{ flex: 1 }}>
                <Text style={ui.rowTitle}>{profile.name}</Text>
                <Text style={ui.detail}>{maskPhone(profile.phone.slice(2))}{profile.email ? ` · ${profile.email}` : ''}</Text>
              </View>
            </View>
            <Row title="Sair da conta" onPress={() => { signOut().catch(() => {}); }} right={<LogOut color={c.muted} size={18} />} />
          </>
        : <>
            <Text style={ui.text}>Entre com celular e senha para agendar e ver seus horários em qualquer aparelho.</Text>
            <View style={{ marginTop: 20 }}><Button label="Entrar ou criar conta" onPress={() => router.push('/entrar')} /></View>
          </>}
    </Section>

    {memberships.length > 0 && <Section index={2} title="Seu negócio">
      {memberships.map(m => <Row key={m.businessId} title={m.businessName} detail={m.role === 'dono' ? 'Dono · agenda, serviços, equipe e horários' : 'Equipe · agenda ao vivo'}
        onPress={() => router.push({ pathname: '/painel', params: { negocio: m.businessId } })} right={<LayoutDashboard color={c.violet} size={20} />} />)}
    </Section>}

    {units.length > 1 && <Section index={3} title="Unidade preferida">
      {units.map(u => <Choice key={u.id} label={u.name} detail={`${u.address}${u.district ? ` · ${u.district}` : ''}`} selected={u.id === draft.unitId} onPress={() => setUnit(u.id)} />)}
    </Section>}

    <Section index={4} title="Ajuda">
      <Row title={`Falar com ${business.name}`} detail="WhatsApp, telefone, endereço" onPress={() => router.push('/contato')} right={<Headset color={c.muted} size={18} />} />
      <Row title="Outros estabelecimentos" detail="Barbearias, salões e estúdios no app" onPress={() => router.push('/explorar')} right={<Store color={c.muted} size={18} />} />
      <Row title="Cadastrar meu negócio" detail="Receba agendamentos pelo app" onPress={() => router.push(session ? '/novo-negocio' : { pathname: '/entrar', params: { depois: 'novo-negocio' } })} right={<Plus color={c.muted} size={18} />} />
    </Section>
  </Page>;
}
