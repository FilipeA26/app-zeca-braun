import { Asset } from 'expo-asset';
import type { ImageSourcePropType } from 'react-native';

/** RN Web omits Image.resolveAssetSource; Expo resolves both Metro IDs and URLs. */
export function stageSource(photo: ImageSourcePropType): { uri: string } | null {
  if (typeof photo === 'number') return { uri: Asset.fromModule(photo).uri };
  const candidate = Array.isArray(photo) ? photo[0] : photo;
  if (typeof candidate === 'string') return { uri: candidate };
  return candidate?.uri ? { uri: candidate.uri } : null;
}
