import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Notice, c, dateLabel, timeLabel, ui } from '@/src/components/ui';
import { Field, Option, SaveNotice, layout, useQuery, useSave } from '@/src/components/painel/shared';
import { localDateKey } from '@/src/lib/slots';
import { decimal, integer, management, money, normalize, percent, type Method, type Product } from './data';
import { Empty, Menu, Resource, styles } from './shared';

const catalogs = ['Produtos e estoque', 'Métodos de pagamento'] as const;

export function Cadastros({ id }: { id: string }) {
  const [catalog, setCatalog] = useState<(typeof catalogs)[number]>(catalogs[0]);
  return <View style={styles.section}>
    <Menu items={catalogs} value={catalog} change={setCatalog} compact />
    {catalog === 'Produtos e estoque' ? <Products id={id} /> : <PaymentMethods id={id} />}
  </View>;
}

function PaymentMethods({ id }: { id: string }) {
  const query = useQuery(useCallback(() => management.methods(id), [id]));
  const save = useSave(id, query.refresh);
  const [draft, setDraft] = useState<Partial<Method>>();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const edit = (item: Partial<Method>) => {
    save.reset();
    setError('');
    setValue(String(item.fee_pct ?? 0).replace('.', ','));
    setDraft(item);
  };
  function submit() {
    const name = draft?.name?.trim() ?? '';
    const fee = decimal(value);
    if (!name || !Number.isFinite(fee) || fee > 100) { setError('Informe um nome e uma taxa de 0 a 100%.'); return; }
    setError('');
    void save.save(() => management.saveMethod(id, { name, fee_pct: fee, active: draft?.active ?? true }, draft?.id), () => setDraft(undefined));
  }
  return <View style={styles.group}>
    <Text accessibilityRole="header" style={styles.heading}>Métodos de pagamento</Text>
    <SaveNotice error={save.error} saved={save.saved} />
    <Resource query={query}>{items => <>
      {!draft && <Button label="Novo método" secondary onPress={() => edit({})} disabled={save.busy} />}
      {!items.length && !draft && <>
        <Empty>Cadastre os métodos usados nas comandas. Os quatro métodos iniciais começam com taxa de 0%.</Empty>
        <Button label="Criar Pix, Dinheiro, Débito e Crédito" onPress={() => void save.save(() => management.defaultMethods(id))} disabled={save.busy} />
      </>}
      {draft && <View style={styles.form}>
        <Text accessibilityRole="header" style={styles.heading}>{draft.id ? 'Editar método' : 'Novo método'}</Text>
        <Field label="Nome do método" value={draft.name ?? ''} onChangeText={name => setDraft({ ...draft, name })} maxLength={40} editable={!save.busy} />
        <Field label="Taxa (%)" value={value} onChangeText={setValue} keyboardType="decimal-pad" editable={!save.busy} />
        {!!error && <Notice text={error} />}
        <View style={styles.split}>
          <Option label="Salvar método" onPress={submit} disabled={save.busy} />
          <Option label="Cancelar" onPress={() => setDraft(undefined)} disabled={save.busy} />
        </View>
      </View>}
      {items.map(item => <View key={item.id} style={layout.divider}>
        <View style={styles.row}><Text style={ui.rowTitle}>{item.name}</Text><Text style={styles.figure}>{percent(Number(item.fee_pct))}</Text></View>
        <Text style={ui.detail}>{item.active ? 'Ativo' : 'Inativo'}</Text>
        {!draft && <View style={styles.split}>
          <Option label="Editar" accessibilityLabel={'Editar método ' + item.name} onPress={() => edit(item)} disabled={save.busy} />
          <Option label={item.active ? 'Desativar' : 'Ativar'} accessibilityLabel={(item.active ? 'Desativar ' : 'Ativar ') + item.name} disabled={save.busy}
            onPress={() => void save.save(() => management.saveMethod(id, { name: item.name, fee_pct: item.fee_pct, active: !item.active }, item.id))} />
        </View>}
      </View>)}
    </>}</Resource>
  </View>;
}

type ProductDraft = { id?: string; name: string; category: string; price: string; cost: string; minimum: string; active: boolean };
const numberInput = (value: number | null | undefined, fallback = '') => value == null ? fallback : String(value).replace('.', ',');
const newDraft = (item?: Product): ProductDraft => ({
  id: item?.id, name: item?.name ?? '', category: item?.category ?? '', price: numberInput(item?.price),
  cost: numberInput(item?.cost), minimum: numberInput(item?.min_stock, '0'), active: item?.active ?? true,
});

