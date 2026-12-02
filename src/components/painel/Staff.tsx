import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useAuth } from '@/src/components/AuthContext';
import { Button, Notice, Section, c, maskPhone, ui } from '@/src/components/ui';
import { api, fullPhone } from '@/src/lib/api';
import { supabase } from '@/src/lib/supabase';
import type { Unit } from '@/src/lib/types';
import { Field, Option, QueryNotice, SaveNotice, layout, useQuery, useSave } from './shared';

export async function loadUnits(id: string): Promise<(Pick<Unit, 'id' | 'name' | 'hours'> & { active: boolean })[]> {
  const { data, error } = await supabase.from('units').select('id, name, hours, active').eq('business_id', id).order('position');
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function Staff({ id }: { id: string }) {
  const { profile } = useAuth();
  const load = useCallback(async () => {
    const [staff, units] = await Promise.all([api.allStaff(id), loadUnits(id)]);
    return { staff, units };
  }, [id]);
  const query = useQuery(load);
  const save = useSave(id, query.refresh);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [link, setLink] = useState<string>();
  const [phone, setPhone] = useState('');
  const [validation, setValidation] = useState('');
  const units = query.data?.units.filter(item => item.active) ?? [];
  const unitId = unit || units[0]?.id;

  function clear() {
    setEditing(false);
    setLink(undefined);
    setValidation('');
    save.reset();
  }

  function create() {
    if (!name.trim() || !unitId) return setValidation('Informe o nome e selecione uma unidade.');
    setValidation('');
    void save.save(() => api.saveStaff(id, { name: name.trim(), unitId }), clear);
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
    {!editing && !link && query.data && <Button label="Adicionar profissional" disabled={save.busy || !units.length}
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
      {link === row.id && <>
        <Field label="Celular da conta com DDD" value={phone} onChangeText={value => setPhone(maskPhone(value))} keyboardType="phone-pad" autoComplete="tel-national" editable={!save.busy} />
        {!!validation && <Notice text={validation} />}
        <View style={layout.actions}>
          <Option label="Vincular conta" disabled={save.busy} onPress={() => connect(row.id)} />
          <Option label="Cancelar" disabled={save.busy} onPress={clear} />
        </View>
      </>}
      {!editing && !link && <View style={layout.actions}>
        <Option label={row.active ? 'Desativar' : 'Ativar'} disabled={save.busy} onPress={() => void save.save(() => api.saveStaff(id, { ...row, active: !row.active }))} />
        {!row.linked && <Option label="Ligar à conta" disabled={save.busy} onPress={() => { clear(); setPhone(''); setLink(row.id); }} />}
      </View>}
    </View>)}
  </Section>;
}

