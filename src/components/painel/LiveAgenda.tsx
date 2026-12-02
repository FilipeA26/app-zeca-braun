import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { addDays, format } from 'date-fns';
import { Phone } from 'lucide-react-native';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { Section, Tap, appointmentNames, c, dateLabel, maskPhone, openUrl, priceLabel, timeLabel, ui } from '@/src/components/ui';
import { api, fullPhone } from '@/src/lib/api';
import { haptic } from '@/src/lib/haptics';
import { telUrl, whatsappUrl } from '@/src/lib/links';
import { localDateKey } from '@/src/lib/slots';
import { supabase } from '@/src/lib/supabase';
import type { Appointment, Membership } from '@/src/lib/types';
import { Option, QueryNotice, SaveNotice, layout, useQuery, useSave } from './shared';

const labels = { confirmed: 'Confirmado', done: 'Concluído', no_show: 'Não veio', cancelled: 'Cancelado' };
type Action = 'done' | 'no_show' | 'cancelled';
const dayAfter = (date: string, days: number) => format(addDays(new Date(date + 'T12:00:00'), days), 'yyyy-MM-dd');
const start = (date: string) => date + 'T00:00:00-03:00';

export function LiveAgenda({ member, visible }: { member: Membership; visible: boolean }) {
  const { businessId, staffId, role } = member;
  const [today, setToday] = useState(() => localDateKey(new Date()));
  const [selected, setSelected] = useState<string>();
  const [all, setAll] = useState(false);
  const [contact, setContact] = useState<string>();
  const [pending, setPending] = useState<{ id: string; action: Action }>();
  const [latest, setLatest] = useState<{ name: string; startsAt: string; staffId: string }>();
  const [online, setOnline] = useState(false);
  const channelId = useId();
  const everyone = role === 'dono' || all;
  const filter = useRef({ everyone, staffId });
  filter.current = { everyone, staffId };
  const day = selected && selected >= today && selected < dayAfter(today, 14) ? selected : today;
  const load = useCallback(() => api.agenda(businessId, start(day), start(dayAfter(day, 1))), [businessId, day]);
  const { data, error, refresh } = useQuery(load);
  const refreshCurrent = useRef(refresh);
  refreshCurrent.current = refresh;
  const save = useSave(businessId, refresh);

  useEffect(() => {
    const timer = setInterval(() => setToday(localDateKey(new Date())), 30_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const spec = { schema: 'public', table: 'appointments', filter: 'business_id=eq.' + businessId };
    const channel = supabase.channel('painel:' + businessId + ':' + channelId)
      .on('postgres_changes', { ...spec, event: 'INSERT' }, ({ new: row }) => {
        if (filter.current.everyone || row.staff_id === filter.current.staffId) {
          setLatest({ name: row.customer_name, startsAt: row.starts_at, staffId: row.staff_id });
          haptic.light();
        }
        void refreshCurrent.current();
      })
      .on('postgres_changes', { ...spec, event: 'UPDATE' }, () => void refreshCurrent.current())
      .subscribe(status => {
        setOnline(status === 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') void refreshCurrent.current();
      });
    return () => { void supabase.removeChannel(channel); };
  }, [businessId, channelId]);

  const rows = (data ?? []).filter(row => localDateKey(new Date(row.startsAt)) === day && (everyone || (!!staffId && row.barberId === staffId)));
  const notice = latest && (everyone || latest.staffId === staffId) ? latest : null;

  function changeStatus(row: Appointment, action: Action) {
    void save.save(async () => {
      if (action === 'cancelled') {
        await api.cancel(row.id);
        haptic.warning();
      } else {
        await api.setStatus(row.id, action);
        haptic.success();
      }
    }, () => setPending(undefined));
  }

  return <>
    {notice && <View style={layout.divider}>
      <Text accessibilityLiveRegion="polite" style={[ui.text, { color: c.violet }]}>Novo horário: {notice.name}, {dateLabel(localDateKey(new Date(notice.startsAt)), 'EEEEEE')} {timeLabel(notice.startsAt)}</Text>
      <View style={layout.actions}>
        <Option label="Ver dia" onPress={() => setSelected(localDateKey(new Date(notice.startsAt)))} disabled={visible === false || localDateKey(new Date(notice.startsAt)) < today || localDateKey(new Date(notice.startsAt)) >= dayAfter(today, 14)} />
        <Option label="Dispensar aviso" onPress={() => setLatest(undefined)} />
      </View>
    </View>}
    {visible && <Section title="Agenda">
      <Text style={ui.detail}>{online ? 'Ao vivo' : 'Conectando à agenda ao vivo…'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={layout.actions}>
        {Array.from({ length: 14 }, (_, i) => {
          const date = dayAfter(today, i);
          return <Option key={date} label={i === 0 ? 'Hoje' : dateLabel(date, 'EEEEEE, dd/MM')} selected={date === day}
            onPress={() => { setSelected(date); setPending(undefined); setContact(undefined); haptic.select(); }} />;
        })}
      </ScrollView>
      {role === 'equipe' && <View style={layout.actions}>
        <Option label="Meus horários" selected={!all} onPress={() => setAll(false)} />
        <Option label="Todos" selected={all} onPress={() => setAll(true)} />
      </View>}
      <Text style={ui.rowTitle}>{dateLabel(day)}</Text>
      <QueryNotice error={error} refresh={refresh} />
      <SaveNotice error={save.error} saved={save.saved} />
      {!data && !error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando agenda" />}
      {data && !error && !rows.length && <Text style={ui.subtitle}>{!everyone && !staffId ? 'Sua conta ainda não está ligada a um profissional.' : 'Nenhum horário para este dia.'}</Text>}
      {rows.map(row => {
        const phone = fullPhone(row.customerPhone);
        return <View key={row.id} style={layout.divider}>
          <Text style={[ui.detail, { color: c.violet }]}>{timeLabel(row.startsAt)} · {labels[row.status]}</Text>
          <Text style={ui.rowTitle}>{row.customerName}</Text>
          <Text style={ui.text}>{appointmentNames(row)} · {priceLabel(row.price ?? null)}</Text>
          <Text style={ui.detail}>{[row.barberName, row.unitName].filter(Boolean).join(' · ')}</Text>
          {!!phone && <View>
            <Tap accessibilityRole="button" accessibilityState={{ expanded: contact === row.id }} onPress={() => setContact(contact === row.id ? undefined : row.id)}
              style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}>
              <Phone color={c.violet} size={16} />
              <Text style={ui.text}>{maskPhone(phone.slice(2))}</Text>
            </Tap>
            {contact === row.id && <View style={layout.actions}>
              <Option label="WhatsApp" onPress={() => openUrl(whatsappUrl(phone, ''))} />
              <Option label="Ligar" onPress={() => openUrl(telUrl(phone))} />
            </View>}
          </View>}
          {row.status === 'confirmed' && (pending?.id === row.id
            ? <View style={layout.group}>
              <Text style={ui.text}>{pending.action === 'cancelled' ? 'Cancelar este horário?' : 'Confirmar alteração de presença?'}</Text>
              <View style={layout.actions}>
                <Option label={pending.action === 'cancelled' ? 'Confirmar cancelamento' : 'Confirmar'} disabled={save.busy}
                  danger={pending.action === 'cancelled'} onPress={() => changeStatus(row, pending.action)} />
                <Option label="Voltar" disabled={save.busy} onPress={() => setPending(undefined)} />
              </View>
            </View>
            : <View style={layout.actions}>
              <Option label="Concluído" disabled={save.busy} onPress={() => setPending({ id: row.id, action: 'done' })} />
              <Option label="Não veio" disabled={save.busy} onPress={() => setPending({ id: row.id, action: 'no_show' })} />
              <Option label="Cancelar" danger disabled={save.busy} onPress={() => setPending({ id: row.id, action: 'cancelled' })} />
            </View>)}
        </View>;
      })}
    </Section>}
  </>;
}

