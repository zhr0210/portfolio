/**
 * 总谱：一个圆从头走到尾，每一章换一个身份。
 * 滚动位置 p 以「屏」计；每一段动作在 p 上的起止都写在这里，画面与文字读同一份数据。
 */
export const SCENES = [
  'hero',
  'me',
  'form',
  'poster',
  'matter',
  'dream',
  'light',
  'later',
  'contact',
] as const;
export type SceneId = (typeof SCENES)[number];

export const LATER = 7; // 还没发生的设计有几件
export const LATER_AT = 13.35;
export const LATER_STEP = 1.55;
export const LATER_END = LATER_AT + LATER * LATER_STEP;
export const END = LATER_END + 1.3;

/** 雕塑从哪里开始转、海报墙什么时候铺满屏幕、材质换几次，都以这些位置为准。 */
export const FORM = { from: 1.92, born: 2.36, front: 2.7, side: 3.72, to: 4.1 };
export const WALL = { from: 4.04, flood: 4.42, out: 5.2, back: 6.0, to: 6.42 };
export const MATTER = { from: 6.36, to: 8.5 };
/** 联想一章：翻图从哪里开始、到哪里只剩一个空白的圆。 */
export const DREAM = { from: 8.96, to: 10.8, blank: 10.92 };
/** 白光从哪里拆开，像素从哪里开始拼第一张画面。 */
export const BREAK = { from: 11.4, ball: 12.0, print: 12.98 };

