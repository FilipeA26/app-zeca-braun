import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Row, dateLabel, timeLabel, openUrl, c, ui } from '@/src/components/ui';
import { Field, Option, layout, useQuery } from '@/src/components/painel/shared';
import { telUrl, whatsappUrl } from '@/src/lib/links';
import { localDateKey } from '@/src/lib/slots';
import { dateShift, displayDate, management, money, normalize, todayKey, type Customer } from './data';
import { Empty, Menu, Resource, styles } from './shared';

const visitDate = (value: string | null) => value ? displayDate(value.length === 10 ? value : localDateKey(new Date(value))) : '—';
function visitServices(value: string | null) {
  if (!value) return 'Atendimento';
  if (value.startsWith('{"') && value.endsWith('"}')) return value.slice(2, -2).split('","').join(' + ');
  return value;
}
const visitsLabel = (customer: Customer) => customer.visits + (Number(customer.visits) === 1 ? ' visita' : ' visitas');
const absencesLabel = (customer: Customer) => customer.no_shows + (Number(customer.no_shows) === 1 ? ' falta' : ' faltas');
const birthdays = ['Hoje', 'Este mês'] as const;
const campaigns = ['Inativos', 'Aniversariantes'] as const;
const status: Record<string, string> = { confirmed: 'Confirmado', done: 'Finalizado', no_show: 'Ausente', cancelled: 'Cancelado' };

function Contact({ customer, message, call }: { customer: Customer; message: string; call?: boolean }) {
  if (!customer.phone) return <Empty>Sem telefone cadastrado.</Empty>;
  const phone = customer.phone;
  return <View style={styles.split}>
    <Option label="WhatsApp" accessibilityLabel={'WhatsApp de ' + customer.name} onPress={() => openUrl(whatsappUrl(phone, message))} />
    {call && <Option label="Ligar" accessibilityLabel={'Ligar para ' + customer.name} onPress={() => openUrl(telUrl(phone))} />}
  </View>;
}

export function Clientes({ id }: { id: string }) {
  const query = useQuery(useCallback(() => management.customers(id), [id]));
  const [term, setTerm] = useState('');
  const [selected, setSelected] = useState<Customer>();
  if (selected) return <History id={id} customer={selected} back={() => setSelected(undefined)} />;
  return <View style={styles.section}>
    <Text accessibilityRole="header" style={styles.heading}>Clientes</Text>
    <Field label="Buscar por nome ou celular" value={term} onChangeText={setTerm} />
    <Resource query={query}>{items => {
      const digits = term.replace(/\D/g, '');
      const found = items.filter(item => normalize(item.name).includes(normalize(term)) || (!!digits && item.phone?.replace(/\D/g, '').includes(digits)));
      return found.length ? found.map(item => <Row key={item.customer_id} title={item.name}
        detail={`${visitsLabel(item)} · ${absencesLabel(item)} · ${money(Number(item.spent))}\nÚltima: ${visitDate(item.last_visit)} · Próxima: ${visitDate(item.next_visit)} · Aniversário: ${item.birthdate ? displayDate(item.birthdate).slice(0, 5) : '—'}`}
        onPress={() => setSelected(item)} />)
        : <Empty>{term ? 'Nenhum cliente encontrado.' : 'Os clientes aparecem aqui depois de agendar.'}</Empty>;
    }}</Resource>
  </View>;
}

