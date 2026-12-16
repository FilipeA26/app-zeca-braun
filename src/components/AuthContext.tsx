import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/src/lib/supabase';
import { loginEmail } from '@/src/lib/api';
import type { Membership, Profile } from '@/src/lib/types';

type AccountProfile = Profile & { photoUrl?: string; birthdate?: string };

type State = {
  ready: boolean;
  session: Session | null;
  profile: AccountProfile | null;
  memberships: Membership[];
  signIn: (phone: string, password: string) => Promise<void>;
  signUp: (input: { name: string; phone: string; password: string; email?: string }) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const Context = createContext<State | null>(null);

/** Conta da pessoa: celular + senha. Sabe também de quais estabelecimentos ela é dona ou equipe. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);

  const load = useCallback(async (s: Session | null) => {
    if (!s) { setProfile(null); setMemberships([]); return; }
    const [{ data: p }, { data: m }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', s.user.id).maybeSingle(),
      supabase.from('members').select('business_id, role, staff_id, businesses(name, slug)').eq('user_id', s.user.id),
    ]);
    setProfile(p ? { id: p.id, name: p.name, phone: p.phone, email: p.email ?? undefined, photoUrl: p.photo_url ?? undefined, birthdate: p.birthdate ?? undefined } : null);
    setMemberships((m ?? []).map((r: any) => ({ businessId: r.business_id, role: r.role, staffId: r.staff_id, businessName: r.businesses?.name ?? '', businessSlug: r.businesses?.slug ?? '' })));
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession()
      .then(({ data }) => { if (!alive) return; setSession(data.session); return load(data.session); })
      .catch(() => {})
      .finally(() => { if (alive) setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // Fora do callback: o SDK não aceita outra chamada do Supabase aqui dentro.
      setTimeout(() => { load(s).catch(() => {}); }, 0);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [load]);

  /** Entra com celular (conta comum) ou com e-mail (contas criadas pelo e-mail, como a de dono). */
  const signIn = async (phone: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: phone.includes('@') ? phone.trim().toLowerCase() : loginEmail(phone), password });
    if (error) throw new Error(error.message);
    await load(data.session);
  };
  const signUp = async ({ name, phone, password, email }: { name: string; phone: string; password: string; email?: string }) => {
    const { error } = await supabase.rpc('register_customer', { p_name: name, p_phone: phone, p_password: password, p_email: email || null });
    if (error) throw new Error(error.message);
    await signIn(phone, password);
  };
  const signOut = async () => { const { error } = await supabase.auth.signOut(); if (error) throw error; setProfile(null); setMemberships([]); };

  return <Context.Provider value={{ ready, session, profile, memberships, signIn, signUp, signOut, refresh: () => load(session) }}>{children}</Context.Provider>;
}

export function useAuth() {
  const v = useContext(Context);
  if (!v) throw new Error('AuthProvider ausente');
  return v;
}
