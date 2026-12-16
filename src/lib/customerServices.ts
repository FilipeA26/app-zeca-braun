import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { supabase } from './supabase';

export async function readRestrictions(businessId: string) {
  const { data, error } = await supabase.from('staff_service_off')
    .select('staff_id, service_id').eq('business_id', businessId);
  if (error) throw new Error(error.message);
  const off = new Map<string, Set<string>>();
  for (const row of data ?? []) {
    if (!off.has(row.staff_id)) off.set(row.staff_id, new Set());
    off.get(row.staff_id)!.add(row.service_id);
  }
  return off;
}

export function useRestrictions(id: string) {
  const [result, setResult] = useState<{ id: string; off: Map<string, Set<string>> | null }>();
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setResult(undefined);
    readRestrictions(id).then(off => { if (active) setResult({ id, off }); })
      .catch(() => { if (active) setResult({ id, off: null }); });
    return () => { active = false; };
  }, [id, attempt]));
  return { off: result?.id === id ? result.off : undefined, retry: () => setAttempt(n => n + 1) };
}
