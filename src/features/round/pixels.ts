/**
 * 像素换位：每张画面都有同样多的点，按明度排好名次。
 * 两张画面里名次相同的点是同一粒，所以最亮的像素总是去补最亮的位置。
 */
export type Cloud = {
  place: Float32Array; // 每点三个数，画面坐标 ±1
  color: Uint8Array; // 每点三个数，sRGB
  aspect: number; // 宽 / 高
  grid: number; // 画面横向有几列，球为 0
};

export const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

/** 色相、饱和度、明度，都在 0–1。 */
export function hsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    l = (hi + lo) / 2,
    d = hi - lo;
  if (d < 1e-5) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1) + 1e-6);
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, Math.min(1, s), l];
}

/** 固定的伪随机，重复打开画面不变。 */
export const noise = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

function ranked(place: Float32Array, color: Uint8Array, aspect: number, grid: number): Cloud {
  const n = color.length / 3;
  const key = new Float32Array(n);
  for (let i = 0; i < n; i++)
    key[i] = luma(color[i * 3], color[i * 3 + 1], color[i * 3 + 2]) + noise(i) * 3;
  const order = new Uint32Array(n).map((_, i) => i).sort((a, b) => key[a] - key[b]);
  const p = new Float32Array(n * 3),
    c = new Uint8Array(n * 3);
  order.forEach((from, to) => {
    for (let k = 0; k < 3; k++) {
      p[to * 3 + k] = place[from * 3 + k];
      c[to * 3 + k] = color[from * 3 + k];
    }
  });
  return { place: p, color: c, aspect, grid };
}

/** 一张长方形画面：每个像素一粒。data 是 cols×rows 的 RGBA。 */
export function sheet(data: Uint8ClampedArray, cols: number, rows: number): Cloud {
  const n = cols * rows,
    place = new Float32Array(n * 3),
    color = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) {
    place[i * 3] = (((i % cols) + 0.5) / cols) * 2 - 1;
    place[i * 3 + 1] = 1 - ((Math.floor(i / cols) + 0.5) / rows) * 2;
    for (let k = 0; k < 3; k++) color[i * 3 + k] = data[i * 4 + k];
  }
  return ranked(place, color, cols / rows, cols);
}

/** 一张圆形画面。同样的点数按向日葵的排法铺满圆。 */
export function disc(data: Uint8ClampedArray, side: number, count: number): Cloud {
  const place = new Float32Array(count * 3),
    color = new Uint8Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt((i + 0.5) / count),
      a = i * 2.399963229728653;
    const x = Math.cos(a) * r,
      y = Math.sin(a) * r;
    place[i * 3] = x;
    place[i * 3 + 1] = y;
    const u = Math.min(side - 1, Math.floor((x * 0.5 + 0.5) * side)),
      v = Math.min(side - 1, Math.floor((0.5 - y * 0.5) * side)),
      at = (v * side + u) * 4;
    for (let k = 0; k < 3; k++) color[i * 3 + k] = data[at + k];
  }
  return ranked(place, color, 1, 0);
}

/**
 * 色球：把几张画面的颜色混在一起铺满一个球。
 * 明度的名次定纬度，同一纬度里色相的名次定经度，饱和度越高越靠外。
 * 用名次而不用原值，点才会铺匀，看上去是一个完整的圆。
 */
export function ball(sources: Cloud[], count: number): Cloud {
  const place = new Float32Array(count * 3),
    color = new Uint8Array(count * 3);
  const dots = Array.from({ length: count }, (_, i) => {
    const s = sources[i % sources.length],
      at = Math.floor(noise(i + 7) * (s.color.length / 3)) * 3;
    const rgb = [s.color[at], s.color[at + 1], s.color[at + 2]] as const;
    const [h, sat] = hsl(...rgb);
    return { rgb, h, sat, l: luma(...rgb) + noise(i + 1) * 2 };
  }).sort((a, b) => a.l - b.l);
  const band = Math.ceil(count / 46);
  for (let from = 0; from < count; from += band) {
    const ring = dots.slice(from, from + band).sort((a, b) => a.h - b.h);
    ring.forEach((dot, j) => {
      const i = from + j;
      // 纬度在一圈之内再抖开，看不出一层一层的边。
      const y = Math.min(1, ((from + noise(i + 2) * ring.length) / count) * 2 - 1);
      const a = ((j + noise(i + 3)) / ring.length) * Math.PI * 2;
      const d = 0.93 + 0.07 * Math.sqrt(dot.sat);
      const reach = Math.sqrt(1 - y * y) * d;
      place[i * 3] = Math.cos(a) * reach;
      place[i * 3 + 1] = y * d;
      place[i * 3 + 2] = Math.sin(a) * reach;
      color.set(dot.rgb, i * 3);
    });
  }
  return ranked(place, color, 1, 0);
}

/** 收成一点：所有像素叠成一颗白光。 */
export function spark(count: number): Cloud {
  const place = new Float32Array(count * 3),
    color = new Uint8Array(count * 3).fill(250);
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt((i + 0.5) / count),
      a = i * 2.399963229728653;
    place[i * 3] = Math.cos(a) * r;
    place[i * 3 + 1] = Math.sin(a) * r;
  }
  return { place, color, aspect: 1, grid: 0 };
}

/** 从画面里挑出几种有代表性的颜色：先按色相分桶，再各取最多的那种。 */
export function palette(data: Uint8ClampedArray, want = 5) {
  const bins = new Map<string, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2],
      key = `${r >> 5},${g >> 5},${b >> 5}`;
    const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    bin.n++;
    bin.r += r;
    bin.g += g;
    bin.b += b;
    bins.set(key, bin);
  }
  const all = [...bins.values()]
    .map((v) => ({ n: v.n, r: v.r / v.n, g: v.g / v.n, b: v.b / v.n }))
    .map((v) => ({ ...v, w: v.n * (0.35 + hsl(v.r, v.g, v.b)[1]) }))
    .sort((a, b) => b.w - a.w);
  const picked: typeof all = [];
  for (let gap = 74; picked.length < want && gap > 0; gap -= 12)
    for (const v of all) {
      if (picked.length >= want) break;
      if (picked.every((q) => Math.hypot(q.r - v.r, q.g - v.g, q.b - v.b) > gap)) picked.push(v);
    }
  return picked
    .sort((a, b) => luma(a.r, a.g, a.b) - luma(b.r, b.g, b.b))
    .map(
      (v) => '#' + [v.r, v.g, v.b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join(''),
    );
}