function History({ id, customer, back }: { id: string; customer: Customer; back: () => void }) {
  const query = useQuery(useCallback(() => management.visits(id, customer.customer_id), [id, customer.customer_id]));
  return <View style={styles.section}>
    <View style={{ alignSelf: 'flex-start' }}><Option label="Voltar aos clientes" onPress={back} /></View>
    <Text accessibilityRole="header" style={styles.heading}>{customer.name}</Text>
    <Text style={ui.detail}>{visitsLabel(customer)} · {absencesLabel(customer)} · {money(Number(customer.spent))} em atendimentos</Text>
    <Text style={ui.detail}>Última visita: {visitDate(customer.last_visit)} · Próxima: {visitDate(customer.next_visit)}</Text>
    {!!customer.birthdate && <Text style={ui.detail}>Aniversário: {displayDate(customer.birthdate).slice(0, 5)}</Text>}
    <Contact customer={customer} message={`Olá, ${customer.name.split(' ')[0]}!`} call />
    <Text accessibilityRole="header" style={styles.heading}>Histórico de atendimentos</Text>
    <Resource query={query}>{items => items.length ? items.map(item => <View style={layout.divider} key={item.id}>
      <View style={styles.row}>
        <Text style={[ui.rowTitle, { flex: 1 }]}>{visitServices(item.service_names)}</Text>
        <Text style={styles.figure}>{item.orders?.status === 'paid' ? money(Number(item.orders.total)) : item.price == null ? 'Consultar' : money(Number(item.price))}</Text>
      </View>
      <Text style={[ui.detail, item.status === 'no_show' && { color: c.danger }]}>{dateLabel(localDateKey(new Date(item.starts_at)))} às {timeLabel(item.starts_at)} · {status[item.status] ?? item.status}</Text>
    </View>) : <Empty>Nenhum atendimento registrado.</Empty>}</Resource>
  </View>;
}

export function Marketing({ id }: { id: string }) {
  const query = useQuery(useCallback(() => management.customers(id), [id]));
  const [campaign, setCampaign] = useState<(typeof campaigns)[number]>('Inativos');
  const [days, setDays] = useState(30);
  const [when, setWhen] = useState<(typeof birthdays)[number]>('Hoje');
  const today = todayKey();
  const cutoff = dateShift(today, -days);

  return <View style={styles.section}>
    <Menu items={campaigns} value={campaign} change={setCampaign} compact />
    {campaign === 'Inativos' ? <>
      <Text accessibilityRole="header" style={styles.heading}>Clientes inativos</Text>
      <View style={styles.split}>{[15, 30, 60, 90].map(value => <Option key={value} label={value + ' dias'} selected={days === value} onPress={() => setDays(value)} />)}</View>
      <Empty>Clientes sem retorno desde {displayDate(cutoff)} e sem horário futuro.</Empty>
    </> : <>
      <Text accessibilityRole="header" style={styles.heading}>Aniversariantes</Text>
      <View style={styles.split}>{birthdays.map(value => <Option key={value} label={value} selected={when === value} onPress={() => setWhen(value)} />)}</View>
    </>}
    <Resource query={query}>{items => {
      const filtered = items.filter(item => campaign === 'Inativos'
        ? !!item.last_visit && !item.next_visit && (item.last_visit.length === 10 ? item.last_visit : localDateKey(new Date(item.last_visit))) <= cutoff
        : item.birthdate?.slice(5, when === 'Hoje' ? 10 : 7) === today.slice(5, when === 'Hoje' ? 10 : 7));
      return filtered.length ? filtered.map(item => <View key={item.customer_id} style={layout.divider}>
        <Text style={ui.rowTitle}>{item.name}</Text>
        <Text style={ui.detail}>{campaign === 'Inativos' ? 'Última visita em ' + visitDate(item.last_visit) : 'Aniversário em ' + displayDate(item.birthdate!).slice(0, 5)}</Text>
        <Contact customer={item} message={campaign === 'Inativos'
          ? `Olá, ${item.name.split(' ')[0]}! Tudo bem? Faz um tempo desde a sua última visita. Se quiser voltar, podemos ajudar a encontrar um horário.`
          : `Olá, ${item.name.split(' ')[0]}! Feliz aniversário! Desejamos um ótimo dia e um novo ano cheio de bons momentos.`} />
      </View>) : <Empty>{campaign === 'Inativos' ? 'Nenhum cliente inativo nessa faixa.' : 'Nenhum aniversário nesse período.'}</Empty>;
    }}</Resource>
  </View>;
}
