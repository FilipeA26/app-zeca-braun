import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, Camera, MapPin, MessageCircle, Phone } from 'lucide-react-native';
import { useBusiness } from '@/src/components/BusinessContext';
import { LiveDot, Page, Row, Section, Tap, c, maskPhone, openStatus, openUrl, ui } from '@/src/components/ui';
import { directionsUrl, instagramUrl, telUrl, whatsappUrl } from '@/src/lib/links';
import type { Weekday } from '@/src/lib/types';

const days: [Weekday, string][] = [
  [1, 'Segunda-feira'], [2, 'Terça-feira'], [3, 'Quarta-feira'], [4, 'Quinta-feira'],
  [5, 'Sexta-feira'], [6, 'Sábado'], [0, 'Domingo'],
];
const phoneLabel = (phone: string) => maskPhone(phone.replace(/^55(?=\d{10,11}$)/, ''));

export default function Contact() {
  const { business, units } = useBusiness();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const phone = business.phone || business.whatsapp;
  const message = `Olá! Encontrei ${business.name} no app BarberShop e gostaria de tirar uma dúvida.`;

  return <Page title="Contato" subtitle={business.name}>
    <Tap accessibilityRole="button" accessibilityLabel="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
      style={{ minHeight: 48, alignSelf: 'flex-start', flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <ArrowLeft size={18} color={c.text} /><Text style={ui.rowTitle}>Voltar</Text>
    </Tap>
    <Section title="Fale com o estabelecimento">
      {business.whatsapp && <Row title="WhatsApp" detail={phoneLabel(business.whatsapp)} link right={<MessageCircle size={20} color={c.violet} />}
        onPress={() => openUrl(whatsappUrl(business.whatsapp!, message))} />}
      {phone && <Row title="Ligar" detail={phoneLabel(phone)} link right={<Phone size={18} color={c.muted} />}
        onPress={() => openUrl(telUrl(phone))} />}
      {business.instagram && <Row title="Instagram" link right={<Camera size={20} color={c.muted} />}
        onPress={() => openUrl(instagramUrl(business.instagram!))} />}
      {!business.whatsapp && !phone && !business.instagram && <Text style={ui.text}>Nenhum canal geral de contato cadastrado.</Text>}
    </Section>
    {units.length === 0 && <Section title="Unidades"><Text style={ui.text}>Nenhuma unidade disponível.</Text></Section>}
    {units.map((unit, index) => {
      const status = openStatus(unit, now);
      return <Section key={unit.id} title={unit.name} index={index + 2}>
        <Text style={ui.text}>{[unit.address, unit.district, unit.city, unit.cep].filter(Boolean).join(' · ')}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, marginBottom: 10 }}>
          <LiveDot on={status.open} />
          <Text style={[ui.detail, status.open && { color: c.violet }]}>{status.open ? status.text.replace(/^Aberto ·/, 'Aberto agora ·') : status.text}</Text>
        </View>
        <Row title="Como chegar" link right={<MapPin size={20} color={c.muted} />}
          onPress={() => openUrl(directionsUrl(unit))} />
        {unit.phone && <Row title="Ligar para a unidade" detail={phoneLabel(unit.phone)} link
          right={<Phone size={18} color={c.muted} />} onPress={() => openUrl(telUrl(unit))} />}
        <Text accessibilityRole="header" style={[ui.rowTitle, { marginTop: 22, marginBottom: 8 }]}>Horário da semana</Text>
        {days.map(([day, label]) => {
          const hours = unit.hours[day];
          return <View key={day} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: c.line }}>
            <Text style={ui.detail}>{label}</Text>
            <Text style={ui.rowTitle}>{hours ? `${hours.open} às ${hours.close}` : 'Fechado'}</Text>
          </View>;
        })}
      </Section>;
    })}
  </Page>;
}
