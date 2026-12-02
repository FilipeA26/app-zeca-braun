import { LoadSkiaWeb, WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import type { StageMeshProps } from './types';

const opts = { locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/canvaskit-wasm@0.41.0/bin/full/${file}` };
// Warm CanvasKit and the mesh chunk up front: loading it on the first tap delayed the unfold ~0.5 s.
// The chunk must be evaluated only after CanvasKit exists, or Skia binds to undefined
// (TypeError reading MakeImageFromEncoded).
const skia = LoadSkiaWeb(opts);
const load = () => skia.then(() => import('./StageMesh'));
void load().catch(error => console.warn('Palco: Skia web indisponivel', error));
export default function MeshLoader(props: StageMeshProps) {
  return <WithSkiaWeb getComponent={load} componentProps={props} opts={opts} />;
}
