/**
 * 编舞：给定滚动位置 p 和画幅比，算出那个圆在哪里、多大。
 * 只有纯计算，滚轮倒回时一切沿原路返回。
 * 坐标约定：画面半高为 1，半宽为画幅比。
 */
import {
  clamp,
  DREAM,
  ease,
  END,
  FORM,
  LATER_AT,
  LATER_END,
  MATTER,
  mix,
  smooth,
  track,
  WALL,
} from './score.ts';

export type Rect = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };
export type Disc = Point & { r: number };

/** 海报的宽高比，以及「留白」那一张里圆的半径，以海报宽度为 1。 */
export const SHEET = 5 / 7;
export const SEED_R = 0.17;

/**
 * small 与英雄页 CSS 光斑的分档一致，按宽度判断，和竖屏布局是两回事。
 * low 是很矮的窗口：顶栏占去的比例大，画面整体收小并下移一点。
 */
export function layout(aspect: number, small = aspect < 0.8, low = false) {
  const a = aspect,
    phone = a < 0.8,
    narrow = a < 1.25;
  const right = (narrow ? 0.4 : 0.42) * a;
  const cap = (v: number, k: number) => Math.min(low ? v * (phone ? 0.78 : 0.88) : v, a * k);
  const y = low ? -0.09 : 0,
    up = low ? 0.4 : 0.27;
  const at = (big: number, wide: number, tall: number, slim: number) => ({
    x: phone ? 0 : right,
    y: phone ? up : y,
    r: phone ? cap(tall, slim) : cap(big, wide),
  });
  return {
    phone,
    small,
    low,
    /** 雕塑：r 是半个字的边长，正对时大，转到墙角时要让出两面影子。 */
    form: {
      ...at(0.56, 0.34, 0.36, 0.62),
      corner: phone ? cap(0.25, 0.4) : cap(0.4, 0.2),
    },
    /** 铺满屏幕的第一张海报里，圆有多大。 */
    flood: { x: 0, y: 0, r: 2 * SEED_R * Math.max(a, SHEET) },
    matter: at(0.62, 0.42, 0.4, 0.74),
    dream: { ...at(0.39, 0.235, 0.235, 0.5), y: phone ? up - 0.02 : y },
    blank: at(0.7, 0.47, 0.4, 0.8),
    ball: {
      x: 0,
      y: phone ? (low ? 0.26 : 0.16) : 0.03,
      r: phone ? cap(0.42, 0.84) : cap(0.72, 0.46),
    },
  };
}
export type Layout = ReturnType<typeof layout>;

/** 英雄页那团光，与页面里原有的 CSS 光斑同心同径。 */
export const heroOrb = (aspect: number, small: boolean): Disc => ({
  x: ((small ? 0.88 : 0.85) * 2 - 1) * aspect,
  y: -0.04,
  r: Math.min(1.85, 1.38 * aspect),
});

/** 雕塑一章里，圆是一盏灯，绕着雕塑走。turn 是人走到了哪一面。 */
export function lampOf(turn: number, l: Layout): Disc {
  const a = (turn - 0.5) * 1.5,
    f = l.form;
  return {
    x: f.x + Math.sin(a) * f.r * (l.phone ? 1.1 : 1.5),
    y: Math.min(0.8, f.y + f.r * 1.42 + Math.cos(a) * 0.06),
    r: l.phone ? 0.03 : 0.045,
  };
}

