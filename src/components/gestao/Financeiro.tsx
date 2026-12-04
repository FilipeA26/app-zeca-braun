import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Notice, c, ui } from '@/src/components/ui';
import { Field, Option, SaveNotice, layout, useQuery, useSave } from '@/src/components/painel/shared';
import { localDateKey } from '@/src/lib/slots';
import { cents, commissions } from './analytics';
import { dateInput, decimal, displayDate, management, money, parseDate, periodBounds, todayKey, type Expense, type Payout, type Period } from './data';
import { Empty, Resource, styles, useOrderRefresh } from './shared';

const prices = (value: number) => money(value / 100);
const amountSum = (list: Payout[]) => list.reduce((sum, item) => sum + cents(item.amount), 0);

export function Comissoes({ id, range }: { id: string; range: Period }) {
  const query = useQuery(useCallback(async () => {
    const [staff, sales, payouts] = await Promise.all([
      management.staff(id), management.sales(id, range, true), management.payouts(id, range),
    ]);
    const from = Date.parse(periodBounds(range).start);
    return {
      staff, earned: commissions(sales), earnedInPeriod: commissions(sales.filter(order => Date.parse(order.closed_at) >= from)),
      payouts, payoutsInPeriod: payouts.filter(item => Date.parse(item.created_at) >= from),
    };
  }, [id, range]));
  useOrderRefresh(id, query.refresh);
  const save = useSave(id, query.refresh);
  const [draft, setDraft] = useState<{ staff: string; kind: Payout['kind'] }>();
  const [history, setHistory] = useState<string>();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  function prepare(staff: string, kind: Payout['kind']) {
    save.reset(); setError(''); setAmount(''); setNote(''); setDraft({ staff, kind });
  }
  function submit() {
    if (!draft) return;
    const value = decimal(amount);
    if (!Number.isFinite(value) || value <= 0) { setError('Informe um valor maior que zero.'); return; }
    setError('');
    void save.save(() => management.payout(id, draft.staff, draft.kind, value, note.trim() || null), () => setDraft(undefined));
  }
  return <>
    <Text accessibilityRole="header" style={styles.heading}>Comissões</Text>
    <Text style={ui.detail}>Ganhos, vales e pagamentos no período. O saldo a pagar considera todo o histórico até {displayDate(range.end)}.</Text>
    <SaveNotice error={save.error} saved={save.saved} />
    <Resource query={query}>{data => data.staff.length ? data.staff.map(person => {
      const all = data.earned.get(person.id);
      const period = data.earnedInPeriod.get(person.id);
      const payments = data.payouts.filter(item => item.staff_id === person.id);
      const inPeriod = data.payoutsInPeriod.filter(item => item.staff_id === person.id);
      const balance = (all ? all.service + all.product + all.tip : 0) - amountSum(payments);
      return <View key={person.id} style={layout.divider}>
        <View style={styles.row}><Text style={[ui.rowTitle, { flex: 1 }]}>{person.name}</Text><Text style={styles.figure}>{prices(Math.max(0, balance))} a pagar</Text></View>
        <Text style={ui.detail}>Serviços {prices(period?.service ?? 0)} · Produtos {prices(period?.product ?? 0)} · Gorjetas {prices(period?.tip ?? 0)}</Text>
        <Text style={ui.detail}>Vales {prices(amountSum(inPeriod.filter(item => item.kind === 'vale')))} · Pagas {prices(amountSum(inPeriod.filter(item => item.kind === 'pagamento')))}</Text>
        {balance < 0 && <Text style={ui.detail}>Adiantamento de {prices(-balance)}</Text>}
        {!draft && <View style={styles.split}>
          <Option label="Lançar vale" accessibilityLabel={'Lançar vale para ' + person.name} onPress={() => prepare(person.id, 'vale')} disabled={save.busy} />
          <Option label="Registrar pagamento" accessibilityLabel={'Registrar pagamento de ' + person.name} onPress={() => prepare(person.id, 'pagamento')} disabled={save.busy} />
          {!!inPeriod.length && <Option label={history === person.id ? 'Ocultar histórico' : 'Ver histórico'} onPress={() => setHistory(history === person.id ? undefined : person.id)} />}
        </View>}
        {history === person.id && inPeriod.map(item => <Text style={ui.detail} key={item.id}>{displayDate(localDateKey(new Date(item.created_at)))} · {item.kind === 'vale' ? 'Vale' : 'Pagamento'} · {money(Number(item.amount))}{item.note ? ' · ' + item.note : ''}</Text>)}
        {draft?.staff === person.id && <View style={styles.form}>
          <Text style={ui.rowTitle}>{draft.kind === 'vale' ? 'Novo vale' : 'Pagamento de comissão'}</Text>
          <Field label="Valor (R$)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" editable={!save.busy} />
          <Field label="Observação opcional" value={note} onChangeText={setNote} maxLength={160} editable={!save.busy} />
          {!!error && <Notice text={error} />}
          <View style={styles.split}><Option label="Confirmar lançamento" onPress={submit} disabled={save.busy} /><Option label="Cancelar" onPress={() => setDraft(undefined)} disabled={save.busy} /></View>
        </View>}
      </View>;
    }) : <Empty>Nenhum profissional cadastrado.</Empty>}</Resource>
  </>;
}

