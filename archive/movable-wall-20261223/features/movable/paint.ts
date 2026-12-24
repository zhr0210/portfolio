import { asset } from '../../lib/assets.js';
import { frames } from '../../data/projects.js';
import { cover, layoutWord, type Grid } from './grid.ts';

export type Surface = HTMLCanvasElement;
export function canvas(width: number, height: number): Surface {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.round(width));
  el.height = Math.max(1, Math.round(height));
  return el;
}
export const context = (el: Surface, read = false) =>
  el.getContext('2d', { willReadFrequently: read })!;

export function load(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = 'async';
  image.src = asset(src);
  return image.decode().then(() => image);
}

const numberIn = (text: string, name: string, otherwise: number) =>
  Number(text.match(new RegExp(name + '\\(([\\d.]+)\\)'))?.[1] ?? otherwise);

/** 与英雄页 CSS 滤镜相同的灰度、亮度、对比度，再乘上肩部渐隐。不依赖 canvas filter。 */
function tonedPortrait(
  image: HTMLImageElement,
  width: number,
  height: number,
  brightness: number,
  contrast: number,
  phone: boolean,
) {
  const el = canvas(width, height),
    ctx = context(el, true);
  ctx.drawImage(image, 0, 0, el.width, el.height);
  const pixels = ctx.getImageData(0, 0, el.width, el.height),
    d = pixels.data;
  for (let y = 0; y < el.height; y++) {
    const v = y / el.height;
    const mask = phone
      ? 1 - Math.min(1, Math.max(0, (v - 0.45) / 0.5))
      : v < 0.57
        ? 1
        : v < 0.68
          ? 1 - ((v - 0.57) / 0.11) * 0.1
          : Math.max(0, 0.9 * (1 - (v - 0.68) / 0.28));
    for (let i = y * el.width * 4, end = i + el.width * 4; i < end; i += 4) {
      const grey = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      d[i] =
        d[i + 1] =
        d[i + 2] =
          Math.min(255, Math.max(0, (grey * brightness - 127.5) * contrast + 127.5));
      d[i + 3] *= mask;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return el;
}

/**
 * 把英雄页此刻的构图画进两张贴图：一张与页面逐像素对齐，用来无缝接手；
 * 一张只留下人像和光，用于浮雕。文字、人像的位置都从真实 DOM 读取。
 */
export function paintHero(stage: HTMLElement, portrait: HTMLImageElement, grid: Grid, dpr: number) {
  const box = stage.getBoundingClientRect(),
    w = box.width,
    h = box.height,
    phone = w < 768;
  const base = canvas(w * dpr, h * dpr),
    lit = canvas((w * dpr) / 1.25, (h * dpr) / 1.25);
  const face = stage.querySelector<HTMLImageElement>('.hero-portrait-dark')!,
    at = face.getBoundingClientRect(),
    filter = getComputedStyle(face).filter;
  const px = at.left - box.left,
    py = at.top - box.top;
  const orb = Math.min(h * 1.85, w * 1.38) / 2,
    ox = w * (phone ? 0.88 : 0.85),
    oy = h * 0.52;
  const light = (ctx: CanvasRenderingContext2D, strength: number, reach: number) => {
    const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb * reach);
    for (const [stop, c, k] of [
      [0, 253, 1],
      [0.11, 249, 0.9],
      [0.25, 241, 0.65],
      [0.42, 234, 0.36],
      [0.59, 226, 0.15],
      [0.75, 219, 0.04],
      [0.9, 218, 0.004],
      [1, 218, 0],
    ])
      g.addColorStop(stop, `rgba(${c},${c},${c},${strength * k})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };

  let ctx = context(base);
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#080808';
  ctx.fillRect(0, 0, w, h);
  light(ctx, 0.66, 1);
  for (const svg of stage.querySelectorAll<SVGSVGElement>('.vector-type[data-front="false"]')) {
    const r = svg.getBoundingClientRect(),
      v = svg.viewBox.baseVal,
      outline = svg.dataset.outlineOnly === 'true';
    if (!r.width || !v.width) continue;
    ctx.save();
    ctx.translate(r.left - box.left, r.top - box.top);
    ctx.scale(r.width / v.width, r.height / v.height);
    ctx.translate(-v.x, -v.y);
    for (const path of svg.querySelectorAll<SVGPathElement>('.glyph-face')) {
      const shape = new Path2D(path.getAttribute('d')!);
      if (outline) {
        ctx.lineWidth = v.width / r.width;
        ctx.strokeStyle = 'rgba(236,236,236,.48)';
        ctx.stroke(shape);
      } else {
        ctx.fillStyle = getComputedStyle(path).fill;
        ctx.fill(shape);
      }
    }
    ctx.restore();
  }
  ctx.drawImage(
    tonedPortrait(
      portrait,
      at.width * dpr,
      at.height * dpr,
      numberIn(filter, 'brightness', 0.43),
      numberIn(filter, 'contrast', 1.35),
      phone,
    ),
    px,
    py,
    at.width,
    at.height,
  );

  ctx = context(lit);
  ctx.scale(lit.width / w, lit.height / h);
  ctx.fillStyle = '#0b0b0b';
  ctx.fillRect(0, 0, w, h);
  light(ctx, 0.34, 0.82);
  const bright = tonedPortrait(portrait, at.width * dpr, at.height * dpr, 1.3, 1.12, phone);
  ctx.drawImage(bright, px, py, at.width, at.height);

  // 每个方块一个采样：g 是人像轮廓，b 是明暗。浮雕的高度和朝向都从这里来。
  const small = canvas(grid.cols, grid.rows);
  ctx = context(small, true);
  ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(grid.cols / w, 0, 0, grid.rows / h, 0, 0);
  ctx.drawImage(bright, px, py, at.width, at.height);
  const sample = ctx.getImageData(0, 0, grid.cols, grid.rows).data;
  const mask = Uint8Array.from({ length: grid.count }, (_, i) => sample[i * 4 + 3]);
  // 高度以轮廓向内隆起为主，明暗只补五官的起伏，侧脸才不会碎。
  const reach = Math.max(2, Math.round(grid.rows / 9)),
    dome = soften(Float32Array.from(mask), grid, reach),
    features = soften(
      Float32Array.from({ length: grid.count }, (_, i) => (sample[i * 4] * mask[i]) / 255),
      grid,
      1,
    ),
    tone = Uint8Array.from(dome, (v, i) => Math.max(0, (v - 105) * 1.05 + features[i] * 0.34));
  return { base, lit, mask, tone };
}

/** 两次方框模糊，作用在方块网格上。 */
function soften(source: Float32Array, { cols, rows }: Grid, r: number) {
  let from = source;
  for (const [step, size, lines, stride] of [
    [1, cols, rows, cols],
    [cols, rows, cols, 1],
    [1, cols, rows, cols],
    [cols, rows, cols, 1],
  ]) {
    const to = new Float32Array(from.length);
    for (let line = 0; line < lines; line++)
      for (let at = 0; at < size; at++) {
        let sum = 0;
        for (let d = -r; d <= r; d++)
          sum += from[line * stride + Math.min(size - 1, Math.max(0, at + d)) * step];
        to[line * stride + at * step] = sum / (r * 2 + 1);
      }
    from = to;
  }
  return from;
}

/** 六张习作，两列三行。顺序就是着色器里的编号。 */
export const PHOTOS = [
  { src: '/images/studies/ridge.jpg', focus: [0.5, 0.62] },
  { src: '/images/studies/avenue.jpg', focus: [0.5, 0.5] },
  { src: '/images/about-crops/corridor.webp', focus: [0.5, 0.5] },
  { src: '/images/studies/grove.jpg', focus: [0.5, 0.5] },
  { src: '/images/studies/ridge.jpg', focus: [0.5, 0.5] },
  { src: '/images/studies/threshold.jpg', focus: [0.5, 0.78] },
] as const;
export const PHOTO_RATIO = 1536 / 876;
export type Photos = { atlas: Surface; images: HTMLImageElement[] };

export async function paintPhotos(width: number): Promise<Photos> {
  const images = await Promise.all(PHOTOS.map((p) => load(p.src)));
  const height = Math.round(width / PHOTO_RATIO),
    atlas = canvas(width * 2, height * 3),
    ctx = context(atlas);
  ctx.imageSmoothingQuality = 'high';
  images.forEach((image, i) => {
    const [sx, sy, ox, oy] = cover(
      image.naturalWidth / image.naturalHeight,
      PHOTO_RATIO,
      ...PHOTOS[i].focus,
    );
    ctx.drawImage(
      image,
      ox * image.naturalWidth,
      oy * image.naturalHeight,
      sx * image.naturalWidth,
      sy * image.naturalHeight,
      (i % 2) * width,
      Math.floor(i / 2) * height,
      width,
      height,
    );
  });
  return { atlas, images };
}
/** 墙面裁切后的图片明暗，每个方块一个数值。 */
export function lightness({ atlas }: Photos, slot: number, grid: Grid, fit: readonly number[]) {
  const el = canvas(grid.cols, grid.rows),
    ctx = context(el, true),
    w = atlas.width / 2,
    h = atlas.height / 3;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    atlas,
    ((slot % 2) + fit[2]) * w,
    (Math.floor(slot / 2) + fit[3]) * h,
    fit[0] * w,
    fit[1] * h,
    0,
    0,
    grid.cols,
    grid.rows,
  );
  const d = ctx.getImageData(0, 0, grid.cols, grid.rows).data;
  return Float32Array.from(
    { length: grid.count },
    (_, i) => (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255,
  );
}

/** 七件作品各四段切片，拼成 7×4 的图集。 */
export async function paintWorks(tile: number) {
  const height = Math.round((tile * 820) / 640),
    atlas = canvas(tile * 7, height * 4),
    ctx = context(atlas),
    tones: [number, number, number][] = [],
    dot = canvas(1, 1),
    one = context(dot, true);
  ctx.imageSmoothingQuality = 'high';
  await Promise.all(
    frames.map(async (frame) => {
      const image = await load(frame.src),
        work = frame.projectId - 1;
      ctx.drawImage(image, work * tile, (frame.segment - 1) * height, tile, height);
      if (frame.segment === 1) {
        one.drawImage(image, 0, 0, 1, 1);
        const [r, g, b] = one.getImageData(0, 0, 1, 1).data,
          peak = Math.max(r, g, b, 1);
        // 只取色相，压低亮度：背景是黑场里的一层余光。
        tones[work] = [r / peak, g / peak, b / peak].map((v) => v * v) as [number, number, number];
      }
    }),
  );
  return { atlas, tones };
}

/** 把任意文字栅格化成方块高度。返回 0–1，每个方块一个。 */
export function raster(text: string, grid: Grid) {
  const el = canvas(grid.cols, grid.rows),
    ctx = context(el, true);
  const out = new Float32Array(grid.count);
  if (!text.trim()) return out;
  const squash = 2 / grid.rows / ((2 * grid.aspect) / grid.cols); // 方块不是严格正方形
  const boxW = (grid.cols / squash) * 0.86,
    boxH = grid.rows * (grid.aspect < 0.8 ? 0.52 : 0.62);
  const { lines, size } = layoutWord(text, boxW, boxH);
  const font = (px: number) =>
    `900 ${px}px "Archivo Variable", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
  ctx.font = font(size);
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const px = size * Math.min(1.18, boxW / widest, boxH / (lines.length * size));
  ctx.setTransform(squash, 0, 0, 1, 0, 0);
  ctx.font = font(px);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const lead = px * 1.02,
    middle = grid.rows * (grid.aspect < 0.8 ? 0.42 : 0.46);
  lines.forEach((line, i) => {
    const m = ctx.measureText(line);
    const y =
      middle +
      (i - (lines.length - 1) / 2) * lead +
      (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    ctx.fillText(line, grid.cols / squash / 2, y);
  });
  const d = ctx.getImageData(0, 0, grid.cols, grid.rows).data;
  for (let i = 0; i < grid.count; i++) out[i] = d[i * 4 + 3] / 255;
  return out;
}
