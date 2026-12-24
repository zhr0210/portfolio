/**
 * 编舞：给定滚动位置 p 和画幅比，算出光、人像、切片、图层、全景与长卷各自的位置。
 * 只有纯计算，滚轮倒回时每个物体都沿原路返回。
 */
import {
  clamp,
  denoiseAt,
  ease,
  filmAt,
  mix,
  sliceAt,
  smooth,
  splitAt,
  STEPS,
  track,
  WORKS_AT,
  WORKS_END,
  END,
  type film,
} from './score.ts';

export type Rect = { x: number; y: number; w: number; h: number };
export type Point = { x: number; y: number };

/** 成图在全景里的取景：垂直视角与俯角，与离线投影时用的数值一致。 */
export const PICTURE = { half: Math.tan((78 / 360) * Math.PI), pitch: -0.41 };
/** 人像图里脸的位置（0–1）。 */
const FACE = { x: 0.4, y: 0.3 };

/** small 与英雄页 CSS 光斑的分档一致，按宽度判断，和竖屏布局是两回事。 */
export function layout(aspect: number, small = aspect < 0.8) {
  const a = aspect,
    phone = a < 0.8,
    narrow = a < 1.25;
  const half = phone ? 0.78 : 1.02;
  const person: Rect = {
    x: phone ? 0.09 : (narrow ? 0.34 : 0.4) * a,
    y: phone ? 0.16 : -0.14,
    w: half * 0.576,
    h: half,
  };
  const head: Point = {
    x: person.x + (FACE.x - 0.5) * 2 * person.w,
    y: person.y + (0.5 - FACE.y) * 2 * person.h,
  };
  return {
    phone,
    small,
    person,
    head,
    moon: phone ? 0.4 : 0.74,
    lamp: phone ? 0.055 : 0.075,
    ball: phone ? 0.36 : Math.min(0.68, a * 0.62),
    disc: {
      big: phone ? 0.4 : Math.min(0.66, a * 0.6),
      small: phone ? 0.24 : 0.41,
      gap: phone ? 0.055 : 0.098,
      room: phone ? 0.34 : 0.6,
      final: phone ? 0.42 : Math.min(0.8, a * 0.8),
      y: phone ? 0.2 : 0.09,
    },
    stack: {
      x: phone ? 0 : -0.31 * a,
      y: phone ? 0.27 : -0.02,
      r: phone ? 0.33 : Math.min(0.6, a * 0.38),
      gap: phone ? 0.34 : Math.min(0.6, a * 0.36),
      yaw: phone ? 0.66 : 0.72,
      pitch: phone ? 0.2 : 0.16,
    },
    planet: { x: 0, y: phone ? 0.04 : -0.02, r: phone ? 0.38 : Math.min(0.58, a * 0.4) },
    reel: {
      x: phone ? 0.05 : 0.36 * a,
      y: phone ? -0.02 : -0.5,
      r: phone ? 0.27 : Math.min(0.6, a * 0.42),
      width: phone ? 0.42 : Math.min(0.62, a * 0.44),
    },
  };
}
export type Layout = ReturnType<typeof layout>;

/** 英雄页那团光，与页面里原有的 CSS 光斑同心同径。 */
export const heroOrb = (aspect: number, small: boolean) => ({
  x: ((small ? 0.88 : 0.85) * 2 - 1) * aspect,
  y: -0.04,
  r: Math.min(1.85, 1.38 * aspect),
});

/** 人像从英雄页的位置走到章节位置。 */
export function personAt(p: number, from: Rect, l: Layout): Rect {
  const t = ease(0, 0.6, p);
  return {
    x: mix(from.x, l.person.x, t),
    y: mix(from.y, l.person.y, t),
    w: mix(from.w, l.person.w, t),
    h: mix(from.h, l.person.h, t),
  };
}

