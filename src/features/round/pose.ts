/**
 * 编舞：给定滚动位置 p 和画幅比，算出那个圆在哪里、多大。
 * 只有纯计算，滚轮倒回时一切沿原路返回。
 * 坐标约定：画面半高为 1，半宽为画幅比。
 */
import { clamp, DREAM, ease, END, mix, smooth, track, WORKS_AT, WORKS_END } from './score.ts';

export type Rect = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };
export type Disc = Point & { r: number };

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
  return {
    phone,
    small,
    low,
    type: { r: phone ? 0.17 : cap(0.31, 0.24) },
    lens: { x: phone ? 0 : right, y: phone ? up : y, r: phone ? cap(0.42, 0.8) : cap(0.74, 0.5) },
    cut: { x: phone ? 0 : right, y: phone ? up : y, r: phone ? cap(0.26, 0.5) : cap(0.43, 0.29) },
    grade: {
      x: phone ? 0 : right,
      y: phone ? up : y,
      r: phone ? cap(0.3, 0.58) : cap(0.52, 0.35),
    },
    dream: {
      x: phone ? 0 : right,
      y: phone ? up - 0.02 : y,
      r: phone ? cap(0.235, 0.5) : cap(0.39, 0.235),
    },
    plate: { x: phone ? 0 : right, y: phone ? up : y, r: phone ? cap(0.4, 0.8) : cap(0.74, 0.5) },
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

/** 排版一章里，圆在文字中间自己走的路线。 */
export function stroll(p: number, a: number, l: Layout): Disc {
  const t = clamp((p - 1.95) / 1.35);
  const phone = l.phone;
  return {
    x: track(t, [
      [0, 0.52 * a],
      [0.42, phone ? -0.42 * a : 0.05 * a],
      [0.8, phone ? 0.36 * a : -0.5 * a],
      [1, l.lens.x],
    ]),
    y: track(t, [
      [0, phone ? 0.5 : 0.34],
      [0.42, phone ? 0.12 : 0.02],
      [0.8, phone ? -0.12 : -0.2],
      [1, l.lens.y],
    ]),
    r: l.type.r,
  };
}

/** 主圆：每一章的画面都长在它里面。dot 是正文里那个句号，由页面量出来。 */
export function discAt(p: number, a: number, l: Layout, dot: Disc): Disc {
  const keys: [number, Disc][] = [
    [4.72, l.lens],
    [4.98, l.cut],
    [6.12, l.cut],
    [6.42, l.grade],
    [7.42, l.grade],
    [7.72, l.dream],
    [DREAM.to, l.dream],
    [DREAM.plate + 0.16, l.plate],
  ];
  if (p < 1.86) {
    const h = heroOrb(a, l.small),
      t = ease(0.02, 0.92, p);
    // 半径按比例缩，收小的过程才匀速。
    return { x: mix(h.x, dot.x, t), y: mix(h.y, dot.y, t), r: h.r * Math.pow(dot.r / h.r, t) };
  }
  if (p < 3.32) {
    const s = stroll(p, a, l),
      t = ease(1.86, 2.2, p),
      g = ease(3.12, 3.32, p);
    return {
      x: mix(mix(dot.x, s.x, t), l.lens.x, g),
      y: mix(mix(dot.y, s.y, t), l.lens.y, g),
      r: mix(mix(dot.r, s.r, t), l.lens.r, g),
    };
  }
  if (p < 4.72) return { ...l.lens };
  const of = (k: 'x' | 'y' | 'r') =>
    track(
      p,
      keys.map(([at, d]) => [at, d[k]] as const),
    );
  return { x: of('x'), y: of('y'), r: of('r') };
}

/** 七件作品各有自己的位置和大小，side 是文字所在的一侧。 */
const WALL = [
  { x: 0.4, y: 0.0, h: 0.8, side: 'left' },
  { x: -0.36, y: 0.03, h: 0.74, side: 'right' },
  { x: 0.3, y: -0.02, h: 0.84, side: 'left' },
  { x: -0.44, y: 0, h: 0.8, side: 'right' },
  { x: 0.46, y: 0.02, h: 0.86, side: 'left' },
  { x: -0.32, y: 0.0, h: 0.76, side: 'right' },
  { x: 0.38, y: 0, h: 0.82, side: 'left' },
] as const;
export const sideOf = (index: number) => WALL[index].side;
export const COVER = 640 / 820;

export function printAt(index: number, a: number, l: Layout): Rect {
  const w = WALL[clamp(index, 0, WALL.length - 1)];
  if (l.phone) {
    const h = Math.min(l.low ? 0.37 : 0.46, (a * 0.74) / COVER);
    return { x: w.x * a * 0.34, y: l.low ? 0.4 : 0.3, w: h * COVER, h };
  }
  const h = Math.min(l.low ? w.h * 0.88 : w.h, (a * 0.36) / COVER);
  return { x: w.x * a, y: l.low ? w.y - 0.08 : w.y, w: h * COVER, h };
}
/** 同一件作品的另外三个局部，围在主图外侧，前后错开，随滚动以不同速度经过。 */
export function sidesAt(index: number, local: number, a: number, l: Layout) {
  const r = printAt(index, a, l),
    out = r.x > 0 ? 1 : -1,
    t = local - 0.4;
  const k = l.phone ? 0.5 : 1;
  return [
    { x: r.x + out * r.w * 1.42, y: r.y + 0.34 + t * 0.5 * k, z: -0.55, h: r.h * 0.62 },
    {
      x: r.x + out * r.w * 1.16,
      y: r.y - (l.phone ? 0.2 : 0.52) + t * 1.15 * k,
      z: 0.34,
      h: r.h * 0.36,
    },
    {
      x: r.x - out * r.w * 1.12,
      y: r.y - (l.phone ? 0.16 : 0.56) + t * 0.4 * k,
      z: -0.25,
      h: r.h * 0.42,
    },
  ];
}

/**
 * 白色的光点。主圆装着画面的时候，它退到边上当指针：
 * 镜头上的光圈刻度、片盘的定格位、调色的光点。
 */
export function beadAt(p: number, disc: Disc, tint: Point, l: Layout) {
  const r = l.phone ? 0.02 : 0.026;
  const born = ease(3.68, 3.86, p);
  const rim = mix(1.0, 1.05, born);
  const top = { x: disc.x, y: disc.y + disc.r * rim + r };
  const puck = { x: disc.x + tint.x * disc.r, y: disc.y + tint.y * disc.r };
  const t = ease(6.1, 6.4, p);
  // 调完色，光点回到圆心，长大，把画面重新盖成一团白光。
  const grow = ease(7.3, 7.68, p);
  return {
    x: mix(mix(top.x, puck.x, t), disc.x, ease(7.2, 7.36, p)),
    y: mix(mix(top.y, puck.y, t), disc.y, ease(7.2, 7.36, p)),
    r: mix(r * mix(1, 1.25, t), disc.r, grow) * born,
    on: p > 3.68 && p < DREAM.from + 0.3,
  };
}

/** 收尾：最后一件作品的像素聚成一颗光，落进标题的句号里。 */
export function finaleAt(p: number, a: number, l: Layout, dot: Disc): Disc {
  const from = printAt(6, a, l),
    t = ease(WORKS_END + 0.28, END - 0.12, p);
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
  if (p < 10.3) return disc;
  if (p < WORKS_AT - 0.2) {
    const t = smooth(10.3, 10.7, p);
    return {
      x: mix(disc.x, l.ball.x, t),
      y: mix(disc.y, l.ball.y, t),
      r: mix(disc.r, l.ball.r, t),
    };
  }
  if (p < WORKS_END + 0.2) {
    const r = printAt(index, a, l);
    return { x: r.x, y: r.y, r: r.w };
  }
  return end;
}
