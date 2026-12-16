import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useAuth } from '@/src/components/AuthContext';
import { Button, Notice, Section, c, maskPhone, ui } from '@/src/components/ui';
import { api, fullPhone } from '@/src/lib/api';
import { supabase } from '@/src/lib/supabase';
import { decimal, percent } from '@/src/components/gestao/data';
import type { Unit } from '@/src/lib/types';
import { Field, Option, QueryNotice, SaveNotice, layout, useQuery, useSave } from './shared';

export type PanelUnit = Pick<Unit, 'id' | 'name' | 'hours' | 'address' | 'district' | 'city' | 'phone' | 'payments'>
  & { active: boolean; photo_url: string | null };

export async function loadUnits(id: string): Promise<PanelUnit[]> {
  const { data, error } = await supabase.from('units').select('id, name, hours, active, address, district, city, phone, payments, photo_url')
    .eq('business_id', id).order('position');
  if (error) throw new Error(error.message);
  return (data ?? []).map(unit => ({ ...unit, phone: unit.phone ?? '' }));
}

export function Staff({ id }: { id: string }) {
  const { profile } = useAuth();
  const load = useCallback(async () => {
    const [staff, units, catalog, off] = await Promise.all([
      api.allStaff(id), loadUnits(id), api.allServices(id),
      supabase.from('staff_service_off').select('staff_id,service_id').eq('business_id', id),
    ]);
    if (off.error) throw new Error(off.error.message);
    const services = catalog.filter(service => service.active);
    return { units, services, staff: staff.map(person => ({
      ...person, excluded: services.filter(service => off.data.some(entry =>
        entry.staff_id === person.id && entry.service_id === service.id)).map(service => service.id),
    })) };
  }, [id]);
  const query = useQuery(load);
  const save = useSave(id, query.refresh);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [link, setLink] = useState<string>();
  const [commission, setCommission] = useState<{ id: string; service: string; product: string }>();
  const [phone, setPhone] = useState('');
  const [validation, setValidation] = useState('');
  const units = query.data?.units.filter(item => item.active) ?? [];
  const unitId = unit || units[0]?.id;

  const [skills, setSkills] = useState<{ staffId: string; off: string[] }>();
  const services = query.data?.services ?? [];

  function saveSkills() {
    if (!skills) return;
    const { staffId, off } = skills;
    void save.save(async () => {
      const enabled = services.filter(service => !off.includes(service.id)).map(service => service.id);
      try {
        if (off.length) {
          const { error } = await supabase.from('staff_service_off').upsert(
            off.map(service_id => ({ business_id: id, staff_id: staffId, service_id })),
            { onConflict: 'staff_id,service_id', ignoreDuplicates: true });
          if (error) throw new Error(error.message);
        }
        if (enabled.length) {
          const { error } = await supabase.from('staff_service_off').delete()
            .eq('business_id', id).eq('staff_id', staffId).in('service_id', enabled);
          if (error) throw new Error(error.message);
        }
      } catch (error) {
        await query.refresh();
        throw error;
      }
    }, clear);
  }

  function clear() {
    setSkills(undefined);
    setEditing(false);
    setLink(undefined);
    setCommission(undefined);
    setValidation('');
    save.reset();
  }

  function create() {
    if (!name.trim() || !unitId) return setValidation('Informe o nome e selecione uma unidade.');
    setValidation('');
    void save.save(() => api.saveStaff(id, { name: name.trim(), unitId }), clear);
  }

  function saveCommission() {
    if (!commission) return;
    const service = decimal(commission.service), product = decimal(commission.product);
    if (!Number.isFinite(service) || !Number.isFinite(product) || service > 100 || product > 100) {
      setValidation('Informe percentuais entre 0 e 100%.'); return;
    }
    setValidation('');
    void save.save(async () => {
      const { error } = await supabase.from('staff').update({
        commission_service_pct: service, commission_product_pct: product,
      }).eq('id', commission.id).eq('business_id', id).select('id').single();
      if (error) throw new Error(error.message);
    }, clear);
  }

  function connect(staffId: string) {
    const number = fullPhone(phone);
    if (!/^55\d{10,11}$/.test(number)) return setValidation('Confira o celular com DDD.');
    if (number === profile?.phone) return setValidation('Use o celular da pessoa que fará parte da equipe.');
    setValidation('');
    void save.save(() => api.addMember(id, number, staffId), clear);
  }

  return <Section title="Equipe">
    <QueryNotice error={query.error} refresh={query.refresh} />
    <SaveNotice error={save.error} saved={save.saved} />
    {!query.data && !query.error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando equipe" />}
    {query.data && !query.data.staff.length && <Text style={ui.subtitle}>Nenhum profissional cadastrado.</Text>}
    {!skills && !editing && !link && !commission && query.data && <Button label="Adicionar profissional" disabled={save.busy || !units.length}
      onPress={() => { clear(); setName(''); setUnit(''); setEditing(true); }} />}
    {query.data && !units.length && <Text style={ui.detail}>É preciso ter uma unidade ativa para adicionar um profissional.</Text>}
    {editing && <View style={layout.divider}>
      <Field label="Nome do profissional" value={name} onChangeText={setName} maxLength={60} editable={!save.busy} />
      <Text style={ui.label}>Unidade</Text>
      <View style={layout.actions}>
        {units.map(item => <Option key={item.id} label={item.name} selected={unitId === item.id} disabled={save.busy} onPress={() => setUnit(item.id)} />)}
      </View>
      {!!validation && <Notice text={validation} />}
      <View style={layout.group}>
        <Button label="Salvar profissional" disabled={save.busy} onPress={create} />
        <Button label="Cancelar" disabled={save.busy} onPress={clear} secondary />
      </View>
    </View>}
    {query.data?.staff.map(row => <View key={row.id} style={layout.divider}>
      <Text style={ui.rowTitle}>{row.name}</Text>
      <Text style={ui.detail}>{[query.data?.units.find(item => item.id === row.unitId)?.name, row.active ? 'Ativo' : 'Inativo', row.linked ? 'Conta vinculada' : 'Sem conta vinculada'].filter(Boolean).join(' · ')}</Text>
      <Text style={ui.detail}>Serviços {percent(row.serviceCommission)} · Produtos {percent(row.productCommission)}</Text>
      <Text style={ui.detail}>{!services.length ? 'Sem serviços ativos' : row.excluded.length
        ? 'Faz ' + (services.length - row.excluded.length) + ' de ' + services.length : 'Faz todos'}</Text>
      {skills?.staffId === row.id && <View style={layout.group}>
        <Text style={ui.rowTitle}>Serviços que faz</Text>
        <View style={layout.actions}>
          <Option label="Todos" disabled={save.busy} onPress={() => setSkills({ ...skills, off: [] })} />
          <Option label="Nenhum" disabled={save.busy} onPress={() => setSkills({ ...skills, off: services.map(item => item.id) })} />
        </View>
        <View style={layout.actions}>
          {services.map(item => {
            const checked = !skills.off.includes(item.id);
            return <Option key={item.id} label={item.name} selected={checked} disabled={save.busy}
              onPress={() => setSkills({ ...skills, off: checked ? [...skills.off, item.id] : skills.off.filter(key => key !== item.id) })} />;
          })}
        </View>
        <Button label="Salvar serviços" disabled={save.busy} onPress={saveSkills} />
        <Option label="Cancelar" disabled={save.busy} onPress={clear} />
      </View>}
      {commission?.id === row.id && <View style={layout.group}>
        <Field label="Comissão em serviços (%)" value={commission.service} onChangeText={service => setCommission({ ...commission, service })} keyboardType="decimal-pad" editable={!save.busy} />
        <Field label="Comissão em produtos (%)" value={commission.product} onChangeText={product => setCommission({ ...commission, product })} keyboardType="decimal-pad" editable={!save.busy} />
        {!!validation && <Notice text={validation} />}
        <View style={layout.actions}>
          <Option label="Salvar comissões" onPress={saveCommission} disabled={save.busy} />
          <Option label="Cancelar" onPress={clear} disabled={save.busy} />
        </View>
      </View>}
      {link === row.id && <>
        <Field label="Celular da conta com DDD" value={phone} onChangeText={value => setPhone(maskPhone(value))} keyboardType="phone-pad" autoComplete="tel-national" editable={!save.busy} />
        {!!validation && <Notice text={validation} />}
        <View style={layout.actions}>
          <Option label="Vincular conta" disabled={save.busy} onPress={() => connect(row.id)} />
          <Option label="Cancelar" disabled={save.busy} onPress={clear} />
        </View>
      </>}
      {!skills && !editing && !link && !commission && <View style={layout.actions}>
        <Option label="Serviços que faz" accessibilityLabel={'Serviços que faz · ' + row.name} disabled={save.busy || !services.length}
          onPress={() => { clear(); setSkills({ staffId: row.id, off: row.excluded }); }} />
        <Option label="Comissões" accessibilityLabel={'Comissões de ' + row.name} disabled={save.busy}
          onPress={() => { clear(); setCommission({ id: row.id, service: String(row.serviceCommission), product: String(row.productCommission) }); }} />
        <Option label={row.active ? 'Desativar' : 'Ativar'} disabled={save.busy} onPress={() => void save.save(() => api.saveStaff(id, { ...row, active: !row.active }))} />
        {!row.linked && <Option label="Ligar à conta" disabled={save.busy} onPress={() => { clear(); setPhone(''); setLink(row.id); }} />}
      </View>}
    </View>)}
  </Section>;
}

