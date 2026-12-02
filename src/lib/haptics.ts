import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// Uma vibração por ação do usuário, no mesmo quadro do visual; nunca a única resposta.
const native = Platform.OS === 'ios' || Platform.OS === 'android';
const safe = (fn: () => Promise<void>) => { if (native) fn().catch(() => {}); };

export const haptic = {
  /** Valor mudou de passo: chip, data, horário, serviço marcado. */
  select: () => safe(() => Haptics.selectionAsync()),
  /** Algo encaixou: sacola apareceu, folha pousou. */
  light: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Agendamento confirmado. */
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Ação destrutiva confirmada. */
  warning: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
