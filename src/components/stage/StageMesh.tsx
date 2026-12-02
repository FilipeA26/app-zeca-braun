import { Canvas, Group, ImageShader, Vertices, useImage, type SkImage } from '@shopify/react-native-skia';
import { stageSource } from './source';
import { useDerivedValue } from 'react-native-reanimated';
import { GRID, stagePoint } from './geometry';
import type { StageMeshProps } from './types';
import { useEffect } from 'react';

const indices: number[] = [];
for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
  const i = y * (GRID + 1) + x;
  indices.push(i, i + 1, i + GRID + 1, i + 1, i + GRID + 2, i + GRID + 1);
}

export default function StageMesh({ photo, ...props }: StageMeshProps) {
  const source = stageSource(photo);
  const image = useImage(source?.uri ?? null);
  // Mount the mesh only with a decoded image: derived values computed before it
  // existed sampled a 1 px texture and painted one flat lilac frame.
  return image ? <Mesh image={image} {...props} /> : null;
}

function Mesh({ image, from, width, height, progress, reduced, onReady }: Omit<StageMeshProps, 'photo'> & { image: SkImage }) {
  useEffect(() => { onReady?.(); }, [onReady]);
  const vertices = useDerivedValue(() => {
    const points = [];
    for (let y = 0; y <= GRID; y++) for (let x = 0; x <= GRID; x++) {
      points.push(stagePoint(x / GRID, y / GRID, reduced ? 1 : progress.get(), from, width, height));
    }
    return points;
  }, [from, width, height, reduced]);
  const textures = useDerivedValue(() => {
    const points = [];
    // Cover crop smoothly follows the changing aspect ratio; no stretched faces.
    const p = reduced ? 1 : progress.get();
    const w = from.width + (width - from.width) * p;
    const h = from.height + (height - from.height) * p;
    const iw = image.width(), ih = image.height();
    const scale = Math.max(w / iw, h / ih);
    const cropW = w / scale, cropH = h / scale;
    for (let y = 0; y <= GRID; y++) for (let x = 0; x <= GRID; x++) {
      points.push({ x: (iw - cropW) / 2 + x / GRID * cropW, y: (ih - cropH) / 2 + y / GRID * cropH });
    }
    return points;
  }, [image, from, width, height, reduced]);
  const opacity = useDerivedValue(() => reduced ? progress.get() : 1);
  return <Canvas style={{ position: 'absolute', top: 0, left: 0, width, height }} pointerEvents="none">
    <Group opacity={opacity}>
      <Vertices vertices={vertices} textures={textures} indices={indices} mode="triangles">
        <ImageShader image={image} tx="clamp" ty="clamp" />
      </Vertices>
    </Group>
  </Canvas>;
}