function Products({ id }: { id: string }) {
  const query = useQuery(useCallback(() => management.products(id), [id]));
  const save = useSave(id, query.refresh);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<ProductDraft>();
  const [selected, setSelected] = useState<string>();
  const [error, setError] = useState('');
  const product = query.data?.find(item => item.id === selected);

  function edit(item?: Product) {
    save.reset();
    setError('');
    setDraft(newDraft(item));
  }
  function submit() {
    if (!draft) return;
    const name = draft.name.trim(), price = decimal(draft.price), cost = draft.cost.trim() ? decimal(draft.cost) : null, min_stock = integer(draft.minimum);
    if (!name || !Number.isFinite(price) || (cost !== null && !Number.isFinite(cost)) || !Number.isFinite(min_stock)) {
      setError('Preencha nome, preço, custo opcional e estoque mínimo em unidades inteiras.'); return;
    }
    setError('');
    void save.save(() => management.saveProduct(id, {
      name, category: draft.category.trim() || null, price, cost, min_stock, active: draft.active,
    }, draft.id), () => setDraft(undefined));
  }
  if (product) return <Inventory id={id} product={product} refresh={query.refresh} back={() => setSelected(undefined)} />;

  return <View style={styles.group}>
    <Text accessibilityRole="header" style={styles.heading}>Produtos e estoque</Text>
    <SaveNotice error={save.error} saved={save.saved} />
    <Resource query={query}>{items => <>
      {!draft && <Button label="Novo produto" onPress={() => edit()} disabled={save.busy} />}
      {draft ? <View style={styles.form}>
        <Text accessibilityRole="header" style={styles.heading}>{draft.id ? 'Editar produto' : 'Novo produto'}</Text>
        <Field label="Nome do produto" value={draft.name} onChangeText={name => setDraft({ ...draft, name })} maxLength={100} editable={!save.busy} />
        <Field label="Categoria opcional" value={draft.category} onChangeText={category => setDraft({ ...draft, category })} maxLength={60} editable={!save.busy} />
        <View style={styles.split}>
          <View style={styles.field}><Field label="Preço (R$)" value={draft.price} onChangeText={price => setDraft({ ...draft, price })} keyboardType="decimal-pad" editable={!save.busy} /></View>
          <View style={styles.field}><Field label="Custo opcional (R$)" value={draft.cost} onChangeText={cost => setDraft({ ...draft, cost })} keyboardType="decimal-pad" editable={!save.busy} /></View>
        </View>
        <Field label="Estoque mínimo" value={draft.minimum} onChangeText={minimum => setDraft({ ...draft, minimum })} keyboardType="number-pad" editable={!save.busy} />
        <Option label={draft.active ? 'Produto ativo' : 'Produto inativo'} selected={draft.active} onPress={() => setDraft({ ...draft, active: !draft.active })} disabled={save.busy} />
        {!!error && <Notice text={error} />}
        <View style={styles.split}>
          <Option label="Salvar produto" onPress={submit} disabled={save.busy} />
          <Option label="Cancelar" onPress={() => setDraft(undefined)} disabled={save.busy} />
        </View>
      </View> : !!items.length && <Field label="Buscar produto ou categoria" value={search} onChangeText={setSearch} />}
      {!items.length && <Empty>Nenhum produto cadastrado.</Empty>}
      {items.filter(item => normalize(item.name + ' ' + (item.category ?? '')).includes(normalize(search))).map(item => <View key={item.id} style={layout.divider}>
        <View style={styles.row}><Text style={[ui.rowTitle, { flex: 1 }]}>{item.name}</Text><Text style={styles.figure}>{money(Number(item.price))}</Text></View>
        <Text style={ui.detail}>{item.category ?? 'Sem categoria'} · {item.active ? 'Ativo' : 'Inativo'}{item.cost != null ? ' · Custo ' + money(Number(item.cost)) : ''}</Text>
        <Text style={[ui.detail, item.active && item.stock <= item.min_stock && { color: c.danger }]}>
          {item.stock} un. em estoque · mínimo {item.min_stock}{item.active && item.stock <= item.min_stock ? ' · Estoque baixo' : ''}
        </Text>
        {!draft && <View style={styles.split}>
          <Option label="Estoque" accessibilityLabel={'Estoque de ' + item.name} onPress={() => setSelected(item.id)} />
          <Option label="Editar" accessibilityLabel={'Editar produto ' + item.name} onPress={() => edit(item)} disabled={save.busy} />
        </View>}
      </View>)}
    </>}</Resource>
  </View>;
}

