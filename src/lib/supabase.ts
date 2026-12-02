import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Chave publicável (pode ir no app). Quem protege os dados é o RLS do banco (supabase/plataforma.sql).
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://jgknsoykexicndmknfoi.supabase.co';
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'sb_publishable_yAZSbrkFzh7aAvl36B666Q_6ijNhq7T';

export const supabase = createClient(url, key, {
  auth: {
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});
