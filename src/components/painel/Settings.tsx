import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Button, Notice, Section, c, maskPhone, ui } from '@/src/components/ui';
import { api, fullPhone } from '@/src/lib/api';
import type { Business, Membership, Unit, Weekday, WeekHours } from '@/src/lib/types';
import { loadUnits } from './Staff';
import { Field, Option, QueryNotice, SaveNotice, layout, useQuery, useSave } from './shared';

const days = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const weekdays: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const halfHour = /^([01]\d|2[0-3]):(00|30)$/;

export function Settings({ member }: { member: Membership }) {
  const { businessId: id, businessSlug } = member;
  const load = useCallback(async () => {
    const [{ business }, units] = await Promise.all([api.loadBusiness(businessSlug), loadUnits(id)]);
    return { business, units };
  }, [id, businessSlug]);
  const query = useQuery(load);
  const save = useSave(id, query.refresh);
  const [selected, setSelected] = useState<string>();
  const unit = query.data?.units.find(item => item.id === selected) ?? query.data?.units[0];

  return <Section title="Horários e dados">
    <QueryNotice error={query.error} refresh={query.refresh} />
    <SaveNotice error={save.error} saved={save.saved} />
    {!query.data && !query.error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando horários e dados" />}
    {!!query.data?.units.length && <View style={layout.actions}>
      {query.data.units.map(item => <Option key={item.id} label={item.active ? item.name : item.name + ' · Inativa'} selected={item.id === unit?.id}
        disabled={save.busy} onPress={() => { save.reset(); setSelected(item.id); }} />)}
    </View>}
    {unit && <HoursForm key={unit.id + JSON.stringify(unit.hours)} unit={unit} busy={save.busy}
      submit={hours => void save.save(() => api.saveUnit(unit.id, { hours }))} />}
    {query.data && !unit && <Text style={ui.subtitle}>Nenhuma unidade cadastrada.</Text>}
    {query.data && <BusinessForm key={JSON.stringify(query.data.business)} business={query.data.business} busy={save.busy}
      submit={patch => void save.save(() => api.saveBusiness(id, patch))} />}
  </Section>;
}

function HoursForm({ unit, busy, submit }: { unit: Pick<Unit, 'hours' | 'name'>; busy: boolean; submit: (hours: WeekHours) => void }) {
  const [hours, setHours] = useState(unit.hours);
  const [error, setError] = useState('');
  function submitHours() {
    for (const day of weekdays) {
      const times = hours[day];
      if (!times) continue;
      const original = unit.hours[day];
      if ((!halfHour.test(times.open) && times.open !== original?.open)
        || (!halfHour.test(times.close) && times.close !== original?.close) || times.open >= times.close) {
        return setError(days[day] + ': use horários de 30 em 30 minutos e feche depois da abertura.');
      }
    }
    setError('');
    submit(hours);
  }

  return <View style={layout.divider}>
    <Text style={ui.heading}>Funcionamento da unidade</Text>
    <Text style={ui.detail}>Ajuste a abertura e o fechamento em passos de 30 minutos.</Text>
    {weekdays.map(day => {
      const times = hours[day];
      return <View key={day} style={layout.divider}>
        <Text style={ui.rowTitle}>{days[day]}</Text>
        <View style={layout.actions}>
          <Option label="Aberto" selected={!!times} disabled={busy} onPress={() => {
            if (!times) setHours({ ...hours, [day]: unit.hours[day] ?? { open: '', close: '' } });
          }} />
          <Option label="Fechado" selected={!times} disabled={busy} onPress={() => setHours({ ...hours, [day]: null })} />
        </View>
        {times && <View style={{ flexDirection: 'row', gap: 12 }}>
          {(['open', 'close'] as const).map(key => <View key={key} style={{ flex: 1 }}>
            <Clock label={key === 'open' ? 'Abre' : 'Fecha'} day={days[day]} value={times[key]} busy={busy}
              onChange={value => setHours({ ...hours, [day]: { ...times, [key]: value } })} />
          </View>)}
        </View>}
      </View>;
    })}
    {!!error && <Notice text={error} />}
    <Button label="Salvar funcionamento" disabled={busy} onPress={submitHours} />
  </View>;
}

function Clock({ label, day, value, busy, onChange }: { label: string; day: string; value: string; busy: boolean; onChange: (value: string) => void }) {
  function step(direction: number) {
    const [hour, minute] = value.split(':').map(Number);
    const current = /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? hour * 60 + minute : direction > 0 ? -30 : 1440;
    const next = Math.max(0, Math.min(1410, (direction > 0 ? Math.floor(current / 30) + 1 : Math.ceil(current / 30) - 1) * 30));
    onChange(String(Math.floor(next / 60)).padStart(2, '0') + ':' + String(next % 60).padStart(2, '0'));
  }
  return <>
    <Field label={label} accessibilityHint={day + ', formato hora e minuto'} value={value} placeholder="HH:MM" maxLength={5} editable={!busy}
      onChangeText={text => {
        const digits = text.replace(/\D/g, '').slice(0, 4);
        onChange(digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits);
      }} />
    <View style={layout.actions}>
      <Option label="−" accessibilityLabel={day + ', ' + label + ', voltar 30 minutos'} disabled={busy || value === '00:00'} onPress={() => step(-1)} />
      <Option label="+" accessibilityLabel={day + ', ' + label + ', avançar 30 minutos'} disabled={busy || value === '23:30'} onPress={() => step(1)} />
    </View>
  </>;
}

function BusinessForm({ business, busy, submit }: {
  business: Business; busy: boolean; submit: (patch: { name: string; about: string; whatsapp?: string; instagram: string }) => void;
}) {
  const [name, setName] = useState(business.name);
  const [about, setAbout] = useState(business.about ?? '');
  const [phone, setPhone] = useState(maskPhone((business.whatsapp ?? '').replace(/^55/, '')));
  const [instagram, setInstagram] = useState(business.instagram ?? '');
  const [error, setError] = useState('');
  function submitBusiness() {
    const whatsapp = fullPhone(phone);
    if (name.trim().length < 2) return setError('Informe o nome do negócio.');
    if (whatsapp && !/^55\d{10,11}$/.test(whatsapp)) return setError('Confira o WhatsApp com DDD.');
    setError('');
    submit({ name: name.trim(), about: about.trim(), whatsapp: whatsapp === (business.whatsapp ?? '') ? undefined : whatsapp, instagram: instagram.trim() });
  }
  return <View style={layout.group}>
    <Text style={ui.heading}>Dados do negócio</Text>
    <Field label="Nome" value={name} onChangeText={setName} maxLength={80} editable={!busy} />
    <Field label="Sobre" value={about} onChangeText={setAbout} multiline editable={!busy} />
    <Field label="WhatsApp com DDD" value={phone} onChangeText={value => setPhone(maskPhone(value))} keyboardType="phone-pad" editable={!busy} />
    <Field label="Usuário do Instagram" value={instagram} onChangeText={setInstagram} autoCapitalize="none" autoCorrect={false} editable={!busy} />
    {!!error && <Notice text={error} />}
    <Button label="Salvar dados do negócio" disabled={busy} onPress={submitBusiness} />
  </View>;
}

