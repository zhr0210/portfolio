import { room, distanceAt } from './room.ts';
export type Eye = { yaw: number; walk: number; pitch: number; depth?: number };
export const gardenAspect = 960 / 546;
export const pivot = 2.25;
/** Reconstruct the four sides and far plane. A seeded offset gives the leaves thickness. */
export function particle(u: number, v: number, offset: number) {
  const z = distanceAt(u, v) + offset;
  return { x: (u - room.x) * gardenAspect * z, y: (room.y - v) * z, z };
}
export function lens(eye: Eye, ratio: number) {
  const focal = 2.52 * Math.min(1, ratio / 1.83);
  return {
    depth: eye.depth ?? 1,
    h: Math.cos(eye.yaw),
    s: Math.sin(eye.yaw),
    a: Math.cos(eye.pitch),
    b: Math.sin(eye.pitch),
    f: focal,
    x: focal / ratio,
    z: 0.68 - eye.walk * 1.54,
  };
}
export type Lens = ReturnType<typeof lens>;
/** Camera-space projection shared by the WebGL and software point renderers. */
export function pointScreen(view: Lens, x: number, y: number, depth: number) {
  const z = depth - pivot;
  const turn = view.h * z - view.s * x;
  const d = turn * view.a + view.b * y + pivot + view.z;
  const flat = 1 - view.depth;
  return {
    x:
      flat * (2 * (room.x + x / (gardenAspect * depth)) - 1) +
      (view.depth * ((view.h * x + view.s * z) * view.x)) / d,
    y:
      flat * (1 - 2 * (room.y - y / depth)) +
      (view.depth * ((y * view.a - view.b * turn - 0.13) * view.f)) / d,
    d,
  };
}
