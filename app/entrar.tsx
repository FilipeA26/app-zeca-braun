import { useRef, useState } from 'react';
import { View, Text, TextInput, ScrollView, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Eye, EyeOff, X } from 'lucide-react-native';
import { useAuth } from '@/src/components/AuthContext';
import { Segmented } from '@/src/components/Segmented';
import { Reveal } from '@/src/components/Reveal';
import { Button, Notice, Tap, ui, c, maskPhone } from '@/src/components/ui';
import { errorMessage } from '@/src/lib/api';
import { haptic } from '@/src/lib/haptics';
import { theme } from '@/src/theme';

type Mode = 'entrar' | 'criar';

/** Entrar com celular + senha, ou criar a conta (nome, celular, e-mail opcional, senha). */
export default function SignIn() {
  const { voltar, depois } = useLocalSearchParams<{ voltar?: string; depois?: string }>();
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>('entrar');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [who, setWho] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [forgot, setForgot] = useState(false);
  const lock = useRef(false);

  const phoneOk = /^\d{10,11}$/.test(phone);
  const whoIsEmail = who.includes('@');
  const whoOk = whoIsEmail ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(who) : /^\d{10,11}$/.test(who.replace(/\D/g, ''));
  const valid = mode === 'entrar'
    ? whoOk && password.length >= 6
    : name.trim().length >= 2 && phoneOk && password.length >= 6 && password === confirm && (!email || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email));

  function leave() {
    if (depois === 'novo-negocio') { router.replace('/novo-negocio'); return; }
    if (voltar && router.canGoBack()) { router.back(); return; }
    router.replace('/');
  }

  async function submit() {
    if (!valid || lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (mode === 'entrar') await signIn(whoIsEmail ? who.trim() : who.replace(/\D/g, ''), password);
      else await signUp({ name: name.trim(), phone, password, email: email.trim() || undefined });
      haptic.success();
      leave();
    } catch (e) {
      haptic.warning();
      setError(errorMessage(e));
    } finally { lock.current = false; setBusy(false); }
  }

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const pass = (label: string, value: string, set: (v: string) => void, id: string) => <>
    <Text nativeID={id} style={ui.label}>{label}</Text>
    <View>
      <TextInput aria-labelledby={id} accessibilityLabel={label} secureTextEntry={!show} autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'}
        value={value} onChangeText={v => { setError(''); set(v); }} style={[ui.input, { paddingRight: 56 }]} placeholder="Mínimo de 6 caracteres" placeholderTextColor={c.muted} onSubmitEditing={submit} />
      <Tap accessibilityRole="button" accessibilityLabel={show ? 'Esconder senha' : 'Mostrar senha'} onPress={() => setShow(v => !v)} scaleTo={0.9} style={s.eye}>
        {show ? <EyeOff size={20} color={c.muted} /> : <Eye size={20} color={c.muted} />}
      </Tap>
    </View>
  </>;

  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <SafeAreaView style={ui.safe} edges={['top', 'bottom']}>
      <View style={s.top}>
        <Tap accessibilityRole="button" accessibilityLabel="Fechar" onPress={close} scaleTo={0.9} style={s.close}><X size={22} color={c.text} /></Tap>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[ui.page, { paddingTop: 8, paddingBottom: 48 }]}>
        <Reveal index={0}>
          <Text accessibilityRole="header" style={ui.title}>{mode === 'entrar' ? 'Entrar' : 'Criar conta'}</Text>
          <Text style={ui.subtitle}>Uma conta só para todos os estabelecimentos do app.</Text>
        </Reveal>
        <Reveal index={1} style={{ marginTop: 28 }}>
          <Segmented variant="pill" value={mode} onChange={m => { setError(''); setForgot(false); setMode(m); }} items={[{ id: 'entrar', label: 'Entrar' }, { id: 'criar', label: 'Criar conta' }]} />
        </Reveal>
        <Reveal key={mode} index={2} style={{ marginTop: 8 }}>
          {mode === 'criar' && <>
            <Text nativeID="su-name" style={ui.label}>Nome completo</Text>
            <TextInput aria-labelledby="su-name" accessibilityLabel="Nome completo" autoComplete="name" value={name} onChangeText={v => { setError(''); setName(v); }} style={ui.input} placeholder="Como você se chama?" placeholderTextColor={c.muted} maxLength={80} />
          </>}
          {mode === 'entrar' ? <>
            <Text nativeID="su-who" style={ui.label}>Celular ou e-mail</Text>
            <TextInput aria-labelledby="su-who" accessibilityLabel="Celular com DDD ou e-mail" autoComplete="username" keyboardType="email-address" autoCapitalize="none" value={whoIsEmail || /[a-z]/i.test(who) ? who : maskPhone(who.replace(/\D/g, '').slice(0, 11))}
              onChangeText={v => { setError(''); setWho(v.includes('@') || /[a-z]/i.test(v) ? v.trim() : v.replace(/\D/g, '').slice(0, 11)); }} style={ui.input} placeholder="(33) 99999-9999 ou seu@email.com" placeholderTextColor={c.muted} maxLength={120} />
          </> : <>
            <Text nativeID="su-phone" style={ui.label}>Celular com DDD</Text>
            <TextInput aria-labelledby="su-phone" accessibilityLabel="Celular com DDD" autoComplete="tel" keyboardType="phone-pad" value={maskPhone(phone)}
              onChangeText={v => { setError(''); setPhone(v.replace(/\D/g, '').slice(0, 11)); }} style={ui.input} placeholder="(33) 99999-9999" placeholderTextColor={c.muted} maxLength={16} />
          </>}
          {mode === 'criar' && <>
            <Text nativeID="su-email" style={ui.label}>E-mail (opcional)</Text>
            <TextInput aria-labelledby="su-email" accessibilityLabel="E-mail, opcional" autoComplete="email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={v => { setError(''); setEmail(v.trim()); }} style={ui.input} placeholder="seu@email.com" placeholderTextColor={c.muted} maxLength={120} />
          </>}
          {pass('Senha', password, setPassword, 'su-pass')}
          {mode === 'criar' && pass('Confirme a senha', confirm, setConfirm, 'su-pass2')}
          {mode === 'criar' && confirm.length > 0 && confirm !== password && <Text style={[ui.detail, { color: c.danger, marginTop: 8 }]}>As senhas não são iguais.</Text>}
          {!!error && <Notice text={error} />}
          <View style={{ marginTop: 24 }}>
            <Button label={busy ? 'Aguarde…' : mode === 'entrar' ? 'Entrar' : 'Criar conta e entrar'} disabled={!valid || busy} onPress={submit} />
          </View>
          {mode === 'entrar' && <Tap accessibilityRole="button" onPress={() => setForgot(v => !v)} style={s.forgot}><Text style={s.forgotText}>Esqueci minha senha</Text></Tap>}
          {forgot && <Text style={ui.detail}>A troca de senha por SMS ainda não está ligada. Por enquanto, fale com o suporte do app para redefinir.</Text>}
          <Text style={[ui.detail, { marginTop: 28 }]}>Seu celular é o seu login. O estabelecimento vê seu nome e celular só nos horários que você marcar com ele.</Text>
        </Reveal>
      </ScrollView>
    </SafeAreaView>
  </KeyboardAvoidingView>;
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingTop: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
  eye: { position: 'absolute', right: 4, top: 3, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  forgot: { minHeight: 48, justifyContent: 'center', alignSelf: 'center', marginTop: 8 },
  forgotText: { fontFamily: theme.fonts.bold, fontSize: 14, color: c.violet },
});
