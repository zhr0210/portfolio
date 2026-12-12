import { clamp, mix, smooth } from './timeline.ts';
import { gardenAspect } from './cloudMath.ts';
import type { Point } from './room.ts';
export type Viewport = { w: number; h: number };
export type Plane = Point & { width: number; height: number };
export type Route = {
  small: boolean;
  screen: Plane;
  input: Plane[];
  gate: Plane;
  center: number;
  wide: number;
};
const centered = (x: number, y: number, width: number, height: number): Plane => ({
  x,
  y,
  width,
  height,
});

/** The output photograph occupies one physical surface throughout synthesis,
 * separation and the single-image camera move. Dimensions are in CSS pixels. */
export function labLayout({ w, h }: Viewport): Route {
  const small = w / h < 0.95;
  const short = small && h < 630;
  const center = small ? (h < 710 ? 0.384 : 0.396) * h : 0.435 * h;
  const wide = Math.min(w * (small ? 0.9 : 0.625), h * (small ? 0.64 : 0.985));
  const inputSize = small ? Math.min(0.296 * w, 0.199 * h) : Math.min(0.171 * w, 0.299 * h);
  const lens = small ? Math.min(0.134 * w, 0.083 * h) : Math.min(0.113 * w, 0.187 * h);
  const out = small
    ? Math.min(0.754 * w, (short ? 0.359 : 0.418) * h)
    : Math.min(0.392 * w, 0.778 * h);
  const input = small
    ? [0.241, 0.759].map((x) => centered(w * x, h * 0.201, inputSize, inputSize * 0.63))
    : [0.283, 0.594].map((y, i) =>
        centered(w * (i ? 0.192 : 0.153), h * y, inputSize, inputSize * 0.659),
      );
  const gate = small
    ? centered(w * 0.5, h * (short ? 0.326 : 0.335), lens, lens)
    : centered(w * 0.386, h * 0.441, lens, lens);
  const screen = small
    ? centered(w * 0.5, h * (short ? 0.499 : 0.529), out, out / gardenAspect)
    : centered(w * 0.713, center, out, out / gardenAspect);
  return { small, input, gate, screen, center, wide };
}
export function carriedImage(screen: Viewport, p: number, offset: Point): Plane {
  const { w, h } = screen;
  const route = labLayout(screen);
  const { screen: box, wide, center } = route;
  const arrive = smooth(3.539, 3.93, p),
    unfold = smooth(4.12, 4.68, p),
    enter = smooth(5.25, 5.79, p);
  const scale = mix(0.25, 1, arrive);
  const width = mix(box.width, wide, unfold) * scale * (1 + 0.37 * enter);
  return centered(
    mix(mix(route.gate.x, box.x + offset.x * w, arrive), w * 0.5, unfold),
    mix(mix(route.gate.y, box.y + offset.y * h, arrive), center, unfold),
    width,
    width / gardenAspect,
  );
}
export function openingAt(p: number) {
  return smooth(4.43, 4.974, p) * (1 - smooth(5.11, 5.57, p));
}
export function orbitAt(p: number) {
  return {
    yaw: -0.52 * smooth(5.52, 5.955, p) + 0.73 * smooth(5.966, 6.65, p),
    walk: 0.12 + 0.21 * smooth(5.46, 6.1, p) + 0.74 * smooth(6.1, 6.75, p),
    // Preserve image registration on the first frame, then project into camera space.
    depth: smooth(5.49, 5.96, p),
    exit: smooth(6.19, 6.91, p),
  };
}
export function planePose(v: Viewport, i: number, amount: number) {
  const { small } = labLayout(v);
  const j = i - 2;
  const { w, h } = v;
  const a = clamp(amount);
  const dx = small ? Math.min(0.038 * w, 0.024 * h) : Math.min(0.144 * w, 0.268 * h);
  const dy = small ? Math.min(0.081 * h, 0.155 * w) : Math.min(0.033 * w, 0.044 * h);
  return {
    x: a * j * dx,
    y: a * j * dy,
    tilt: a * (small ? 58 : 9),
    yaw: a * (small ? -23 : -53),
    roll: a * (small ? -12 : -6),
    scale: mix(1, small ? 0.78 : 0.717, a),
  };
}