const moveName = { entrada: 'Entrada', saida: 'Saída', venda: 'Venda', ajuste: 'Ajuste' } as const;
function Inventory({ id, product, refresh, back }: { id: string; product: Product; refresh: () => Promise<void>; back: () => void }) {
  const history = useQuery(useCallback(() => management.moves(id, product.id), [id, product.id]));
  const save = useSave(id, async () => { await Promise.all([refresh(), history.refresh()]); });
  const [kind, setKind] = useState<'entrada' | 'saida'>();
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [cost, setCost] = useState('');
  const [error, setError] = useState('');
  function submit() {
    const amount = integer(qty), unitCost = cost.trim() ? decimal(cost) : null;
    if (!kind || !Number.isFinite(amount) || amount < 1 || !note.trim() || (unitCost !== null && !Number.isFinite(unitCost))) {
      setError('Informe a quantidade em unidades inteiras, o motivo e um custo válido, se houver.'); return;
    }
    if (kind === 'saida' && amount > product.stock) { setError('A quantidade supera o estoque atual.'); return; }
    setError('');
    void save.save(() => management.move(id, product.id, kind, amount, note.trim(), unitCost), () => setKind(undefined));
  }
  return <View style={styles.group}>
    <View style={{ alignSelf: 'flex-start' }}><Option label="Voltar aos produtos" onPress={back} disabled={save.busy} /></View>
    <Text accessibilityRole="header" style={styles.heading}>{product.name}</Text>
    <Text style={[ui.detail, product.stock <= product.min_stock && { color: c.danger }]}>{product.stock} un. em estoque · mínimo {product.min_stock}{product.stock <= product.min_stock ? ' · Estoque baixo' : ''}</Text>
    <SaveNotice error={save.error} saved={save.saved} />
    {!kind && <View style={styles.split}>{(['entrada', 'saida'] as const).map(item =>
      <Option key={item} label={'Registrar ' + moveName[item].toLowerCase()} onPress={() => {
        save.reset(); setKind(item); setQty(''); setNote(''); setCost(item === 'entrada' ? numberInput(product.cost) : ''); setError('');
      }} disabled={save.busy} />)}</View>}
    {kind && <View style={styles.form}>
      <Text accessibilityRole="header" style={styles.heading}>{moveName[kind]}</Text>
      <Field label="Quantidade" keyboardType="number-pad" value={qty} onChangeText={setQty} editable={!save.busy} />
      <Field label="Motivo" value={note} onChangeText={setNote} maxLength={160} editable={!save.busy} />
      {kind === 'entrada' && <Field label="Custo unitário opcional (R$)" keyboardType="decimal-pad" value={cost} onChangeText={setCost} editable={!save.busy} />}
      {!!error && <Notice text={error} />}
      <View style={styles.split}><Option label="Salvar movimento" disabled={save.busy} onPress={submit} /><Option label="Cancelar" disabled={save.busy} onPress={() => setKind(undefined)} /></View>
    </View>}
    <Text accessibilityRole="header" style={styles.heading}>Histórico de estoque</Text>
    <Resource query={history}>{items => items.length ? items.map(item => <View key={item.id} style={layout.divider}>
      <View style={styles.row}><Text style={ui.rowTitle}>{moveName[item.kind]}</Text><Text style={styles.figure}>{item.qty > 0 ? '+' : ''}{item.qty} un.</Text></View>
      <Text style={ui.detail}>{dateLabel(localDateKey(new Date(item.created_at)))} às {timeLabel(item.created_at)}{item.unit_cost == null ? '' : ' · ' + money(Number(item.unit_cost)) + '/un.'}</Text>
      {!!item.note && <Text style={ui.detail}>{item.note}</Text>}
    </View>) : <Empty>Nenhuma movimentação de estoque.</Empty>}</Resource>
  </View>;
}
