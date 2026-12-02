import type { StageRect } from './types';

export const GRID = 16;
export function smoothstep(a: number, b: number, value: number) {
  'worklet';
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Lusion weight, oriented toward the corner nearest the initiating touch. */
export function stagePoint(u: number, v: number, show: number, from: StageRect, width: number, height: number) {
  'worklet';
  const x = (from.touchX ?? 0.5) < 0.5 ? 1 - u : u;
  const y = (from.touchY ?? 0.5) < 0.5 ? v : 1 - v;
  const weight = 1 - (Math.pow(Math.abs(x), 0.75) + Math.pow(1 - y, 1.5)) / 2;
  const s = smoothstep(weight * 0.3, 0.7 + weight * 0.3, show);
  const radius = Math.min(from.radius ?? 20, from.width / 2, from.height / 2);
  let sx = u * from.width, sy = v * from.height;
  const cornerX = Math.max(radius, Math.min(from.width - radius, sx));
  const cornerY = Math.max(radius, Math.min(from.height - radius, sy));
  const dx = sx - cornerX, dy = sy - cornerY;
  const distance = Math.sqrt(dx * dx + dy * dy);
  if (distance > radius) { sx = cornerX + dx / distance * radius; sy = cornerY + dy / distance * radius; }
  const px = from.x + sx;
  const py = from.y + sy;
  const angle = Math.sin(show * Math.PI * 2) * 0.035;
  const tx = px + (u * width - px) * s;
  const ty = py + (v * height - py) * s;
  const cx = width / 2, cy = height / 2;
  return {
    x: cx + (tx - cx) * Math.cos(angle) - (ty - cy) * Math.sin(angle),
    y: cy + (tx - cx) * Math.sin(angle) + (ty - cy) * Math.cos(angle) + Math.sin(u * Math.PI) * Math.sin(show * Math.PI) * (s - show) * 28,
  };
}
