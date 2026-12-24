import { clamp } from './score.ts';
import { hsl } from './pixels.ts';

/** 光点离圆心的方向是色相，距离是强度。与色环同向：右边是红，逆时针走。 */
export type Tint = { x: number; y: number };
export const BARS = 96;

export function hue(angle: number): [number, number, number] {
  const h = (((angle / (Math.PI * 2)) % 1) + 1) % 1;
  return [0, 4, 2].map((k) => clamp(Math.abs(((h * 6 + k) % 6) - 3) - 1)) as [
    number,
    number,
    number,
  ];
}
/** 亮部推向选中的颜色，暗部退向补色。与 glsl.ts 里的 tone() 是同一套算式。 */
export function tone(rgb: [number, number, number], tint: Tint): [number, number, number] {
  const k = Math.min(1, Math.hypot(tint.x, tint.y));
  if (k < 0.001) return rgb;
  const c = hue(Math.atan2(tint.y, tint.x)),
    grey = (c[0] + c[1] + c[2]) / 3;
  const l = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
  const lift = (l - 0.36) * 0.95 + Math.sin(Math.PI * l) * 0.12;
  return rgb.map((v, i) => clamp(v + (c[i] - grey) * lift * k)) as [number, number, number];
}
/** 每种色相在画面里占多少。灰的地方不算数。 */
export function spectrum(data: Uint8ClampedArray, tint: Tint, out = new Float32Array(BARS)) {
  const raw = new Float32Array(BARS);
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = tone([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255], tint);
    const [h, s, l] = hsl(r * 255, g * 255, b * 255);
    raw[Math.floor(h * BARS) % BARS] += s * (1 - Math.abs(2 * l - 1));
  }
  let top = 1e-6;
  for (let i = 0; i < BARS; i++) {
    let v = 0;
    for (let k = -3; k <= 3; k++) v += raw[(i + k + BARS) % BARS] * (4 - Math.abs(k));
    out[i] = v;
    top = Math.max(top, v);
  }
  for (let i = 0; i < BARS; i++) out[i] = Math.pow(out[i] / top, 0.55);
  return out;
}
