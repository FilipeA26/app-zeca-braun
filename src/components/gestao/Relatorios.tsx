import { useCallback, useState } from 'react';
import { Platform, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, Notice, c, ui } from '@/src/components/ui';
import { Field, Option, layout, useQuery } from '@/src/components/painel/shared';
import { theme } from '@/src/theme';
import { cents, heatmap, periodFor, salesLines, salesSummary, type SalesLine } from './analytics';
import { dateInput, displayDate, management, money, parseDate, percent, periodBounds, type Period } from './data';
import { Contas, Comissoes } from './Financeiro';
import { Empty, Menu, Resource, styles, useOrderRefresh } from './shared';

const reports = ['Dashboard', 'Vendas por item', 'Comissões', 'Contas a pagar', 'Mapa de calor'] as const;
const prices = (value: number) => money(value / 100);
const datePresets = [{ name: 'Hoje', days: 1 }, { name: 'Últimos 7 dias', days: 7 }, { name: 'Este mês', days: 0 }];

export function Relatorios({ id }: { id: string }) {
  const [report, setReport] = useState<(typeof reports)[number]>('Dashboard');
  const [range, setRange] = useState(() => periodFor(0));
  const [preset, setPreset] = useState<number | undefined>(0);
  const [editing, setEditing] = useState(false);
  const [chooser, setChooser] = useState<'report' | 'period'>();
  const wide = useWindowDimensions().width >= 980;
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useState('');

  function apply() {
    const start = parseDate(from), end = parseDate(to);
    if (!start || !end || start > end || start < '1900-01-01' || end > '9999-12-30') { setError('Confira as datas. O fim deve ser igual ou posterior ao início.'); return; }
    setRange({ start, end });
    setPreset(undefined);
    setEditing(false);
    setChooser(undefined);
    setError('');
  }
  return <View style={styles.section}>
    {wide && <Menu items={reports} value={report} change={setReport} />}
    <View style={styles.split}>
      {!wide && <Option label={report} accessibilityLabel={'Relatório: ' + report} selected={chooser === 'report'}
        onPress={() => setChooser(value => value === 'report' ? undefined : 'report')} />}
      <Option label={'Período · ' + (datePresets.find(item => item.days === preset)?.name ?? 'Personalizado')} selected={chooser === 'period'}
        onPress={() => { setEditing(false); setChooser(value => value === 'period' ? undefined : 'period'); }} />
    </View>
    {!wide && chooser === 'report' && <View style={styles.split}>
      {reports.map(item => <Option key={item} label={item} selected={item === report}
        onPress={() => { setReport(item); setEditing(false); setChooser(undefined); }} />)}
    </View>}
    {chooser === 'period' && <View style={styles.split}>
      {datePresets.map(item => <Option key={item.days} label={item.name} selected={item.days === preset} onPress={() => {
        setPreset(item.days); setRange(periodFor(item.days)); setEditing(false); setChooser(undefined);
      }} />)}
      <Option label="Escolher datas" selected={editing || preset === undefined} onPress={() => {
        setFrom(displayDate(range.start)); setTo(displayDate(range.end)); setError(''); setEditing(value => !value);
      }} />
    </View>}
    {editing && chooser === 'period' && <View style={styles.form}>
      <View style={styles.split}>
        <View style={styles.field}><Field label="De (DD/MM/AAAA)" value={from} onChangeText={text => setFrom(dateInput(text))} keyboardType="number-pad" /></View>
        <View style={styles.field}><Field label="Até (DD/MM/AAAA)" value={to} onChangeText={text => setTo(dateInput(text))} keyboardType="number-pad" /></View>
      </View>
      {!!error && <Notice text={error} />}
      <Option label="Aplicar período" onPress={apply} />
    </View>}
    <Text style={ui.detail}>{range.start === range.end ? displayDate(range.start) : displayDate(range.start) + ' a ' + displayDate(range.end)}</Text>
    <View key={report + range.start + range.end} style={styles.group}>
      {report === 'Dashboard' && <Dashboard id={id} range={range} />}
      {report === 'Vendas por item' && <Sales id={id} range={range} />}
      {report === 'Comissões' && <Comissoes id={id} range={range} />}
      {report === 'Contas a pagar' && <Contas id={id} range={range} />}
      {report === 'Mapa de calor' && <Heatmap id={id} range={range} />}
    </View>
  </View>;
}