type ExpenseDraft = { description: string; category: string; supplier: string; amount: string; due: string };
const newExpense = (): ExpenseDraft => ({ description: '', category: '', supplier: '', amount: '', due: displayDate(todayKey()) });

export function Contas({ id, range }: { id: string; range: Period }) {
  const query = useQuery(useCallback(async () => {
    const [expenses, methods] = await Promise.all([management.expenses(id, range), management.methods(id)]);
    return { expenses, methods: methods.filter(item => item.active) };
  }, [id, range]));
  const save = useSave(id, query.refresh);
  const [draft, setDraft] = useState<ExpenseDraft>();
  const [paying, setPaying] = useState<Expense>();
  const [method, setMethod] = useState<string>();
  const [error, setError] = useState('');
  const today = todayKey();

  function submit() {
    if (!draft) return;
    const amount = decimal(draft.amount), due = parseDate(draft.due);
    if (!draft.description.trim() || !Number.isFinite(amount) || amount <= 0 || !due || due < '1900-01-01') {
      setError('Informe descrição, valor maior que zero e vencimento válido.'); return;
    }
    setError('');
    void save.save(() => management.expense(id, {
      description: draft.description.trim(), amount, due_date: due, category: draft.category.trim() || null, supplier: draft.supplier.trim() || null,
    }), () => setDraft(undefined));
  }

  return <>
    <Text accessibilityRole="header" style={styles.heading}>Contas a pagar</Text>
    <Text style={ui.detail}>Vencimentos e pagamentos do período, com as contas vencidas ainda em aberto.</Text>
    <SaveNotice error={save.error} saved={save.saved} />
    {!draft && !paying && <Button label="Nova conta" onPress={() => { save.reset(); setError(''); setDraft(newExpense()); }} />}
    {draft && <View style={styles.form}>
      <Field label="Descrição" value={draft.description} onChangeText={description => setDraft({ ...draft, description })} maxLength={120} editable={!save.busy} />
      <View style={styles.split}>
        <View style={styles.field}><Field label="Categoria opcional" value={draft.category} onChangeText={category => setDraft({ ...draft, category })} maxLength={60} editable={!save.busy} /></View>
        <View style={styles.field}><Field label="Fornecedor opcional" value={draft.supplier} onChangeText={supplier => setDraft({ ...draft, supplier })} maxLength={80} editable={!save.busy} /></View>
        <View style={styles.field}><Field label="Valor (R$)" value={draft.amount} onChangeText={amount => setDraft({ ...draft, amount })} keyboardType="decimal-pad" editable={!save.busy} /></View>
        <View style={styles.field}><Field label="Vencimento" placeholder="DD/MM/AAAA" value={draft.due} onChangeText={value => setDraft({ ...draft, due: dateInput(value) })} keyboardType="number-pad" editable={!save.busy} /></View>
      </View>
      {!!error && <Notice text={error} />}
      <View style={styles.split}><Option label="Salvar conta" disabled={save.busy} onPress={submit} /><Option label="Cancelar" disabled={save.busy} onPress={() => setDraft(undefined)} /></View>
    </View>}
    <Resource query={query}>{data => data.expenses.length ? data.expenses.map(item => {
      const overdue = !item.paid_at && item.due_date < today;
      return <View key={item.id} style={layout.divider}>
        <View style={styles.row}><Text style={[ui.rowTitle, { flex: 1 }]}>{item.description}</Text><Text style={styles.figure}>{money(Number(item.amount))}</Text></View>
        <Text style={ui.detail}>{[item.category, item.supplier, 'Vencimento ' + displayDate(item.due_date)].filter(Boolean).join(' · ')}</Text>
        <Text style={[ui.detail, overdue && { color: c.danger }]}>{item.paid_at
          ? 'Paga em ' + displayDate(localDateKey(new Date(item.paid_at))) + (item.method_name ? ' · ' + item.method_name : '')
          : overdue ? 'Vencida' : 'Em aberto'}</Text>
        {!item.paid_at && !paying && !draft && <View style={{ alignSelf: 'flex-start' }}>
          <Option label="Marcar paga" accessibilityLabel={'Marcar paga: ' + item.description} onPress={() => {
            save.reset(); setMethod(undefined); setPaying(item);
          }} disabled={save.busy} />
        </View>}
        {paying?.id === item.id && <View style={styles.form}>
          {!!data.methods.length && <>
            <Text style={ui.detail}>Método de pagamento opcional</Text>
            <View style={styles.split}>{data.methods.map(option => <Option key={option.id} label={option.name} selected={method === option.name}
              onPress={() => setMethod(current => current === option.name ? undefined : option.name)} disabled={save.busy} />)}</View>
          </>}
          <View style={styles.split}>
            <Option label="Confirmar pagamento" onPress={() => void save.save(() => management.pay(id, item.id, method ?? null), () => setPaying(undefined))} disabled={save.busy} />
            <Option label="Cancelar" onPress={() => setPaying(undefined)} disabled={save.busy} />
          </View>
        </View>}
      </View>;
    }) : <Empty>Nenhuma conta no período.</Empty>}</Resource>
  </>;
}
