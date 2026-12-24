/**
 * 雕塑的两张底稿：把一个字变成「离笔画边缘有多远」。
 * 两张底稿一正一侧相交，就是那件雕塑，所以任意两个字都能做。
 */
export const GRID = 256;
/** 底稿比字大一圈，边缘才有余量。字占 ±1，底稿覆盖 ±SPAN。 */
export const SPAN = 1.18;

/** 一维距离变换，Felzenszwalb 的抛物线下包络。 */
function edt(f: Float64Array, n: number, out: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  for (let q = 0, i = 0; q < n; q++) {
    while (z[i + 1] < q) i++;
    const r = v[i];
    out[q] = f[r] + (q - r) * (q - r);
  }
}
function transform(grid: Float64Array, n: number) {
  const f = new Float64Array(n),
    d = new Float64Array(n),
    v = new Int32Array(n),
    z = new Float64Array(n + 1);
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) f[y] = grid[y * n + x];
    edt(f, n, d, v, z);
    for (let y = 0; y < n; y++) grid[y * n + x] = d[y];
  }
  for (let y = 0; y < n; y++) {
    f.set(grid.subarray(y * n, y * n + n));
    edt(f, n, d, v, z);
    grid.set(d, y * n);
  }
}
/** 墨水图（0–1）变成有向距离，单位是半个字。笔画里面为负。 */
export function distance(ink: Float32Array, n = GRID) {
  const far = 1e10,
    outer = new Float64Array(n * n),
    inner = new Float64Array(n * n);
  for (let i = 0; i < ink.length; i++) {
    const a = ink[i];
    outer[i] = a >= 1 ? 0 : a <= 0 ? far : Math.max(0, 0.5 - a) ** 2;
    inner[i] = a <= 0 ? 0 : a >= 1 ? far : Math.max(0, a - 0.5) ** 2;
  }
  transform(outer, n);
  transform(inner, n);
  const unit = (SPAN * 2) / n,
    out = new Float32Array(n * n);
  for (let i = 0; i < out.length; i++) out[i] = (Math.sqrt(outer[i]) - Math.sqrt(inner[i])) * unit;
  return out;
}

/**
 * 两个字相交时，一个字空着的那一行会把另一个字也切断。
 * 所以把字撑满上下，再给空行补一根细杆：影子里多一条线，雕塑却不会散。
 */
export function bridge(ink: Float32Array, n = GRID) {
  const out = ink.slice(),
    rows = Array.from({ length: n }, (_, y) => {
      let from = -1,
        to = -1;
      for (let x = 0; x < n; x++)
        if (ink[y * n + x] > 0.5) {
          if (from < 0) from = x;
          to = x;
        }
      return [from, to] as const;
    });
  if (rows.every((r) => r[0] < 0)) return out;
  // 很扁的字也补到顶和底，另一个字才不会被它削掉。
  const top = Math.ceil((n * (1 - 1 / SPAN)) / 2),
    bottom = n - 1 - top;
  const half = Math.max(1, Math.round(n * 0.012));
  let sum = 0,
    weight = 0;
  for (const [a, b] of rows)
    if (a >= 0) {
      sum += (a + b) / 2;
      weight++;
    }
  const mid = Math.round(sum / weight);
  for (let y = top; y <= bottom; y++)
    if (rows[y][0] < 0) for (let x = mid - half; x <= mid + half; x++) out[y * n + x] = 1;
  return out;
}

/** 只取两个能看见的字符，表情和组合字符按一个算。 */
export function twoOf(text: string) {
  const parts =
    typeof Intl !== 'undefined' && 'Segmenter' in Intl
      ? [...new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(text)].map(
          (s) => s.segment,
        )
      : [...text];
  return parts.filter((c) => c.trim()).slice(0, 2);
}
