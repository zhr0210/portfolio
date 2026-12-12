/** The document owns the scroll position. Anchors are measured after layout, not spaced by a clock. */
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
  ['hero', '开场', 'INTRODUCTION'],
  ['profile', '观看方式', 'STILL / MOTION'],
  ['method', '创作过程', 'MONTAGE'],
  ['archive', '实践档案', 'TYPE STUDIES'],
  ['ai', '人工智能', 'SYNTHETIC NATURE'],
  ['evidence', '作品证据', 'SELECTED WORK'],
  ['footer', '联系合作', 'CONTACT'],
];
export const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));
export const isScene = (id: unknown): id is SceneId =>
  typeof id === 'string' && (SCENES as readonly string[]).includes(id);
export type Anchor = { name: SceneId; top: number };
export function sceneAt(anchors: Anchor[], scroll: number, height: number) {
  let name: SceneId = 'hero';
  for (const anchor of anchors) {
    if (anchor.top > scroll + height * 0.36) break;
    name = anchor.name;
  }
  return name;
}
export function chapterFor(id: SceneId) {
  return id === 'world' || id === 'layers' ? 'ai' : id;
}
export function reveal(top: number, height: number, viewport: number) {
  const view = clamp((viewport - top) / (viewport + height));
  return {
    view,
    enter: clamp((viewport - top) / viewport),
    travel: clamp(-top / Math.max(1, height - viewport)),
  };
}
export function smooth(lo: number, hi: number, value: number) {
  const t = clamp((value - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}
