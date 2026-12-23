export const SCENES = [
  'hero',
  'profile',
  'method',
  'archive',
  'ai',
  'layers',
  'world',
  'evidence',
  'footer',
] as const;
export type SceneId = (typeof SCENES)[number];
export const CHAPTERS = [
  ['hero', '开场', 'KILIAN ZHOU'],
  ['profile', '取景', 'FRAME'],
  ['method', '剪辑', 'CUT'],
  ['archive', '字形实验', 'TYPE IN MOTION'],
  ['ai', '人工智能', 'IMAGE LAB'],
  ['evidence', '精选作品', 'SELECTED WORK'],
  ['footer', '联系合作', 'CONTACT'],
];
export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function smooth(lo: number, hi: number, v: number) {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}
export const isScene = (s: unknown): s is SceneId =>
  typeof s === 'string' && (SCENES as readonly string[]).includes(s);
export const chapterFor = (id: SceneId) => (id === 'world' || id === 'layers' ? 'ai' : id);

// A continuous unit of track joins each composition. Allow each print a little extra travel.
export const GATE = 7;
export const PRINT_STEP = 0.4;
export const PRINT_END = GATE + PRINT_STEP * 6;
export const END = PRINT_END + 1.2;
export const STOPS: Record<SceneId, number> = {
  hero: 0,
  profile: 1,
  method: 2,
  archive: 3,
  ai: 4,
  layers: 5,
  world: 6,
  evidence: GATE,
  footer: END,
};
export function sceneAt(position: number) {
  let active: SceneId = 'hero';
  for (const name of SCENES.slice(1)) {
    const previous = name === 'footer' ? PRINT_END : STOPS[active];
    if (position < (STOPS[name] + previous) / 2) break;
    active = name;
  }
  return active;
}
export function shot(position: number, at: number, from = 0.57, until = from) {
  return smooth(at - from, at - 0.16, position) * (1 - smooth(at + 0.16, at + until, position));
}
export function approach(current: number, goal: number, dt: number, ms: number) {
  if (Math.abs(current - goal) < 0.00012 || ms <= 0) return goal;
  return mix(current, goal, 1 - Math.exp(-Math.max(dt, 0) / ms));
}
// A very long jump is treated as a camera move. The track never traps wheel or touch.
export function follow(current: number, goal: number, dt: number, ms: number) {
  const next = approach(current, goal, dt, ms);
  const step = clamp(dt, 0, 50) * (0.0045 + 0.00095 * Math.abs(goal - current));
  return clamp(next, current - step, current + step);
}
export function sectionWeight(p: number, id: SceneId) {
  const at = STOPS[id];
  if (id === 'evidence')
    return smooth(at - 0.49, at - 0.1, p) * (1 - smooth(PRINT_END + 0.15, PRINT_END + 0.59, p));
  if (id === 'footer') return smooth(PRINT_END + 0.61, END - 0.08, p);
  if (id === 'hero') return 1 - smooth(0.04, 0.64, p);
  return shot(p, at, 0.49);
}
export function galleryFrame(at: number, count: number) {
  return clamp((at - GATE) / PRINT_STEP, 0, count - 1);
}
