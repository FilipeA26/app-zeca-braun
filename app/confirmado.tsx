import { useEffect, useState } from 'react';
import { Text, View, ActivityIndicator, StyleSheet } from 'react-native';
import { Pop, Reveal } from '@/src/components/Reveal';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import { api } from '@/src/lib/api';
import { calendarUrl, directionsUrl, whatsappUrl } from '@/src/lib/links';
import type { Appointment } from '@/src/lib/types';
import { useBooking } from '@/src/components/BookingContext';
import { useBusiness } from '@/src/components/BusinessContext';
import { Page, Button, Notice, ui, c, appointmentLabel, appointmentNames, durationLabel, priceLabel, openUrl } from '@/src/components/ui';
import { theme } from '@/src/theme';

export default function Confirmed() {
  const { id, remarcado } = useLocalSearchParams<{ id: string; remarcado?: string }>();
  const { last } = useBooking();
  const { business, units } = useBusiness();
  const [appointment, setAppointment] = useState<Appointment | null>(last?.id === id ? last : null);
  const [loading, setLoading] = useState(!appointment);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (appointment) return;
    api.mine()
      .then(items => { if (active) setAppointment(items.find(a => a.id === id) ?? null); })
      .catch(() => { if (active) setError('Não foi possível carregar o agendamento. Veja na aba Agenda.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const unit = units.find(u => u.id === appointment?.unitId);
  const cancelled = appointment?.status === 'cancelled';
  const names = appointment ? appointmentNames(appointment) : '';
  const bizName = appointment?.businessName ?? business.name;
  const phone = business.whatsapp ?? unit?.phone ?? '';

  return <Page title={cancelled ? 'Horário cancelado' : remarcado ? 'Remarcado' : 'Está marcado'}>
    {loading ? <ActivityIndicator color={c.violet} accessibilityLabel="Carregando confirmação" />
      : appointment ? <>
        <Reveal index={1} style={s.hero}>
          <Pop style={[s.badge, cancelled && s.badgeOff]}>{cancelled ? <X color={c.text} size={26} /> : <Check color={c.bg} size={26} strokeWidth={2.5} />}</Pop>
          <Text style={[ui.text, { flex: 1 }]}>{appointment.customerName.split(' ')[0]}, {cancelled ? 'este agendamento foi cancelado.' : `te esperamos na ${bizName}. O horário já aparece na agenda do estabelecimento.`}</Text>
        </Reveal>
        <Reveal index={2}><Text style={s.when}>{appointmentLabel(appointment.startsAt)}</Text></Reveal>
        <Reveal index={3} style={s.list}>
          {[
            ['Serviços', `${names}${appointment.durationMin ? `\n${durationLabel(appointment.durationMin)}` : ''}`],
            ['Valor', `${priceLabel(appointment.price ?? null)} · pago no local`],
            ['Profissional', appointment.barberName ?? 'Primeiro disponível'],
            ['Unidade', unit ? `${unit.name}\n${unit.address}` : appointment.unitName ?? ''],
          ].map(([label, value]) => <View key={label} style={s.item}><Text style={s.label}>{label}</Text><Text style={s.value}>{value}</Text></View>)}
        </Reveal>
        {!cancelled && <Reveal index={4} style={{ gap: 12, marginTop: 28 }}>
          <Button label="Salvar na agenda do celular" onPress={() => openUrl(calendarUrl({ title: `${bizName} · ${names}`, startsAt: appointment.startsAt, endsAt: appointment.endsAt, location: unit ? `${unit.address}, ${unit.district}, ${unit.city}` : '', details: `Profissional: ${appointment.barberName ?? 'primeiro disponível'}` }))} />
          {!!phone && <Button label="Mandar mensagem ao estabelecimento" secondary onPress={() => openUrl(whatsappUrl(phone, `Olá! Agendei pelo app: ${names}, ${appointmentLabel(appointment.startsAt)}${unit ? `, unidade ${unit.name}` : ''}. Nome: ${appointment.customerName}.`))} />}
          {!!unit && <Button label="Como chegar" secondary onPress={() => openUrl(directionsUrl(unit, bizName))} />}
          <Button label="Voltar ao início" secondary onPress={() => router.replace('/')} />
        </Reveal>}
      </> : <>
        <Notice text={error || 'Agendamento não encontrado.'} />
        <Button label="Ver minha agenda" onPress={() => router.replace('/agenda')} />
      </>}
  </Page>;
}

const s = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 24 },
  badge: { width: 64, height: 64, borderRadius: 32, backgroundColor: c.violet, alignItems: 'center', justifyContent: 'center', ...ui.halo },
  badgeOff: { backgroundColor: c.surfaceHi, shadowOpacity: 0, elevation: 0 },
  when: { fontFamily: theme.fonts.display, fontSize: 40, lineHeight: 46, letterSpacing: -0.8, color: c.text, marginTop: 28 },
  list: { marginTop: 12, borderTopWidth: 1, borderTopColor: c.line },
  item: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line },
  label: { fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 22, color: c.muted },
  value: { flex: 1, textAlign: 'right', fontFamily: theme.fonts.medium, fontSize: 14, lineHeight: 22, color: c.text },
});
