import { WORKS } from './score.ts';

export type Grid = { cols: number; rows: number; count: number; aspect: number };

/** 列数是 7 的倍数，行数是 4 的倍数：同一面墙可以整齐地裂成七座长碑，每座四段切片。 */
export function gridFor(width: number, height: number): Grid {
  const aspect = Math.max(0.2, width / Math.max(1, height));
  const rows = aspect < 0.8 ? 88 : aspect > 1.9 ? 64 : 72;
  const cols = Math.max(35, Math.round((aspect * rows) / WORKS) * WORKS);
  return { cols, rows, count: cols * rows, aspect };
}

/** 方块在长碑中的位置：所属作品、碑内列、整张长图中的切片。 */
export function towerCell(col: number, row: number, { cols, rows }: Grid) {
  const span = cols / WORKS;
  const work = Math.floor(col / span);
  const segment = Math.floor((row * 4) / rows);
  return { work, column: col - work * span, segment, line: row - (segment * rows) / 4 };
}

/** 由种子决定的稳定随机数，每次打开得到同一套飞行路线。 */
export function noise(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 把图 A 的方块按明暗排队，对应到图 B 的明暗次序。
 * 返回每个方块的新格子编号。它是一个排列：没有方块被复制，也没有方块消失。
 */
export function reorder(from: ArrayLike<number>, to: ArrayLike<number>, seed = 7) {
  const n = from.length;
  if (to.length !== n) throw new Error('Both pictures need the same number of blocks.');
  const rank = (light: ArrayLike<number>, salt: number) => {
    const random = noise(seed + salt);
    const keys = Float32Array.from({ length: n }, (_, i) => light[i] + (random() - 0.5) * 0.018);
    return Uint32Array.from({ length: n }, (_, i) => i).sort((a, b) => keys[a] - keys[b]);
  };
  const a = rank(from, 1),
    b = rank(to, 2);
  const target = new Uint32Array(n);
  for (let i = 0; i < n; i++) target[a[i]] = b[i];
  return target;
}

/** 图片铺满画面时，墙面坐标到图片坐标的缩放和偏移。 */
export function cover(imageAspect: number, wallAspect: number, focusX = 0.5, focusY = 0.5) {
  const sx = imageAspect > wallAspect ? wallAspect / imageAspect : 1;
  const sy = imageAspect > wallAspect ? 1 : imageAspect / wallAspect;
  return [sx, sy, (1 - sx) * focusX, (1 - sy) * focusY] as const;
}

const wide = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;
/** 估算字宽，用来决定一行、两行还是三行能把字放得最大。 */
export function layoutWord(text: string, boxW: number, boxH: number) {
  const chars = Array.from(text);
  const width = (line: string[]) => line.reduce((n, c) => n + (wide.test(c) ? 1 : 0.68), 0);
  let best = { lines: [text], size: 0 };
  for (let rows = 1; rows <= Math.min(3, chars.length); rows++) {
    const per = Math.ceil(chars.length / rows);
    const lines = Array.from({ length: rows }, (_, i) =>
      chars.slice(i * per, (i + 1) * per),
    ).filter((l) => l.length);
    const size = Math.min(boxW / Math.max(...lines.map(width), 0.68), boxH / (lines.length * 1.04));
    if (size > best.size * 1.08) best = { lines: lines.map((l) => l.join('')), size };
  }
  return best;
}
export function cleanWord(value: string, max = 8) {
  return Array.from(
    value
      .normalize('NFC')
      .replace(/[\p{C}\s]+/gu, ' ')
      .trimStart(),
  )
    .slice(0, max)
    .join('');
}
