import { clamp } from './timeline.ts';

/**
 * A measured, single-view corridor, not an inferred depth map.
 * Four rays converge at the vanishing point. The near rectangle lies on z = 1,
 * the bright end on z = 6. The observed image reprojects exactly at camera zero.
 */
export const room = { x: 0.505, y: 0.65, far: 6, sourceAspect: 640 / 334 };
export function distanceAt(u: number, v: number) {
  const { x, y, far } = room;
  const horizontal = (u - x) / (u < x ? -x : 1 - x);
  const vertical = (v - y) / (v < y ? -y : 1 - y);
  return 1 / Math.max(1 / far, horizontal, vertical);
}
export function pointAt(u: number, v: number) {
  const z = distanceAt(u, v);
  return { x: (u - room.x) * z, y: (v - room.y) * z, z };
}
export type View = { pan: number; move: number };
export function project(point: ReturnType<typeof pointAt>, view: View) {
  const depth = point.z - view.move;
  return {
    x: room.x + (point.x - view.pan) / depth + view.pan / room.far,
    y: room.y + point.y / depth,
  };
}
export type Lighting = { tone: number; weight: number; preserve: boolean };
export const lights = ['暮色', '蓝调', '晨光'];

/** Local colour study. Mix in linearised shadows while optionally protecting highlights. */
export function relight(source: Uint8ClampedArray, pixels: Uint8ClampedArray, settings: Lighting) {
  const { tone, weight, preserve } = settings;
  const tint = [
    [1.24, 0.74, 0.45],
    [0.41, 0.72, 1.16],
    [1.09, 1.04, 0.88],
  ][tone];
  for (let i = 0; i < source.length; i += 4) {
    const l = (source[i] * 0.2126 + source[i + 1] * 0.7152 + source[i + 2] * 0.0722) / 255;
    const mask = weight * (preserve ? 1 - Math.pow(l, 5) : 1);
    const lift = tone === 2 ? 23 : tone === 0 ? -18 : -27;
    for (let c = 0; c < 3; c++) {
      const base = source[i + c];
      const graded = (base * 0.42 + l * 255 * 0.58) * tint[c] + lift * (1 - l * 0.45);
      pixels[i + c] = base + (graded - base) * mask;
    }
    pixels[i + 3] = source[i + 3];
  }
}

export type Point = { x: number; y: number };
export const vertex = (x: number, y: number) => x + ',' + y;
export function cable(from: Point, to: Point) {
  const reach = Math.max(26, Math.abs(to.x - from.x) * 0.58);
  return (
    'M' +
    vertex(from.x, from.y) +
    ' C' +
    vertex(from.x + reach, from.y) +
    ' ' +
    vertex(to.x - reach, to.y) +
    ' ' +
    vertex(to.x, to.y)
  );
}

export function boundedPosition(center: Point, size: Point) {
  const x = Math.min(0.5, size.x / 2 + 0.014),
    y = Math.min(0.5, size.y / 2 + 0.018);
  return { x: clamp(center.x, x, 1 - x), y: clamp(center.y, y, 1 - y) };
}

/** Inverse projection for the software renderer. Rays with z < 1 leave the photograph. */
export function sourceAt(u: number, v: number, view: View) {
  const dx = u - room.x - view.pan / room.far,
    dy = v - room.y;
  const tx = ((dx < 0 ? -room.x : 1 - room.x) - view.pan) / dx;
  const ty = (dy < 0 ? -room.y : 1 - room.y) / dy;
  const t = Math.min(dx === 0 ? Infinity : tx, dy === 0 ? Infinity : ty, room.far - view.move);
  const z = t + view.move;
  return { x: room.x + (view.pan + t * dx) / z, y: room.y + (t * dy) / z, z };
}
