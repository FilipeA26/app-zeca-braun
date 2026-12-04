import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useBusiness } from '@/src/components/BusinessContext';
import { Button, Notice, Section, c, maskPhone, ui } from '@/src/components/ui';
import { PAYMENT_LABEL } from '@/src/data/units';
import { api, fullPhone } from '@/src/lib/api';
import { supabase } from '@/src/lib/supabase';
import type { Business, Membership, PaymentMethod, Unit, Weekday, WeekHours } from '@/src/lib/types';
import { loadUnits, type PanelUnit } from './Staff';
import { PhotoField } from './PhotoField';
import { Field, Option, QueryNotice, SaveNotice, layout, useQuery, useSave } from './shared';

const days = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const weekdays: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
const halfHour = /^([01]\d|2[0-3]):(00|30)$/;

export function Settings({ member }: { member: Membership }) {
  const { businessId: id, businessSlug } = member;
  const { business: currentBusiness, reload } = useBusiness();
  const load = useCallback(async () => {
    const [{ business }, units] = await Promise.all([api.loadBusiness(businessSlug), loadUnits(id)]);
    return { business, units };
  }, [id, businessSlug]);
  const query = useQuery(load);
  const save = useSave(id, query.refresh);
  const [selected, setSelected] = useState<string>();
  const unit = query.data?.units.find(item => item.id === selected) ?? query.data?.units[0];
  async function refreshImages() {
    await Promise.all([query.refresh(), currentBusiness.id === id ? reload() : undefined]);
  }

  return <Section title="Horários e dados">
    <QueryNotice error={query.error} refresh={query.refresh} />
    <SaveNotice error={save.error} saved={save.saved} />
    {!query.data && !query.error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando horários e dados" />}
    {query.data && <PhotoField businessId={id} url={query.data.business.logo} onSaved={refreshImages} />}
    {!!query.data?.units.length && <Text style={[ui.heading, { marginTop: 24 }]}>Unidades</Text>}
    {!!query.data?.units.length && <View style={layout.actions}>
      {query.data.units.map(item => <Option key={item.id} label={item.active ? item.name : item.name + ' · Inativa'} selected={item.id === unit?.id}
        disabled={save.busy} onPress={() => { save.reset(); setSelected(item.id); }} />)}
    </View>}
    {unit && <PhotoField key={unit.id} businessId={id} unitId={unit.id} url={unit.photo_url} onSaved={refreshImages} />}
    {unit && <UnitForm key={JSON.stringify([unit.id, unit.address, unit.district, unit.city, unit.phone, unit.payments])}
      unit={unit} busy={save.busy} submit={fields => void save.save(async () => {
        const { error } = await supabase.from('units').update(fields).eq('business_id', id).eq('id', unit.id).select('id').single();
        if (error) throw new Error(error.message);
      })} />}
    {unit && <HoursForm key={unit.id + JSON.stringify(unit.hours)} unit={unit} busy={save.busy}
      submit={hours => void save.save(() => api.saveUnit(unit.id, { hours }))} />}
    {query.data && !unit && <Text style={ui.subtitle}>Nenhuma unidade cadastrada.</Text>}
    {query.data && <BusinessForm key={JSON.stringify([query.data.business.id, query.data.business.name, query.data.business.about, query.data.business.whatsapp, query.data.business.instagram])}
      business={query.data.business} busy={save.busy}
      submit={patch => void save.save(() => api.saveBusiness(id, patch))} />}
  </Section>;
}

type UnitFields = { address: string; district: string; city: string; phone: string | null; payments: PaymentMethod[] };
const paymentMethods = Object.keys(PAYMENT_LABEL) as PaymentMethod[];

function UnitForm({ unit, busy, submit }: { unit: PanelUnit; busy: boolean; submit: (fields: UnitFields) => void }) {
  const [fields, setFields] = useState({ address: unit.address, district: unit.district, city: unit.city,
    phone: maskPhone(unit.phone.replace(/^55(?=\d{10,11}$)/, '')), payments: unit.payments ?? [] });
  const [error, setError] = useState('');
  return <View style={layout.divider}>
    <Text style={ui.heading}>Dados da unidade</Text>
    <Field label="Endereço" value={fields.address} onChangeText={address => setFields({ ...fields, address })} editable={!busy} />
    <Field label="Bairro" value={fields.district} onChangeText={district => setFields({ ...fields, district })} editable={!busy} />
    <Field label="Cidade" value={fields.city} onChangeText={city => setFields({ ...fields, city })} editable={!busy} />
    <Field label="Telefone da unidade com DDD" value={fields.phone} onChangeText={phone => setFields({ ...fields, phone: maskPhone(phone) })}
      keyboardType="phone-pad" editable={!busy} />
    <Text style={ui.label}>Formas de pagamento</Text>
    <View style={layout.actions}>
      {paymentMethods.map(method => {
        const selected = fields.payments.includes(method);
        return <Option key={method} label={PAYMENT_LABEL[method]} selected={selected} disabled={busy}
          onPress={() => setFields({ ...fields, payments: selected ? fields.payments.filter(item => item !== method) : [...fields.payments, method] })} />;
      })}
    </View>
    {!!error && <Notice text={error} />}
    <Button label="Salvar dados da unidade" disabled={busy} onPress={() => {
      const { address, district, city, payments } = fields;
      const phone = fullPhone(fields.phone);
      if (address.trim().length < 3 || city.trim().length < 2) return setError('Informe o endereço e a cidade da unidade.');
      if (phone && !/^55\d{10,11}$/.test(phone)) return setError('Confira o telefone com DDD.');
      setError('');
      submit({ address: address.trim(), district: district.trim(), city: city.trim(), phone: phone || null, payments });
    }} />
  </View>;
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

