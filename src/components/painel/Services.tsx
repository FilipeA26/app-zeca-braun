import { useCallback, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { CATEGORY_LABEL } from '@/src/components/BusinessContext';
import { Button, Notice, Section, c, priceLabel, ui } from '@/src/components/ui';
import { api } from '@/src/lib/api';
import type { ServiceCategory } from '@/src/lib/types';
import { Field, Option, QueryNotice, SaveNotice, layout, useQuery, useSave } from './shared';

type ServiceRow = Awaited<ReturnType<typeof api.allServices>>[number];

export function Services({ id }: { id: string }) {
  const load = useCallback(() => api.allServices(id), [id]);
  const query = useQuery(load);
  const save = useSave(id, query.refresh);
  const [draft, setDraft] = useState<ServiceRow | 'new'>();
  return <Section title="Serviços">
    <QueryNotice error={query.error} refresh={query.refresh} />
    <SaveNotice error={save.error} saved={save.saved} />
    {!query.data && !query.error && <ActivityIndicator color={c.violet} accessibilityLabel="Carregando serviços" />}
    {query.data && !query.data.length && <Text style={ui.subtitle}>Nenhum serviço cadastrado.</Text>}
    {!draft && query.data && <Button label="Adicionar serviço" disabled={save.busy} onPress={() => { save.reset(); setDraft('new'); }} />}
    {draft && <ServiceForm row={draft === 'new' ? undefined : draft} busy={save.busy} close={() => { save.reset(); setDraft(undefined); }}
      submit={fields => void save.save(() => api.saveService(id, { ...(draft === 'new' ? {} : draft), ...fields }), () => setDraft(undefined))} />}
    {query.data?.map(row => <View key={row.id} style={layout.divider}>
      <Text style={ui.rowTitle}>{row.name}</Text>
      <Text style={ui.detail}>{row.durationMin} min · {priceLabel(row.price)} · {row.active ? 'Ativo' : 'Inativo'}</Text>
      {!!row.category && <Text style={ui.detail}>{CATEGORY_LABEL[row.category] ?? row.category}</Text>}
      {!draft && <View style={layout.actions}>
        <Option label="Editar" disabled={save.busy} onPress={() => { save.reset(); setDraft(row); }} />
        <Option label={row.active ? 'Desativar' : 'Ativar'} disabled={save.busy}
          onPress={() => void save.save(() => api.saveService(id, { ...row, active: !row.active }))} />
      </View>}
    </View>)}
  </Section>;
}

function ServiceForm({ row, submit, close, busy }: {
  row?: ServiceRow; busy: boolean; close: () => void;
  submit: (fields: { name: string; durationMin: number; price: number | null; category?: ServiceCategory }) => void;
}) {
  const [name, setName] = useState(row?.name ?? '');
  const [duration, setDuration] = useState(row ? String(row.durationMin) : '');
  const [price, setPrice] = useState(row?.price != null ? String(row.price).replace('.', ',') : '');
  const [category, setCategory] = useState(row?.category ?? '');
  const [showCategories, setShowCategories] = useState(false);
  const [error, setError] = useState('');

  function submitForm() {
    const durationMin = Number(duration);
    const amount = price.trim();
    const value = amount ? Number(amount.replace(',', '.')) : null;
    if (name.trim().length < 2) return setError('Informe o nome do serviço.');
    if (!/^\d+$/.test(duration) || durationMin < 5 || durationMin > 600) return setError('Informe uma duração de 5 a 600 minutos.');
    if (value !== null && (!/^\d{1,8}([.,]\d{1,2})?$/.test(amount) || value > 99999999.99)) return setError('Informe um preço válido com até duas casas decimais.');
    setError('');
    submit({ name: name.trim(), durationMin, price: value, category: category ? category as ServiceCategory : undefined });
  }

  return <View style={layout.divider}>
    <Text style={ui.heading}>{row ? 'Editar serviço' : 'Novo serviço'}</Text>
    <Field label="Nome" value={name} onChangeText={setName} maxLength={80} editable={!busy} />
    <Field label="Duração em minutos" value={duration} onChangeText={setDuration} keyboardType="number-pad" maxLength={3} editable={!busy} />
    <Field label="Preço em reais" placeholder="Consultar" value={price} onChangeText={setPrice} keyboardType="decimal-pad" editable={!busy} />
    <Text style={ui.label}>Categoria</Text>
    <Option label={category ? CATEGORY_LABEL[category] ?? category : 'Sem categoria'} selected={showCategories} disabled={busy} onPress={() => setShowCategories(!showCategories)} />
    {showCategories && <View style={layout.actions}>
      {[['', 'Sem categoria'], ...Object.entries(CATEGORY_LABEL)].map(([key, label]) => <Option key={key} label={label}
        selected={category === key} disabled={busy} onPress={() => { setCategory(key as ServiceCategory | ''); setShowCategories(false); }} />)}
    </View>}
    {!!error && <Notice text={error} />}
    <View style={layout.group}>
      <Button label={busy ? 'Salvando…' : 'Salvar serviço'} disabled={busy} onPress={submitForm} />
      <Button label="Cancelar edição" disabled={busy} onPress={close} secondary />
    </View>
  </View>;
}

