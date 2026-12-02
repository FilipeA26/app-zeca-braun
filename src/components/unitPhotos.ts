import type { ImageSourcePropType } from 'react-native';
import type { Unit } from '@/src/lib/types';

// Foto padrão para unidade sem foto cadastrada (interior neutro, sem pessoas).
const fallback = require('../../assets/fotos/interior-1.jpg');

/** Foto da unidade: a URL do Storage quando houver; senão, a foto padrão do app. */
export function unitPhoto(unit: Unit): ImageSourcePropType {
  return unit.photo && /^https?:\/\//.test(unit.photo) ? { uri: unit.photo } : fallback;
}
