/**
 * 总谱：一个圆从头走到尾，每一章换一个身份。
 * 滚动位置 p 以「屏」计；每一段动作在 p 上的起止都写在这里，画面与文字读同一份数据。
 */
export const SCENES = [
  'hero',
  'me',
  'type',
  'lens',
  'cut',
  'grade',
  'dream',
  'color',
  'pieces',
  'contact',
] as const;
export type SceneId = (typeof SCENES)[number];

export const WORKS = 7;
export const FRAMES = 24; // 片盘上的画格数，也是一秒电影的格数
export const WORKS_AT = 11.95;
export const WORK_STEP = 1.55;
export const WORKS_END = WORKS_AT + WORKS * WORK_STEP;
export const END = WORKS_END + 1.3;

/** 联想一章：翻图从哪里开始、到哪里只剩真盘子。 */
export const DREAM = { from: 7.86, to: 9.6, plate: 9.72 };

/** 点击菜单、地址或标记时停在哪里。 */
export const STOPS: Record<SceneId, number> = {
  hero: 0,
  me: 1.25,
  type: 2.62,
  lens: 4.12,
  cut: 5.45,
  grade: 6.85,
  dream: 8.4,
  color: 11.1,
  pieces: WORKS_AT + 0.6,
  contact: END,
};
/** 每个场景占据的滚动区间，首尾相接。 */
const RANGES: Record<SceneId, [number, number]> = {
  hero: [0, 0.42],
  me: [0.42, 1.92],
  type: [1.92, 3.36],
  lens: [3.36, 4.76],
  cut: [4.76, 6.16],
  grade: [6.16, 7.5],
  dream: [7.5, 10.42],
  color: [10.42, 11.72],
  pieces: [11.72, WORKS_END + 0.2],
  contact: [WORKS_END + 0.2, END + 1],
};
export const rangeOf = (id: SceneId) => RANGES[id];
export const CHAPTERS: [SceneId, string, string][] = [
  ['hero', '开场', 'Opening'],
  ['me', '我', 'Me'],
  ['type', '手艺', 'Craft'],
  ['dream', '联想', 'Imagine'],
  ['pieces', '作品', 'Works'],
  ['contact', '联系', 'Contact'],
];
const ALIAS: Record<string, SceneId> = {
  profile: 'me',
  method: 'type',
  craft: 'type',
  layers: 'lens',
  sorted: 'color',
  diffuse: 'dream',
  world: 'dream',
  ai: 'dream',
  planet: 'color',
  rolls: 'pieces',
  archive: 'pieces',
  evidence: 'pieces',
  footer: 'contact',
};
const PARENT: Partial<Record<SceneId, SceneId>> = {
  lens: 'type',
  cut: 'type',
  grade: 'type',
  color: 'pieces',
};

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function smooth(lo: number, hi: number, v: number) {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
}
export function ease(lo: number, hi: number, v: number) {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** 旧地址仍然可用。works 是作品空间的地址，首页里的作品章叫 pieces。 */
export function sceneFor(id: unknown): SceneId | null {
  if (typeof id !== 'string') return null;
  if ((SCENES as readonly string[]).includes(id)) return id as SceneId;
  return Object.hasOwn(ALIAS, id) ? ALIAS[id] : null;
}
export const chapterFor = (id: SceneId): SceneId => PARENT[id] ?? id;
export function sceneAt(p: number): SceneId {
  for (const id of SCENES) if (p < RANGES[id][1]) return id;
  return 'contact';
}
/** 离最近的章节分界还有多远。开头和结尾没有分界。 */
export function fromEdge(p: number) {
  const id = sceneAt(p),
    [from, to] = RANGES[id];
  return Math.min(id === 'hero' ? 9 : p - from, id === 'contact' ? 9 : to - p);
}
/** 减少动态时每章停在哪个姿态：联想与作品仍跟随滚动，但只在成形的画面之间切换。 */
export function rest(p: number) {
  const id = sceneAt(p);
  if (id === 'dream')
    return p > DREAM.to ? DREAM.plate + 0.1 : clamp(p, STOPS.dream - 0.4, DREAM.to);
  if (id === 'pieces') return WORKS_AT + playing(p).index * WORK_STEP + 0.6;
  return STOPS[id];
}
/** 文字的到场与离场。 */
export function presence(p: number, id: SceneId) {
  const [from, to] = RANGES[id];
  const soft = 0.24;
  return {
    enter: id === 'hero' ? 1 : smooth(from + 0.05, from + 0.05 + soft, p),
    leave: id === 'contact' ? 0 : smooth(to - soft - 0.03, to - 0.03, p),
  };
}
export const weight = (v: { enter: number; leave: number }) => v.enter * (1 - v.leave);

/** 关键帧轨道：相邻关键帧之间缓入缓出，停在关键帧上时速度为零。 */
export function track(p: number, keys: readonly (readonly [number, number])[]) {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [b, vb] = keys[i];
    if (p < b) {
      const [a, va] = keys[i - 1];
      return mix(va, vb, ease(a, b, p));
    }
  }
  return keys[keys.length - 1][1];
}

