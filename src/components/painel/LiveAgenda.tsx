import { DailyStaff } from './DailyStaff';
import { useChanges } from './Changes';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { addDays, format } from 'date-fns';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { Button, Notice, Tap, appointmentNames, c, dateLabel, timeLabel, ui } from '@/src/components/ui';
import { api } from '@/src/lib/api';
import { unitOptions } from '@/src/lib/operation';
import { haptic } from '@/src/lib/haptics';
import { localDateKey } from '@/src/lib/slots';
import { supabase } from '@/src/lib/supabase';
import type { Appointment, Membership, Weekday } from '@/src/lib/types';
import { Option, QueryNotice, layout, useQuery } from './shared';

const status = {
  confirmed: { label: 'Confirmado', color: c.violet },
  arrived: { label: 'Chegou', color: '#8FCBB0' },
  done: { label: 'Finalizado', color: '#99B7E7' },
  no_show: { label: 'Ausente', color: c.danger },
  cancelled: { label: 'Cancelado', color: c.muted },
};
export const dayAfter = (date: string, days: number) => format(addDays(new Date(date + 'T12:00:00'), days), 'yyyy-MM-dd');
export const dayStart = (date: string) => date + 'T00:00:00-03:00';

function minutes(label: string) {
  const [hour, minute] = label.split(':').map(Number);
  return hour * 60 + minute;
}

function clock(minutes: number) {
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}

function stateOf(row: Appointment) {
  return row.status === 'confirmed' && row.arrivedAt ? status.arrived : status[row.status];
}