/** 主圆：每一章都由它变出来。dot 是正文里那个圆，由页面量出来；海报一章里由海报自己画圆。 */
export function discAt(p: number, a: number, l: Layout, dot: Disc, turn: number): Disc {
  if (p < 1.86) {
    const h = heroOrb(a, l.small),
      t = ease(0.02, 0.92, p);
    // 半径按比例缩，收小的过程才匀速。
    return { x: mix(h.x, dot.x, t), y: mix(h.y, dot.y, t), r: h.r * Math.pow(dot.r / h.r, t) };
  }
  if (p < WALL.flood) {
    const lamp = lampOf(turn, l),
      t = ease(1.86, FORM.born, p),
      g = ease(FORM.to - 0.12, WALL.flood - 0.06, p);
    const r = dot.r * Math.pow(lamp.r / dot.r, t);
    return {
      x: mix(mix(dot.x, lamp.x, t), l.flood.x, g),
      y: mix(mix(dot.y, lamp.y, t), l.flood.y, g),
      r: r * Math.pow(l.flood.r / r, g),
    };
  }
  if (p < WALL.to) return { ...l.matter };
  const keys: [number, Disc][] = [
    [MATTER.to, l.matter],
    [DREAM.from - 0.14, l.dream],
    [DREAM.to, l.dream],
    [DREAM.blank + 0.2, l.blank],
  ];
  const of = (k: 'x' | 'y' | 'r') =>
    track(
      p,
      keys.map(([at, d]) => [at, d[k]] as const),
    );
  return { x: of('x'), y: of('y'), r: of('r') };
}

/** 七张画面各有自己的位置和大小。wide 是横图，side 是文字所在的一侧。 */
const HANG = [
  { x: 0.42, y: 0, h: 0.86, wide: false, side: 'left' },
  { x: -0.3, y: 0.1, h: 0.66, wide: true, side: 'right' },
  { x: 0.3, y: -0.02, h: 0.7, wide: true, side: 'left' },
  { x: -0.44, y: 0, h: 0.86, wide: false, side: 'right' },
  { x: 0.3, y: 0.06, h: 0.68, wide: true, side: 'left' },
  { x: -0.4, y: 0, h: 0.88, wide: false, side: 'right' },
  { x: 0.44, y: 0, h: 0.84, wide: false, side: 'left' },
] as const;
export const sideOf = (index: number) => HANG[index].side;
export const isWide = (index: number) => HANG[index].wide;
/** 竖图的宽高比，横图正好反过来，两种画面的像素数才一样多。 */
export const COVER = 4 / 5;

export function printAt(index: number, a: number, l: Layout): Rect {
  const w = HANG[clamp(index, 0, HANG.length - 1)],
    ratio = w.wide ? 1 / COVER : COVER;
  if (l.phone) {
    const h = Math.min(l.low ? 0.37 : 0.46, (a * (w.wide ? 0.9 : 0.78)) / ratio);
    return { x: w.x * a * (w.wide ? 0.1 : 0.3), y: l.low ? 0.4 : 0.3, w: h * ratio, h };
  }
  const h = Math.min(l.low ? w.h * 0.88 : w.h, (a * (w.wide ? 0.5 : 0.38)) / ratio);
  return { x: w.x * a, y: l.low ? w.y - 0.08 : w.y, w: h * ratio, h };
}

/** 收尾：最后一张画面的像素聚成一颗光，落进标题的句号里。 */
export function finaleAt(p: number, a: number, l: Layout, dot: Disc): Disc {
  const from = printAt(HANG.length - 1, a, l),
    t = ease(LATER_END + 0.28, END - 0.12, p);
  const r0 = 0.2;
  return {
    x: mix(from.x, dot.x, t),
    y: mix(from.y, dot.y, t),
    r: r0 * Math.pow(dot.r / r0, t),
  };
}
/** 任意时刻画面里最亮的那个东西，标题的字重跟着它走。 */
export function lampAt(
  p: number,
  a: number,
  l: Layout,
  disc: Disc,
  index: number,
  end: Disc,
): Disc {
  if (p < 11.5) return disc;
  if (p < LATER_AT - 0.2) {
    const t = smooth(11.5, 11.9, p);
    return {
      x: mix(disc.x, l.ball.x, t),
      y: mix(disc.y, l.ball.y, t),
      r: mix(disc.r, l.ball.r, t),
    };
  }
  if (p < LATER_END + 0.2) {
    const r = printAt(index, a, l);
    return { x: r.x, y: r.y, r: Math.min(r.w, r.h) };
  }
  return end;
}
