import { ThemeProvider, DarkTheme, Stack } from 'expo-router';
import Head from 'expo-router/head';
import { StatusBar } from 'expo-status-bar';
import { useFonts, InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif';
import { Manrope_400Regular, Manrope_500Medium, Manrope_700Bold } from '@expo-google-fonts/manrope';
import { View, Text } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@/src/theme';
import { StageProvider, StageBackground, StageCollapseButton } from '@/src/components/stage';
import { BookingProvider } from '@/src/components/BookingContext';
import { AuthProvider } from '@/src/components/AuthContext';
import { BusinessProvider } from '@/src/components/BusinessContext';

const navTheme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent', text: theme.colors.text, border: theme.colors.line, primary: theme.colors.violet } };

export default function RootLayout() {
  const reduce = useReducedMotion();
  const [loaded, error] = useFonts({ InstrumentSerif_400Regular, Manrope_400Regular, Manrope_500Medium, Manrope_700Bold });
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: theme.colors.bg }} />;
  if (error) return <Text style={{ color: theme.colors.text }}>Não foi possível carregar as fontes.</Text>;
  return <ThemeProvider value={navTheme}><AuthProvider><BusinessProvider><StageProvider><BookingProvider>
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <Head><title>BarberShop</title></Head>
      <StageBackground />
      <StatusBar style="light" />
      {/* Transições nativas da plataforma; com movimento reduzido, só fade. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: reduce ? 'fade' : 'default' }}>
        <Stack.Screen name="(tabs)" />
        {/* Agendar é uma tarefa que se abandona: sobe de baixo e desce ao voltar. */}
        <Stack.Screen name="agendar" options={{ animation: reduce ? 'fade' : 'slide_from_bottom', gestureEnabled: true, animationMatchesGesture: true }} />
        {/* Confirmação substitui o agendamento: aparece no lugar, sem empurrar. */}
        <Stack.Screen name="confirmado" options={{ animation: 'fade', gestureEnabled: false }} />
        {/* Entrar e cadastrar negócio também são tarefas: sobem de baixo. */}
        <Stack.Screen name="entrar" options={{ animation: reduce ? 'fade' : 'slide_from_bottom', gestureEnabled: true }} />
        <Stack.Screen name="novo-negocio" options={{ animation: reduce ? 'fade' : 'slide_from_bottom', gestureEnabled: true }} />
        <Stack.Screen name="contato" />
        <Stack.Screen name="explorar" />
        <Stack.Screen name="painel" />
      </Stack>
      <View pointerEvents="box-none" style={{ position: 'absolute', right: 16, top: 76, backgroundColor: theme.colors.surfaceGlass, borderRadius: 12 }}><StageCollapseButton /></View>
    </View>
  </BookingProvider></StageProvider></BusinessProvider></AuthProvider></ThemeProvider>;
}
