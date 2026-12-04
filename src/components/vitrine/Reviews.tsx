import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Star } from 'lucide-react-native';
import { useAuth } from '@/src/components/AuthContext';
import { Button, Chip, Notice, Stars, Tap, appointmentLabel, c, ui } from '@/src/components/ui';
import { api } from '@/src/lib/api';
import { businessReviews, reviewAppointment, reviewError, reviewedAppointments, reviewTags } from '@/src/lib/reviews';

export function ReviewForm({ appointment, onSaved }: { appointment: string; onSaved: () => void }) {
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function save() {
    if (!stars || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await reviewAppointment(appointment, stars, tags, comment);
      onSaved();
    } catch (cause) {
      setError(reviewError(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return <View style={{ gap: 12 }}>
    <Text style={ui.heading}>Como foi seu atendimento?</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {[1, 2, 3, 4, 5].map(value => <Tap key={value} accessibilityRole="button"
        accessibilityLabel={value === 1 ? '1 estrela' : value + ' estrelas'}
        accessibilityState={{ selected: stars === value, disabled: busy }} aria-pressed={stars === value}
        disabled={busy} onPress={() => setStars(value)}
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Star size={28} color={c.violet} fill={value <= stars ? c.violet : 'transparent'} />
      </Tap>)}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {reviewTags.map(tag => <Chip key={tag} label={tag} selected={tags.includes(tag)}
        onPress={() => { if (!busy) setTags(current => current.includes(tag) ? current.filter(item => item !== tag) : [...current, tag]); }} />)}
    </View>
    <TextInput accessibilityLabel="Comentário opcional" placeholder="Comentário opcional"
      style={[ui.input, { minHeight: 92, textAlignVertical: 'top' }]} multiline maxLength={500}
      editable={!busy} placeholderTextColor={c.muted} value={comment} onChangeText={setComment} />
    {!!error && <Notice text={error} />}
    <Button label={busy ? 'Enviando…' : 'Publicar avaliação'} disabled={busy || !stars} onPress={() => void save()} />
  </View>;
}

export function Reviews({ businessId, readOnly = false }: { businessId: string; readOnly?: boolean }) {
  const { session } = useAuth();
  const customerId = readOnly ? undefined : session?.user.id;
  const [data, setData] = useState<Awaited<ReturnType<typeof businessReviews>>>();
  const [appointment, setAppointment] = useState<string>();
  const [error, setError] = useState('');
  const [eligibilityError, setEligibilityError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [version, setVersion] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    setData(undefined);
    setAppointment(undefined);
    setError('');
    setEligibilityError(false);
    businessReviews(businessId).then(result => { if (active) setData(result); })
      .catch(() => { if (active) setError('Não foi possível carregar as avaliações.'); });
    if (customerId) {
      Promise.all([api.mine(), reviewedAppointments(customerId)]).then(([appointments, reviewed]) => {
        const candidate = appointments.filter(item => item.businessId === businessId && item.status === 'confirmed'
          && Date.parse(item.endsAt) <= Date.now() && !reviewed.has(item.id)).at(-1);
        if (active) setAppointment(candidate?.id);
      }).catch(() => { if (active) setEligibilityError(true); });
    }
    return () => { active = false; };
  }, [businessId, customerId, version]));

  return <View style={{ gap: 16 }}>
    {appointment && <ReviewForm key={appointment} appointment={appointment} onSaved={() => {
      setAppointment(undefined);
      setSaved(true);
      setVersion(value => value + 1);
    }} />}
    {saved && <Text accessibilityLiveRegion="polite" style={ui.text}>Avaliação publicada.</Text>}
    {eligibilityError && <Notice text="Não foi possível verificar seus atendimentos para avaliação." />}
    {error ? <Notice text={error} /> : !data ? <ActivityIndicator color={c.violet} accessibilityLabel="Carregando avaliações" /> :
      <>
        {data.summary ? <View style={{ gap: 4 }}>
          <Text style={ui.heading}>{data.summary.rating.toLocaleString('pt-BR', { minimumFractionDigits: 1 })} de 5</Text>
          <Text style={ui.detail}>{data.summary.count} {data.summary.count === 1 ? 'avaliação' : 'avaliações'}</Text>
        </View> : <Text style={ui.text}>Sem avaliações ainda</Text>}
        {data.list.map(review => <View key={review.id} style={{ gap: 6, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <Text style={ui.rowTitle}>{review.customer_name.trim().split(/\s+/)[0]}</Text>
          <Stars value={review.stars} />
          {!!review.tags?.length && <Text style={ui.detail}>{review.tags.join(' · ')}</Text>}
          {!!review.comment && <Text style={ui.text}>{review.comment}</Text>}
          <Text style={ui.detail}>{appointmentLabel(review.created_at)}</Text>
        </View>)}
      </>}
    {(error || eligibilityError) && <Button label="Tentar novamente" secondary onPress={() => setVersion(value => value + 1)} />}
  </View>;
}
