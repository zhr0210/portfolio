/** 总谱：每个章节在滚动轨道上的位置。菜单、地址、标尺与方块墙都读这一份数据。 */
export const SCENES = [
  'hero',
  'profile',
  'method',
  'archive',
  'ai',
  'sorted',
  'evidence',
  'footer',
] as const;
export type SceneId = (typeof SCENES)[number];

export const WORKS = 7;
export const WORK_STEP = 0.9;
export const WORK_READ = 0.68; // 每座长碑：前段读完整张长图，后段转到下一座
export const WORKS_AT = 6;
export const WORKS_END = WORKS_AT + WORKS * WORK_STEP;
export const END = WORKS_END + 0.8;
export const STOPS: Record<SceneId, number> = {
  hero: 0,
  profile: 1,
  method: 2,
  archive: 3,
  ai: 4,
  sorted: 5,
  evidence: WORKS_AT,
  footer: END,
};
export const CHAPTERS: [SceneId, string, string][] = [
  ['hero', '开场', 'Kilian Zhou'],
  ['profile', '取景', 'Light'],
  ['method', '剪辑', 'Cut'],
  ['archive', '造字', 'Type'],
  ['ai', '重排', 'Reorder'],
  ['evidence', '长图', 'Longform'],
  ['footer', '联系', 'Contact'],
];
const ALIAS: Record<string, SceneId> = { layers: 'sorted', world: 'sorted' };

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function smooth(lo: number, hi: number, v: number) {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}
/** 旧地址 #layers、#world 仍然可用。 */
export function sceneFor(id: unknown): SceneId | null {
  if (typeof id !== 'string') return null;
  if ((SCENES as readonly string[]).includes(id)) return id as SceneId;
  return Object.hasOwn(ALIAS, id) ? ALIAS[id] : null;
}
export const chapterFor = (id: SceneId): SceneId => (id === 'sorted' ? 'ai' : id);

export function sceneAt(p: number): SceneId {
  if (p >= WORKS_AT - 0.42) return p < WORKS_END + 0.42 ? 'evidence' : 'footer';
  return SCENES[Math.max(0, Math.round(p))];
}

/** 文字的到场与离场。enter、leave 分开给出，标题才能从一侧进、从另一侧出。 */
export function presence(p: number, id: SceneId) {
  const at = STOPS[id];
  if (id === 'evidence')
    return { enter: smooth(at - 0.34, at - 0.02, p), leave: smooth(WORKS_END, WORKS_END + 0.3, p) };
  if (id === 'footer') return { enter: smooth(END - 0.36, END - 0.04, p), leave: 0 };
  return { enter: smooth(at - 0.42, at - 0.1, p), leave: smooth(at + 0.12, at + 0.44, p) };
}
export const weight = (v: { enter: number; leave: number }) => v.enter * (1 - v.leave);

/** 当前相邻的两个姿态，以及它们之间的进度。停留区内进度恰好是 0 或 1。 */
export function passage(p: number) {
  if (p >= WORKS_END)
    return { from: 6, to: 7, t: clamp((p - WORKS_END) / (END - WORKS_END - 0.06)) };
  if (p >= WORKS_AT) return { from: 6, to: 6, t: 0 };
  const from = clamp(Math.floor(p), 0, 5);
  const [lead, tail] = from === 0 ? [0.05, 0.1] : [0.14, 0.12];
  return { from, to: from + 1, t: clamp((p - from - lead) / (1 - lead - tail)) };
}

/** 作品段：正在看哪一座、读到哪里、镜头转了多少。 */
export function reading(p: number) {
  const u = clamp((p - WORKS_AT) / WORK_STEP, 0, WORKS);
  const index = Math.min(WORKS - 1, Math.floor(u));
  const local = u - index;
  const last = index === WORKS - 1;
  return {
    index,
    read: clamp(local / (last ? 1 : WORK_READ)),
    focus: index + (last ? 0 : smooth(WORK_READ, 1, local)),
  };
}
export const workStop = (index: number) => WORKS_AT + clamp(index, 0, WORKS - 1) * WORK_STEP;

/** 剪辑线随滚动从画面左侧扫到右侧，单位为半个画面宽。 */
export const cutAt = (p: number) => mix(-1.25, 1.25, clamp((p - 1.52) / 1.02));

/** 与刷新率无关的跟随；长距离时限制步长，滚轮再快也看得清方块的去向。 */
export function follow(current: number, goal: number, dt: number, ms: number) {
  if (Math.abs(goal - current) < 0.0002 || ms <= 0) return goal;
  const next = mix(current, goal, 1 - Math.exp(-Math.max(0, dt) / ms));
  const step = clamp(dt, 0, 50) * (0.0042 + 0.0011 * Math.abs(goal - current));
  return clamp(next, current - step, current + step);
}