function Dashboard({ id, range }: { id: string; range: Period }) {
  const query = useQuery(useCallback(async () => {
    const [sales, expenses, staff] = await Promise.all([management.sales(id, range), management.expenses(id, range), management.staff(id)]);
    const { start, end } = periodBounds(range);
    const costs = expenses.reduce((sum, item) => item.paid_at && Date.parse(item.paid_at) >= Date.parse(start) && Date.parse(item.paid_at) < Date.parse(end)
      ? sum + cents(item.amount) : sum, 0);
    return { sales, costs, staff: new Map(staff.map(person => [person.id, person.name])) };
  }, [id, range]));
  useOrderRefresh(id, query.refresh);
  const wide = useWindowDimensions().width >= 980;
  return <>
    <View style={styles.row}><Text accessibilityRole="header" style={styles.heading}>Dashboard</Text><Option label="Atualizar" onPress={query.refresh} /></View>
    <Resource query={query}>{data => {
      const summary = salesSummary(data.sales);
      const profit = summary.net - summary.commission - data.costs;
      const metrics = [
        ['Receita bruta', summary.gross], ['Taxas', summary.fees], ['Receita líquida', summary.net],
        ['Ticket médio', summary.average], ['Comissões e gorjetas', summary.commission], ['Despesas pagas', data.costs],
      ] as const;
      return <>
        <View style={s.totals}>
          <View style={s.lead}>
            <Text style={ui.detail}>Lucro líquido</Text>
            <Text style={[s.leadValue, profit < 0 && { color: c.danger }]}>{prices(profit)}</Text>
            <Text style={ui.detail}>{data.sales.length} {data.sales.length === 1 ? 'comanda paga' : 'comandas pagas'}</Text>
          </View>
          <View style={s.metrics}>
            {metrics.map(([label, amount]) => <View key={label} style={[s.metric, { width: wide ? '33.333%' : '50%' }]}>
              <Text style={ui.detail}>{label}</Text><Text style={s.metricValue}>{prices(amount)}</Text>
            </View>)}
          </View>
        </View>
        <View style={[s.breakdowns, wide && s.breakdownsWide]}>
          <Breakdown title="Vendas por método" values={[...summary.methods]} />
          <Breakdown title="Vendas por tipo" note="Valor dos itens antes de descontos e gorjetas." values={[...summary.types]} />
          <Breakdown title="Ranking de profissionais" note="Valor bruto dos itens atribuídos." values={[...summary.staff].map(([person, value]) => [data.staff.get(person) ?? 'Sem colaborador', value])} />
          <Breakdown title="Serviços mais vendidos" values={[...summary.services]} units />
        </View>
      </>;
    }}</Resource>
  </>;
}

function Breakdown({ title, note, values, units }: { title: string; note?: string; values: [string, number][]; units?: boolean }) {
  const sorted = values.slice().sort((a, b) => b[1] - a[1]);
  const max = sorted[0]?.[1] || 1;
  return <View style={s.breakdown}>
    <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
    {!!note && <Text style={ui.detail}>{note}</Text>}
    {!sorted.length && <Empty>Sem vendas no período.</Empty>}
    {sorted.map(([label, value], index) => <View key={label + index} style={{ gap: 6 }}>
      <View style={styles.row}><Text style={[ui.detail, { flex: 1 }]}>{label}</Text><Text style={styles.figure}>{units ? value + ' un.' : prices(value)}</Text></View>
      <View importantForAccessibility="no" aria-hidden style={s.barTrack}>
        <View style={[s.bar, { width: `${Math.min(100, Math.max(0, value * 100 / max))}%` }]} />
      </View>
    </View>)}
  </View>;
}

const kindLabel = { todos: 'Todos os tipos', servico: 'Serviços', produto: 'Produtos' } as const;

