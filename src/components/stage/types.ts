import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import type { ReactNode } from 'react';

export type StagePhotoSource = ImageSourcePropType;
export interface StageRect {
  x: number; y: number; width: number; height: number;
  /** Normalized position of the touch within the thumbnail. */
  touchX?: number; touchY?: number;
  /** Corner radius of the thumbnail; the mesh starts with the same corners. */
  radius?: number;
}
export interface StagePhotoProps {
  photo?: StagePhotoSource;
  unitId: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  accessibilityLabel?: string;
}
export interface StageMeshProps {
  photo: StagePhotoSource;
  from: StageRect;
  width: number;
  height: number;
  progress: SharedValue<number>;
  reduced: boolean;
  onReady?: () => void;
}
