/** Scroll positions of the stable reading frames, shared by the menu and the theatre. */
export const CLOCK = {
  hero: 0,
  profile: 0.112,
  method: 0.235,
  archive: 0.353,
  ai: 0.47,
  layers: 0.578,
  world: 0.688,
  evidence: 0.815,
  footer: 0.957,
};
export type SceneId = keyof typeof CLOCK;
export const SCENES = Object.keys(CLOCK) as SceneId[];
export const CHAPTERS = [
  ['hero', '开场', 'INTRODUCTION'],
  ['profile', '观看方式', 'PERSPECTIVE'],
  ['method', '创作过程', 'COMPOSITION'],
  ['archive', '实践档案', 'PRACTICE'],
  ['ai', '人工智能', 'AI EXPERIMENTS'],
  ['evidence', '作品证据', 'SELECTED WORK'],
  ['footer', '联系合作', 'NEXT FRAME'],
];
export const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));
export function range(start: number, end: number, p: number) {
  const t = clamp((p - start) / (end - start));
  return t * t * t * (10 + t * (-15 + 6 * t));
}
const edges = SCENES.slice(1).map((id, i) => (CLOCK[id] + CLOCK[SCENES[i]]) / 2);
export function sceneAt(progress: number) {
  const next = edges.findIndex((edge) => progress < edge);
  return SCENES[next === -1 ? SCENES.length - 1 : next];
}
export function chapterAt(progress: number) {
  const id = sceneAt(progress);
  return id === 'layers' || id === 'world' ? 'ai' : id;
}
export function sceneFrame(id: SceneId, p: number, reduced = false) {
  const i = SCENES.indexOf(id);
  const start = edges[i - 1] ?? 0;
  const end = edges[i] ?? 1;
  const width = 0.034;
  const enter = i === 0 ? 1 : range(start - width, start + width, p);
  const leave = i === SCENES.length - 1 ? 0 : range(end - width, end + width, p);
  const current = sceneAt(p) === id;
  return {
    current,
    opacity: reduced ? Number(current) : clamp(enter - leave),
    shift: reduced ? 0 : 1 - enter - leave,
    local: reduced ? 0.5 : clamp((p - start) / (end - start)),
  };
}

// Neighbouring sheets meet at a single seam. Their texts never crossfade over one another.
export function pageStyle(shift: number) {
  if (!shift) return { opacity: 1, transform: 'none', clipPath: 'none' };
  const top = Math.max(0, shift) * 13;
  const bottom = Math.max(0, -shift) * 13;
  return {
    opacity: 1 - 0.25 * Math.abs(shift),
    transform: 'translate3d(0,' + shift * 87 + '%,0)',
    clipPath: 'inset(' + top + '% 0 ' + bottom + '% 0)',
  };
}
