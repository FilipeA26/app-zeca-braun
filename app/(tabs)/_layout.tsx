import { Tabs } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { House, CalendarDays, Search, Heart, UserRound } from 'lucide-react-native';
import { useStage } from '@/src/components/stage';
import { TabBar } from '@/src/components/TabBar';
import { Easing } from 'react-native';
import { DUR } from '@/src/motion';

// A troca de aba roda no Animated do React Navigation: curva única, na versão do React Native.
const EASE_RN = Easing.bezier(0.16, 1, 0.3, 1);
import { theme } from '@/src/theme';

export default function TabLayout() {
  const { active } = useStage();
  const reduce = useReducedMotion();
  return <Tabs tabBar={props => <TabBar {...props} />} screenOptions={{
    headerShown: false,
    sceneStyle: { backgroundColor: active ? 'transparent' : theme.colors.bg },
    // Abas são irmãs: nada desliza. Só um crossfade curto para a troca não "piscar".
    animation: reduce ? 'none' : 'fade',
    transitionSpec: { animation: 'timing', config: { duration: DUR.quick, easing: EASE_RN } },
  }}>
    <Tabs.Screen name="index" options={{ title: 'Início', tabBarIcon: ({ color }) => <House color={color} size={21} /> }} />
    <Tabs.Screen name="buscar" options={{ title: 'Buscar', tabBarIcon: ({ color }) => <Search color={color} size={21} /> }} />
    <Tabs.Screen name="favoritos" options={{ title: 'Favoritos', tabBarIcon: ({ color }) => <Heart color={color} size={21} /> }} />
    <Tabs.Screen name="agenda" options={{ title: 'Agendamentos', tabBarIcon: ({ color }) => <CalendarDays color={color} size={21} /> }} />
    <Tabs.Screen name="perfil" options={{ title: 'Perfil', tabBarIcon: ({ color }) => <UserRound color={color} size={21} /> }} />
  </Tabs>;
}