/** 光圈开合：0 全闭，1 全开。先合上吞掉白光，再打开露出画面。 */
export const irisAt = (p: number) =>
  track(p, [
    [3.3, 1.06],
    [3.62, 0.02],
    [3.7, 0.02],
    [4.12, 0.74],
    [4.44, 0.74],
    [4.7, 1.06],
  ]);
/** 片盘转过的格数。结束时一定停在最后一格，下一章接着给它调色。 */
export const reelAt = (p: number) => ease(4.86, 6.06, p) * (FRAMES - 1);
/** 联想翻到第几张。count 不含最后那只真盘子。 */
export function dreamAt(p: number, count: number) {
  if (p >= DREAM.to) return count - 1 + smooth(DREAM.to, DREAM.plate, p);
  // 起步慢，让人看清「圆没有动」，随后越翻越快。
  const t = clamp((p - DREAM.from) / (DREAM.to - DREAM.from));
  return (count - 1) * (0.55 * t + 0.45 * t * t);
}

export function playing(p: number) {
  const u = clamp((p - WORKS_AT) / WORK_STEP, 0, WORKS);
  const index = Math.min(WORKS - 1, Math.floor(u));
  return { index, local: u - index, u };
}
/**
 * 像素换位：第 stage 张画面已经换到下一张的多少。
 * 0 盘子，1 色球，2–8 七件作品，9 收成一点。
 */
export function pixelsAt(p: number): { from: number; to: number; t: number } {
  if (p < 11.62) return { from: 0, to: 1, t: clamp((p - 10.2) / 0.6) };
  const first = WORKS_AT + 0.34;
  if (p < first) return { from: 1, to: 2, t: clamp((p - 11.62) / (first - 11.62)) };
  const { index, local } = playing(p);
  if (p >= WORKS_END - 0.1)
    return { from: WORKS + 1, to: WORKS + 2, t: clamp((p - WORKS_END + 0.1) / 0.55) };
  // 每件作品停留到 0.84，余下的路程用来换位，跨过分界后再落定。
  const gate = local * WORK_STEP;
  const lead = WORK_STEP * 0.18,
    tail = 0.34;
  if (gate > WORK_STEP - lead && index < WORKS - 1)
    return { from: index + 2, to: index + 3, t: (gate - WORK_STEP + lead) / (lead + tail) };
  if (gate < tail && index > 0)
    return { from: index + 1, to: index + 2, t: (gate + lead) / (lead + tail) };
  return { from: index + 2, to: index + 2, t: 1 };
}
export const workStop = (index: number) => WORKS_AT + clamp(index, 0, WORKS - 1) * WORK_STEP + 0.6;

/** 与刷新率无关的跟随；长距离时限制步长，滚轮再快也看得清圆的去向。 */
export function follow(current: number, goal: number, dt: number, ms: number) {
  if (Math.abs(goal - current) < 0.0002 || ms <= 0) return goal;
  const next = mix(current, goal, 1 - Math.exp(-Math.max(0, dt) / ms));
  const step = clamp(dt, 0, 50) * (0.0042 + 0.0011 * Math.abs(goal - current));
  return clamp(next, current - step, current + step);
}