function Sales({ id, range }: { id: string; range: Period }) {
  const query = useQuery(useCallback(async () => {
    const [sales, people] = await Promise.all([management.sales(id, range), management.staff(id)]);
    return { sales, people };
  }, [id, range]));
  const [kind, setKind] = useState<keyof typeof kindLabel>('todos');
  const [staff, setStaff] = useState('');
  const [filter, setFilter] = useState(false);
  const [error, setError] = useState('');
  useOrderRefresh(id, query.refresh);
  const wide = useWindowDimensions().width >= 980;

  return <>
    <Text accessibilityRole="header" style={styles.heading}>Vendas por item</Text>
    <Resource query={query}>{data => {
      const summary = salesSummary(data.sales);
      const rows = salesLines(data.sales, kind, staff);
      const total = rows.reduce((sum, row) => sum + row.total, 0);
      return <>
        <Text style={ui.detail}>{data.sales.length} comandas · {prices(summary.subtotal)} em itens · {prices(summary.discounts)} em descontos · {prices(summary.tips)} em gorjetas</Text>
        <Text style={ui.detail}>{prices(summary.gross)} de receita bruta · {prices(summary.net)} após taxas</Text>
        <View style={styles.split}>
          {(Object.keys(kindLabel) as (keyof typeof kindLabel)[]).map(item => <Option key={item} label={kindLabel[item]} selected={kind === item} onPress={() => setKind(item)} />)}
          <Option label={data.people.find(person => person.id === staff)?.name ?? 'Filtrar colaborador'} selected={!!staff || filter} onPress={() => setFilter(value => !value)} />
        </View>
        {filter && <View style={styles.split}>
          <Option label="Todos os colaboradores" selected={!staff} onPress={() => { setStaff(''); setFilter(false); }} />
          {data.people.map(person => <Option key={person.id} label={person.name} selected={staff === person.id} onPress={() => { setStaff(person.id); setFilter(false); }} />)}
        </View>}
        <Text style={ui.detail}>Itens filtrados: {prices(total)} · valores antes de descontos e gorjetas.</Text>
        {rows.length ? <>
          {wide && <View style={[s.tableRow, s.tableHeader]}>
            {['Item', 'Tipo', 'Unidades', 'Preço médio', 'Total', '% filtrado'].map((label, i) => <Text key={label} style={[ui.detail, i === 0 ? s.itemName : s.cell]}>{label}</Text>)}
          </View>}
          {rows.map(row => {
            const avg = prices(Math.round(row.total / row.qty));
            const share = percent(total ? 100 * row.total / total : 0);
            return wide ? <View key={row.key} style={s.tableRow}>
              <Text style={[ui.rowTitle, s.itemName]}>{row.name}</Text>
              {[kindLabel[row.kind], String(row.qty), avg, prices(row.total), share].map((field, i) => <Text key={i} style={[ui.detail, s.cell]}>{field}</Text>)}
            </View> : <View key={row.key} style={layout.divider}>
              <View style={styles.row}><Text style={[ui.rowTitle, { flex: 1 }]}>{row.name}</Text><Text style={styles.figure}>{prices(row.total)}</Text></View>
              <Text style={ui.detail}>{kindLabel[row.kind]} · {row.qty} un. · média {avg} · {share} do total filtrado</Text>
            </View>;
          })}
          <Button label={Platform.OS === 'web' ? 'Exportar CSV' : 'Compartilhar CSV'} secondary onPress={() => {
            setError(''); void exportSales(rows, range, total).catch(() => setError('Não foi possível exportar o CSV.'));
          }} />
          {!!error && <Notice text={error} />}
        </> : <Empty>Nenhum item vendido com esses filtros.</Empty>}
      </>;
    }}</Resource>
  </>;
}

