import { Easing, FadeIn, FadeInDown, FadeOut, FadeOutDown, ReduceMotion } from 'react-native-reanimated';

/**
 * Uma curva e um ritmo para o app inteiro (regra 1 do cofre).
 * App de "Operar": micro-movimento de 120–420 ms, nada lento no caminho do dedo.
 */
export const EASE = Easing.bezier(0.16, 1, 0.3, 1); // expo out: sai decidido, pousa devagar
export const EASE_MOVE = Easing.bezier(0.77, 0, 0.175, 1); // algo que atravessa a tela (indicador de aba)

export const DUR = {
  press: 120, // resposta ao toque
  quick: 200, // chip, seleção, troca de aba
  base: 280, // entrada de bloco
  reveal: 420, // conteúdo que o usuário pediu (lista nova, confirmação)
} as const;

export const STAGGER = 35; // ritmo entre irmãos

/** Mola para o que o dedo solta (folha, sacola). */
export const SPRING = { duration: 420, dampingRatio: 0.86, reduceMotion: ReduceMotion.System } as const;

// Legado (Section em ui.tsx e o Palco ainda usam).
export const motion = {
  spring: { damping: 22, stiffness: 140, mass: 1 },
  duration: { press: DUR.press, fade: DUR.quick, reveal: DUR.base },
  entranceDistance: 12,
} as const;

/** Entrada de um item numa sequência: sobe 12 px e aparece, com atraso pelo índice (teto de 8). */
export const enterItem = (index = 0) =>
  FadeInDown.duration(DUR.base).easing(EASE).delay(Math.min(index, 8) * STAGGER).reduceMotion(ReduceMotion.System);

export const enterFade = FadeIn.duration(DUR.quick).easing(EASE).reduceMotion(ReduceMotion.System);
export const exitFade = FadeOut.duration(DUR.press).reduceMotion(ReduceMotion.System);
export const enterBar = FadeInDown.springify().duration(SPRING.duration).dampingRatio(SPRING.dampingRatio).reduceMotion(ReduceMotion.System);
export const exitBar = FadeOutDown.duration(DUR.quick).easing(EASE).reduceMotion(ReduceMotion.System);
