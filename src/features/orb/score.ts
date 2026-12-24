import { STRIPS } from './assets.ts';

/**
 * 总谱：一颗光从头走到尾。
 * 滚动位置 p 以「屏」计；每一段动作在 p 上的起止都写在这里，画面与文字读同一份数据。
 */
export const SCENES = [
  'hero',
  'profile',
  'diffuse',
  'layers',
  'world',
  'planet',
  'rolls',
  'contact',
] as const;
export type SceneId = (typeof SCENES)[number];

export const WORKS = STRIPS.length;
export const STEPS = 32; // 真实去噪步数，画面共 33 张（含起点噪声）
export const WORKS_AT = 8.1;
export const WORK_STEP = 2.1;
export const WORKS_END = WORKS_AT + WORKS * WORK_STEP;
export const END = WORKS_END + 1.3;

/** 点击菜单、地址或标记时停在哪里。 */
export const STOPS: Record<SceneId, number> = {
  hero: 0,
  profile: 1.12,
  diffuse: 2.82,
  layers: 4.45,
  world: 5.85,
  planet: 7,
  rolls: WORKS_AT + 0.34,
  contact: END,
};
/** 每个场景占据的滚动区间，首尾相接。 */
const RANGES: Record<SceneId, [number, number]> = {
  hero: [0, 0.42],
  profile: [0.42, 1.7],
  diffuse: [1.7, 3.72],
  layers: [3.72, 5.08],
  world: [5.08, 6.56],
  planet: [6.56, 7.62],
  rolls: [7.62, WORKS_END + 0.3],
  contact: [WORKS_END + 0.3, END + 1],
};
export const CHAPTERS: [SceneId, string, string][] = [
  ['hero', '开场', 'Opening'],
  ['profile', '人', 'Person'],
  ['diffuse', '噪声', 'Noise'],
  ['layers', '分层', 'Layers'],
  ['world', '世界', 'World'],
  ['rolls', '长卷', 'Longform'],
  ['contact', '联系', 'Contact'],
];
const ALIAS: Record<string, SceneId> = {
  method: 'diffuse',
  archive: 'diffuse',
  ai: 'diffuse',
  sorted: 'layers',
  evidence: 'rolls',
  footer: 'contact',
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

/** 旧地址仍然可用。 */
export function sceneFor(id: unknown): SceneId | null {
  if (typeof id !== 'string') return null;
  if ((SCENES as readonly string[]).includes(id)) return id as SceneId;
  return Object.hasOwn(ALIAS, id) ? ALIAS[id] : null;
}
export const chapterFor = (id: SceneId): SceneId => (id === 'planet' ? 'world' : id);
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
/** 减少动态时每章停在哪个姿态：去噪与走片仍跟随滚动，其余停在章节位置。 */
export function rest(p: number) {
  const id = sceneAt(p);
  if (id === 'diffuse') return clamp(p, 2.4, 3.3);
  if (id === 'rolls') return clamp(p, WORKS_AT, WORKS_END);
  return STOPS[id];
}
/** 文字的到场与离场。 */
export function presence(p: number, id: SceneId) {
  const [from, to] = RANGES[id];
  const soft = 0.26;
  return {
    enter: id === 'hero' ? 1 : smooth(from + 0.04, from + 0.04 + soft, p),
    leave: id === 'contact' ? 0 : smooth(to - soft - 0.02, to - 0.02, p),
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

/** 去噪进度，单位是步。0 是纯噪声，32 是成图。 */
export const denoiseAt = (p: number) => clamp((p - 2.26) / 1.02) * STEPS;
/** 球切成片：0 是完整的球，1 是全部散开。 */
export const sliceAt = (p: number) => ease(1.98, 2.36, p);
/** 三张图层沿视线拉开的程度。 */
export const splitAt = (p: number) => ease(3.76, 4.22, p) * (1 - ease(4.72, 5.04, p));

/** 长卷：七张图首尾相接成一条片子，F 是已经放出的长度。 */
export function film(ratios: readonly number[], width: number, gap: number) {
  const starts: number[] = [];
  let total = 0;
  for (const ratio of ratios) {
    starts.push(total);
    total += ratio * width + gap;
  }
  return { starts, total, lengths: ratios.map((r) => r * width) };
}
export function playing(p: number) {
  const u = clamp((p - WORKS_AT) / WORK_STEP, 0, WORKS);
  const index = Math.min(WORKS - 1, Math.floor(u));
  return { index, local: u - index, u };
}
/** 每件作品占同样长的滚动距离，与长图本身的高度无关。 */
export function filmAt(p: number, f: ReturnType<typeof film>) {
  const { index, local } = playing(p);
  const next = index + 1 < f.starts.length ? f.starts[index + 1] : f.total;
  return mix(f.starts[index], next, local);
}
export const workStop = (index: number) => WORKS_AT + clamp(index, 0, WORKS - 1) * WORK_STEP + 0.34;

/** 与刷新率无关的跟随；长距离时限制步长，滚轮再快也看得清光的去向。 */
export function follow(current: number, goal: number, dt: number, ms: number) {
  if (Math.abs(goal - current) < 0.0002 || ms <= 0) return goal;
  const next = mix(current, goal, 1 - Math.exp(-Math.max(0, dt) / ms));
  const step = clamp(dt, 0, 50) * (0.0042 + 0.0011 * Math.abs(goal - current));
  return clamp(next, current - step, current + step);
}

/** 透视到小行星：投影中心从球心后退到球面，返回某个屏幕半径对应的视线夹角。 */
export function lensAngle(rho: number, focal: number, back: number) {
  const k = rho / (focal * (1 + back));
  return Math.atan(k) + Math.asin(clamp((k * back) / Math.hypot(1, k), -1, 1));
}