async function exportSales(rows: SalesLine[], range: Period, total: number) {
  const safe = (value: string) => '"' + (/^[\s]*[=+\-@]/.test(value) ? "'" + value : value).replace(/"/g, '""') + '"';
  const br = (value: number) => (value / 100).toFixed(2).replace('.', ',');
  const csv = ['Item;Tipo;Quantidade;Preço médio (R$);Total (R$);Percentual',
    ...rows.map(row => [safe(row.name), kindLabel[row.kind], row.qty, br(row.total / row.qty), br(row.total),
      (total ? 100 * row.total / total : 0).toFixed(2).replace('.', ',')].join(';')),
  ].join('\r\n');
  const filename = 'vendas-' + range.start + '-a-' + range.end + '.csv';
  if (Platform.OS !== 'web') { await Share.share({ title: filename, message: csv }); return; }
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
function Heatmap({ id, range }: { id: string; range: Period }) {
  const query = useQuery(useCallback(() => management.occupancy(id, range), [id, range]));
  return <>
    <Text accessibilityRole="header" style={styles.heading}>Mapa de calor</Text>
    <Text style={ui.detail}>Atendimentos confirmados e finalizados por faixa de hora. Um atendimento pode ocupar mais de uma faixa.</Text>
    <Resource query={query}>{visits => {
      const values = heatmap(visits, range);
      const nonZero = values.map(row => row.some(Boolean));
      const first = nonZero.indexOf(true);
      const last = nonZero.lastIndexOf(true);
      const start = first < 0 ? 8 : first;
      const end = last < 0 ? 19 : last;
      const max = Math.max(1, ...values.flat());
      return <View style={s.heatmap}>
        {!visits.length && <Empty>Nenhum atendimento no período.</Empty>}
        <View style={s.heatRow}><View style={s.hour} />{weekdays.map(day => <Text key={day} style={s.heatLabel}>{day}</Text>)}</View>
        {values.slice(start, end + 1).map((row, index) => {
          const hour = String(start + index).padStart(2, '0') + 'h';
          return <View style={s.heatRow} key={hour}>
            <Text style={[ui.detail, s.hour]}>{hour}</Text>
            {row.map((value, day) => <View key={day} accessible accessibilityLabel={`${weekdays[day]} às ${hour}, ${value} atendimentos`} style={s.heatCell}>
              {!!value && <View aria-hidden style={[StyleSheet.absoluteFill, { backgroundColor: c.violet, opacity: 0.15 + 0.29 * value / max }]} />}
              <Text style={[s.heatValue, !value && { color: c.muted }]}>{value}</Text>
            </View>)}
          </View>;
        })}
      </View>;
    }}</Resource>
  </>;
}

const s = StyleSheet.create({
  totals: { borderWidth: 1, borderColor: c.line, borderRadius: 14, backgroundColor: c.surface, overflow: 'hidden' },
  lead: { padding: 18, backgroundColor: c.surfaceHi, gap: 4 },
  leadValue: { fontFamily: theme.fonts.display, fontSize: 38, color: c.text },
  metrics: { flexDirection: 'row', flexWrap: 'wrap' },
  metric: { minHeight: 72, padding: 12, borderBottomWidth: 1, borderRightWidth: 1, borderColor: c.line, gap: 4 },
  metricValue: { fontFamily: theme.fonts.bold, fontVariant: ['tabular-nums'], color: c.text, fontSize: 17 },
  breakdowns: { gap: 14 },
  breakdownsWide: { flexDirection: 'row', flexWrap: 'wrap' },
  breakdown: { minWidth: 225, flexGrow: 1, flexBasis: '46%', paddingVertical: 8, gap: 10, borderTopWidth: 1, borderTopColor: c.line },
  barTrack: { height: 4, borderRadius: 2, backgroundColor: c.surfaceHi, overflow: 'hidden' },
  bar: { height: 4, backgroundColor: c.violet },
  tableHeader: { borderTopWidth: 1 },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderColor: c.line },
  itemName: { flex: 2, minWidth: 0 },
  cell: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'], minWidth: 0 },
  heatmap: { gap: 4 },
  heatRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hour: { width: 33, fontVariant: ['tabular-nums'] },
  heatLabel: { flex: 1, textAlign: 'center', fontFamily: theme.fonts.medium, color: c.muted, fontSize: 12 },
  heatCell: { flex: 1, borderRadius: 5, backgroundColor: c.surfaceHi, alignItems: 'center', justifyContent: 'center', minHeight: 34, overflow: 'hidden' },
  heatValue: { color: c.text, fontSize: 12, fontFamily: theme.fonts.bold, fontVariant: ['tabular-nums'] },
});