export function orbAt(p: number, aspect: number, l: Layout, period: Point & { r: number }) {
  const h = heroOrb(aspect, l.small);
  const { head, reel } = l;
  let x: number, y: number, r: number, z: number;
  if (p < 0.62) {
    const t = ease(0, 0.52, p);
    x = mix(h.x, head.x, t);
    y = mix(h.y, head.y, t);
    r = mix(h.r, l.moon, t);
    z = -0.7;
  } else if (p < 6.9) {
    // 月亮收成一盏灯，从脑后绕到脸前，再走到画面中央长大。
    const wide = l.phone ? 0.36 : 0.8,
      near = l.phone ? 0.3 : 0.62;
    x = track(p, [
      [0.62, head.x],
      [0.84, head.x + wide],
      [1.06, head.x - near],
      [1.36, head.x - near],
      [1.84, 0],
    ]);
    y = track(p, [
      [0.62, head.y],
      [0.84, head.y + 0.2],
      [1.06, head.y + 0.2],
      [1.36, head.y + 0.2],
      [1.84, l.disc.y],
    ]);
    r = track(p, [
      [0.62, l.moon],
      [0.9, l.lamp],
      [1.4, l.lamp],
      [1.84, l.ball],
    ]);
    z = track(p, [
      [0.62, -0.7],
      [0.79, 0],
      [0.92, 0.66],
    ]);
  } else {
    const t = ease(WORKS_END + 0.36, END - 0.1, p);
    const k = ease(7.36, WORKS_AT - 0.06, p);
    x = mix(mix(l.planet.x, reel.x, k), period.x, t);
    y = mix(mix(l.planet.y, reel.y, k), period.y, t);
    r = mix(mix(l.planet.r, reel.r, k), period.r, t);
    z = 0;
  }
  const covered = p > 1.98 && p < 7.4;
  return {
    x,
    y,
    z,
    r,
    crisp: ease(0.06, 0.46, p),
    halo: track(p, [
      [0.1, 0.4],
      [0.5, 1],
      [1.7, 1],
      [1.95, 0.35],
      [7.5, 0.35],
      [WORKS_AT, 0.75],
    ]),
    power: covered ? 0 : p > 7 ? smooth(7.42, 7.72, p) : 1,
    front: z > 0,
  };
}

export function slicesAt(p: number) {
  return {
    on: p > 1.62 && p < 3.8,
    fade: smooth(1.66, 1.92, p) * (1 - smooth(3.7, 3.76, p)),
    open: sliceAt(p),
    close: ease(3.34, 3.66, p),
    at: denoiseAt(p),
    done: denoiseAt(p) / STEPS,
  };
}

export function stackAt(p: number, l: Layout) {
  const split = splitAt(p);
  return {
    on: p > 3.68 && p < 5.36,
    split,
    x: l.stack.x * split,
    y: mix(l.disc.y, l.stack.y, split) * (1 - ease(4.74, 5.04, p)),
    r: mix(l.disc.final, l.stack.r, split),
    yaw: l.stack.yaw * split,
    pitch: l.stack.pitch * split,
    gap: l.stack.gap * split,
    fade: 1,
  };
}

export function worldAt(p: number, aspect: number, l: Layout) {
  const enter = ease(5.04, 5.5, p),
    leave = ease(6.22, 6.98, p),
    move = ease(7.36, WORKS_AT - 0.06, p);
  const corner = Math.hypot(aspect, 1) * 1.04;
  const start = l.disc.final / PICTURE.half,
    normal = l.phone ? 1.12 : 1.22;
  const radius = mix(l.planet.r, l.reel.r, move);
  const focal = Math.exp(
    mix(mix(Math.log(start), Math.log(normal), enter), Math.log(radius / 2), leave),
  );
  return {
    on: p > 5.04 && p < WORKS_AT - 0.2,
    hole: mix(l.disc.final, corner, enter) + leave * corner,
    soft: enter * 0.05,
    /** 画面铺满时压暗四周，给文字和顶栏留出底色。 */
    veil: enter * (1 - leave),
    focal,
    back: leave,
    pitch: mix(mix(PICTURE.pitch, l.phone ? -0.56 : -0.35, enter), -Math.PI / 2, leave),
    yaw: ease(5.5, 7.9, p) * 2.2,
    grow: clamp((p - 5.14) / 0.62),
    planet: smooth(0.35, 0.85, leave),
    white: smooth(7.4, 7.74, p),
    fade: 1 - smooth(7.72, 7.84, p),
    x: mix(l.planet.x, l.reel.x, move) * leave,
    y: mix(l.planet.y, l.reel.y, move) * leave,
    look: smooth(5.36, 5.6, p) * (1 - smooth(6.16, 6.4, p)),
  };
}

export function reelAt(p: number, f: ReturnType<typeof film>) {
  return {
    on: p > 7.36 && p < WORKS_END + 0.75,
    front: filmAt(p, f) + smooth(WORKS_END, WORKS_END + 0.6, p) * 3.2 * (p > WORKS_END ? 1 : 0),
    wrap: (i: number) => ease(7.38 + i * 0.05, 7.78 + i * 0.05, p),
  };
}