/** 点击菜单、地址或标记时停在哪里。 */
export const STOPS: Record<SceneId, number> = {
  hero: 0,
  me: 1.25,
  form: 3.21,
  poster: 5.6,
  matter: 7.0,
  dream: 9.55,
  light: 12.45,
  later: LATER_AT + 0.6,
  contact: END,
};
/** 每个场景占据的滚动区间，首尾相接。 */
const RANGES: Record<SceneId, [number, number]> = {
  hero: [0, 0.42],
  me: [0.42, 1.92],
  form: [1.92, 4.2],
  poster: [4.2, 6.3],
  matter: [6.3, 8.66],
  dream: [8.66, 11.62],
  light: [11.62, 13.08],
  later: [13.08, LATER_END + 0.2],
  contact: [LATER_END + 0.2, END + 1],
};
export const CHAPTERS: [SceneId, string, string][] = [
  ['hero', '开场', 'Opening'],
  ['me', '我', 'Me'],
  ['form', '设计', 'Design'],
  ['dream', '联想', 'Imagine'],
  ['later', '以后', 'Later'],
  ['contact', '联系', 'Contact'],
];
const ALIAS: Record<string, SceneId> = {
  profile: 'me',
  method: 'form',
  craft: 'form',
  type: 'form',
  layers: 'poster',
  lens: 'poster',
  cut: 'poster',
  grade: 'matter',
  diffuse: 'dream',
  world: 'dream',
  ai: 'dream',
  sorted: 'light',
  planet: 'light',
  color: 'light',
  rolls: 'later',
  archive: 'later',
  evidence: 'later',
  pieces: 'later',
  footer: 'contact',
};
const PARENT: Partial<Record<SceneId, SceneId>> = {
  poster: 'form',
  matter: 'form',
  light: 'later',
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

/** 旧地址仍然可用。works 是作品空间的地址，不归首页管。 */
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
/** 减少动态时每章停在哪个姿态：联想与以后仍跟随滚动，但只在成形的画面之间切换。 */
export function rest(p: number) {
  const id = sceneAt(p);
  if (id === 'dream')
    return p > DREAM.to ? DREAM.blank + 0.2 : clamp(p, STOPS.dream - 0.4, DREAM.to);
  if (id === 'matter') return MATTER_STOPS[Math.round(matterAt(p))];
  if (id === 'later') return LATER_AT + playing(p).index * LATER_STEP + 0.6;
  return STOPS[id];
}
/** 文字的到场与离场。海报铺满屏幕时，标题要等墙面退开才出现。 */
export function presence(p: number, id: SceneId) {
  const [from, to] = RANGES[id];
  const soft = 0.24,
    late = id === 'poster' ? 0.82 : 0.05,
    early = id === 'poster' ? 0.26 : 0.03;
  return {
    enter: id === 'hero' ? 1 : smooth(from + late, from + late + soft, p),
    leave: id === 'contact' ? 0 : smooth(to - soft - early, to - early, p),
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

/** 绕着雕塑走多少：0 正对第一个字，1 正对第二个字。中途在转角停一下，两面影子都看得见。 */
export const turnAt = (p: number) =>
  track(p, [
    [FORM.front, 0],
    [3.1, 0.5],
    [3.36, 0.5],
    [FORM.side, 1],
  ]);
/** 材质从第几种走到第几种，整数时停稳。 */
export const matterAt = (p: number) =>
  track(p, [
    [6.7, 0],
    [6.94, 1],
    [7.1, 1],
    [7.34, 2],
    [7.5, 2],
    [7.74, 3],
    [7.9, 3],
    [8.14, 4],
  ]);
export const MATTER_STOPS = [6.62, 7.02, 7.42, 7.82, 8.3];
/** 联想翻到第几张。count 不含最后那个空白的圆。 */
export function dreamAt(p: number, count: number) {
  if (p >= DREAM.to) return count - 1 + smooth(DREAM.to, DREAM.blank, p);
  // 起步慢，让人看清「圆没有动」，随后越翻越快。
  const t = clamp((p - DREAM.from) / (DREAM.to - DREAM.from));
  return (count - 1) * (0.55 * t + 0.45 * t * t);
}

export function playing(p: number) {
  const u = clamp((p - LATER_AT) / LATER_STEP, 0, LATER);
  const index = Math.min(LATER - 1, Math.floor(u));
  return { index, local: u - index, u };
}
/**
 * 像素换位：第 from 张画面已经换到第 to 张的多少。
 * 0 白光，1 色球，2–8 七张画面，9 收成一点。
 */
export function pixelsAt(p: number): { from: number; to: number; t: number } {
  if (p < BREAK.print) return { from: 0, to: 1, t: clamp((p - BREAK.from) / 0.6) };
  const first = LATER_AT + 0.34;
  if (p < first) return { from: 1, to: 2, t: clamp((p - BREAK.print) / (first - BREAK.print)) };
  const { index, local } = playing(p);
  if (p >= LATER_END - 0.1)
    return { from: LATER + 1, to: LATER + 2, t: clamp((p - LATER_END + 0.1) / 0.55) };
  // 每张画面停留到 0.82，余下的路程用来换位，跨过分界后再落定。
  const gate = local * LATER_STEP,
    lead = LATER_STEP * 0.18,
    tail = 0.34;
  if (gate > LATER_STEP - lead && index < LATER - 1)
    return { from: index + 2, to: index + 3, t: (gate - LATER_STEP + lead) / (lead + tail) };
  if (gate < tail && index > 0)
    return { from: index + 1, to: index + 2, t: (gate + lead) / (lead + tail) };
  return { from: index + 2, to: index + 2, t: 1 };
}
export const laterStop = (index: number) =>
  LATER_AT + clamp(index, 0, LATER - 1) * LATER_STEP + 0.6;

/** 与刷新率无关的跟随；长距离时限制步长，滚轮再快也看得清圆的去向。 */
export function follow(current: number, goal: number, dt: number, ms: number) {
  if (Math.abs(goal - current) < 0.0002 || ms <= 0) return goal;
  const next = mix(current, goal, 1 - Math.exp(-Math.max(0, dt) / ms));
  const step = clamp(dt, 0, 50) * (0.0042 + 0.0011 * Math.abs(goal - current));
  return clamp(next, current - step, current + step);
}