export function LiveAgenda({ onOrder, member, revision, onOpen, onSell, onCash, busy, error: actionError }: {
  onOrder: (id: string) => void; member: Membership; revision: number; onOpen: (appointment: Appointment) => void;
  onSell: (unitId?: string) => void; onCash: (unitId?: string) => void; busy: boolean; error: string;
}) {
  const { businessId, staffId, role } = member;
  const [today, setToday] = useState(() => localDateKey(new Date()));
  const [selected, setSelected] = useState<string>();
  const [selectedUnit, setSelectedUnit] = useState<string>();
  const [all, setAll] = useState(false);
  const [showFree, setShowFree] = useState(false);
  const [gridWidth, setGridWidth] = useState(0);
  const [latest, setLatest] = useState<{ name: string; startsAt: string; staffId: string; unitId: string }>();
  const [online, setOnline] = useState(false);
  const everyone = role === 'dono' || all;
  const filter = useRef({ everyone, staffId });
  filter.current = { everyone, staffId };
  const day = selected ?? today;
  const load = useCallback(async () => ({
    day,
    rows: await api.agenda(businessId, dayStart(day), dayStart(dayAfter(day, 1))),
  }), [businessId, day]);
  const { data, error, refresh } = useQuery(load);
  const changes = useChanges(businessId);
  const units = useQuery(useCallback(() => unitOptions(businessId), [businessId]));
  const staff = useQuery(useCallback(() => api.allStaff(businessId), [businessId]));
  const refreshCurrent = useRef(refresh);
  refreshCurrent.current = refresh;
  const channelId = useId();

  useEffect(() => {
    const timer = setInterval(() => setToday(localDateKey(new Date())), 30_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => { if (revision > 0) void refreshCurrent.current(); }, [revision]);
  useEffect(() => {
    const spec = { schema: 'public', table: 'appointments', filter: 'business_id=eq.' + businessId };
    const channel = supabase.channel('painel:' + businessId + ':' + channelId)
      .on('postgres_changes', { ...spec, event: 'INSERT' }, ({ new: row }) => {
        if (filter.current.everyone || row.staff_id === filter.current.staffId) {
          setLatest({ name: row.customer_name, startsAt: row.starts_at, staffId: row.staff_id, unitId: row.unit_id });
          haptic.light();
        }
        void refreshCurrent.current();
      })
      .on('postgres_changes', { ...spec, event: 'UPDATE' }, () => void refreshCurrent.current())
      .subscribe(state => {
        setOnline(state === 'SUBSCRIBED');
        if (state === 'SUBSCRIBED') void refreshCurrent.current();
      });
    return () => { void supabase.removeChannel(channel); };
  }, [businessId, channelId]);

  const visibleUnits = (units.data ?? []).filter(unit => !selectedUnit || unit.id === selectedUnit);
  const actionUnit = selectedUnit ?? (visibleUnits.filter(unit => unit.active).length === 1 ? visibleUnits.find(unit => unit.active)?.id : undefined);
  const rows = (data?.day === day ? data.rows : []).filter(row => (!selectedUnit || row.unitId === selectedUnit)
    && (everyone || (!!staffId && row.barberId === staffId)));
  const columns: { id: string | null; label: string }[] = (staff.data ?? [])
    .filter(person => (!selectedUnit || person.unitId === selectedUnit) && (everyone || person.id === staffId)
      && (person.active || rows.some(row => row.barberId === person.id)))
    .map(person => ({ id: person.id, label: person.name }));
  const missingColumns = [...new Set(rows.filter(row => !columns.some(person => person.id === row.barberId)).map(row => row.barberId))];
  missingColumns.forEach(id => columns.push({ id, label: rows.find(row => row.barberId === id)?.barberName ?? 'Sem profissional' }));
  if (!columns.length && everyone) columns.push({ id: null, label: 'Sem profissional' });

  const hours = visibleUnits.map(unit => unit.hours?.[new Date(day + 'T12:00:00').getDay() as Weekday]).filter(hour => hour != null);
  const start = Math.min(...hours.map(hour => minutes(hour.open)), ...rows.map(row => minutes(timeLabel(row.startsAt))));
  const end = Math.max(...hours.map(hour => minutes(hour.close)), ...rows.map(row => minutes(timeLabel(row.endsAt))));
  const labels = new Set(rows.map(row => timeLabel(row.startsAt)));
  if ((!rows.length || showFree) && Number.isFinite(start) && Number.isFinite(end)) {
    for (let point = start; point < end; point += 30) labels.add(clock(point));
  }
  const columnWidth = Math.max(216, (gridWidth - 62) / Math.max(columns.length, 1));
  const notice = latest && (everyone || latest.staffId === staffId) ? latest : null;

  return <View style={{ gap: 12 }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <View>
        <Text accessibilityRole="header" style={[ui.heading, { marginBottom: 0 }]}>Agenda</Text>
        <Text style={ui.detail}>{online ? 'Ao vivo' : 'Conectando à agenda ao vivo…'}</Text>
      </View>
      <View style={layout.actions}>
        <Option label="Ver caixa" onPress={() => onCash(actionUnit)} />
        <Button label="Vender produto" onPress={() => onSell(actionUnit)} />
      </View>
    </View>
    {!!actionError && <Notice text={actionError} />}
    {notice && <View style={layout.divider}>
      <Text accessibilityLiveRegion="polite" style={ui.text}>Novo horário: {notice.name} · {dateLabel(localDateKey(new Date(notice.startsAt)))} {timeLabel(notice.startsAt)}</Text>
      <View style={layout.actions}>
        <Option label="Ver dia" onPress={() => { setSelected(localDateKey(new Date(notice.startsAt))); setSelectedUnit(notice.unitId); }} />
        <Option label="Dispensar aviso" onPress={() => setLatest(undefined)} />
      </View>
    </View>}
    <Text style={ui.rowTitle}>{dateLabel(day, 'EEEE, dd/MM')}</Text>
    <View style={layout.actions}>
      <Option label="Anterior" accessibilityLabel="Dia anterior" onPress={() => setSelected(dayAfter(day, -1))} />
      <Option label="Hoje" selected={day === today} onPress={() => setSelected(undefined)} />
      <Option label="Próximo" accessibilityLabel="Próximo dia" onPress={() => setSelected(dayAfter(day, 1))} />
    </View>
    {!!units.data && units.data.length > 1 && <ScrollView horizontal contentContainerStyle={layout.nav}>
      <Option label="Todas as unidades" selected={!selectedUnit} onPress={() => setSelectedUnit(undefined)} />
      {units.data.map(unit => <Option key={unit.id} label={unit.name} selected={unit.id === selectedUnit} onPress={() => setSelectedUnit(unit.id)} />)}
    </ScrollView>}
    <DailyStaff compact member={member} unitId={selectedUnit} revision={revision} from={dayStart(day)} to={dayStart(dayAfter(day, 1))} onOrder={onOrder} />
    <QueryNotice error={changes.error} refresh={changes.refresh} />
    {role === 'equipe' && <View style={layout.actions}>
      <Option label="Meus horários" selected={!all} onPress={() => setAll(false)} />
      <Option label="Todos" selected={all} onPress={() => setAll(true)} />
    </View>}
    <QueryNotice error={units.error || staff.error || error} refresh={() => { void units.refresh(); void staff.refresh(); void refresh(); }} />
    {data?.day !== day && !error ? <ActivityIndicator color={c.violet} accessibilityLabel="Carregando agenda" /> : <>
      {!rows.length && <Text style={ui.detail}>{!everyone && !staffId ? 'Sua conta ainda não está ligada a um profissional.' : 'Nenhum horário para este dia.'}</Text>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {Object.values(status).map(state => <Text key={state.label} style={[ui.detail, { color: state.color }]}>{state.label}</Text>)}
      </View>
      {!!rows.length && !!hours.length && <View style={{ alignSelf: 'flex-start' }}>
        <Option label={showFree ? 'Mostrar só agendamentos' : 'Mostrar grade do dia'} selected={showFree} onPress={() => setShowFree(value => !value)} />
      </View>}
      {!!gridWidth && 62 + columns.length * 216 > gridWidth && !!labels.size && <Text style={ui.detail}>Deslize na horizontal para ver os profissionais.</Text>}
      {!!columns.length && !!labels.size && <ScrollView horizontal keyboardShouldPersistTaps="handled"
        onLayout={event => setGridWidth(event.nativeEvent.layout.width)} style={{ borderWidth: 1, borderColor: c.line, borderRadius: 14 }}>
        <View>
          <View style={{ flexDirection: 'row', backgroundColor: c.surface }}>
            <Text style={[ui.detail, { width: 60, padding: 8 }]}>Hora</Text>
            {columns.map(person => <Text key={person.id ?? 'unassigned'} style={[ui.rowTitle, { width: columnWidth, padding: 8, borderLeftWidth: 1, borderLeftColor: c.line }]}>{person.label}</Text>)}
          </View>
          {[...labels].sort().map(label => <View key={label} style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: c.line, minHeight: 44 }}>
            <Text style={[ui.detail, { width: 60, padding: 8, fontVariant: ['tabular-nums'] }]}>{label}</Text>
            {columns.map(person => <View key={person.id ?? 'unassigned'} style={{ width: columnWidth, padding: 6, gap: 6, borderLeftWidth: 1, borderLeftColor: c.line }}>
              {rows.filter(row => row.barberId === person.id && timeLabel(row.startsAt) === label).map(row => {
                const state = stateOf(row);
                return <Tap key={row.id} accessibilityRole="button" accessibilityLabel={'Abrir comanda de ' + row.customerName + ', ' + label}
                  disabled={busy || row.status === 'cancelled'} onPress={() => onOpen(row)}
                  style={{ minHeight: 48, padding: 8, borderLeftWidth: 3, borderLeftColor: state.color, backgroundColor: c.surfaceHi, borderRadius: 6 }}>
                  {changes.data?.has(row.id) && <Text style={[ui.label, { color: c.violet }]}>Pedido de troca</Text>}
                  <Text style={ui.rowTitle}>{row.customerName}</Text>
                  <Text style={ui.detail}>{appointmentNames(row)} · {timeLabel(row.endsAt)}</Text>
                  <Text style={[ui.detail, { color: state.color }]}>{state.label}{!selectedUnit && visibleUnits.length > 1 ? ' · ' + (row.unitName ?? '') : ''}</Text>
                </Tap>;
              })}
            </View>)}
          </View>)}
        </View>
      </ScrollView>}
    </>}
  </View>;
}
