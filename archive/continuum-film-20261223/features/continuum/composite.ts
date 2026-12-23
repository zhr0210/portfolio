import { clamp, smooth } from './timeline.ts';
import { relight, type Lighting } from './room.ts';

export type Recipe = { mix: number; lighting: Lighting };
export const original: Recipe = { mix: 1, lighting: { tone: 0, weight: 0, preserve: true } };
export const names = ['左侧枝叶', '地面反光', '尽头日光', '顶部树冠', '右侧枝叶'];

/** Semantic mattes for this specific photographed perspective and generated study.
 * Every pixel belongs to exactly one film, so collapsing the sheets reconstructs the input. */
export function matte(u: number, v: number, red: number, green: number, blue: number) {
  const x = u - 0.509,
    radius = Math.abs(x);
  const edge = 0.005 * Math.sin(u * 193 + v * 118) + 0.011 * Math.cos(u * 46 - v * 72);
  const warm = red > green * 1.32 + 11 && red > blue * 1.55 + 11;
  const floor = 0.632 + 0.84 * Math.max(0, radius - 0.061) + edge;
  if (v > floor && (radius < 0.084 || warm || v > floor + 0.025)) return 1;
  if (
    !warm &&
    v <
      0.086 +
        Math.max(0, 0.036 * Math.sin(17 * u)) +
        0.105 * Math.sin(49 * u) * Math.cos(v * 19) +
        edge * 2 &&
    radius < 0.35
  )
    return 3;
  if (radius < 0.19 && v < 0.68 && (warm || radius < 0.043 + edge)) return 2;
  if (v < 0.15 + edge && radius < 0.265) return 3;
  return x < 0 ? 0 : 4;
}
/** The density towards the centre of the hall is lower. Foliage grows inward
 * from the sides when the blend is changed. No network or inference job. */
export function fillMap(pixels: Uint8ClampedArray, width: number, texture: Uint8ClampedArray) {
  const field = new Float32Array(pixels.length / 4);
  for (let n = 0; n < field.length; n++) {
    const u = (n % width) / width,
      v = (Math.floor(n / width) * width) / field.length;
    // Both input textures influence the edge of the growing silhouette.
    const detail = pixels[n * 4 + 1] / 255;
    const veins = texture[n * 4 + 1] / 255;
    field[n] = clamp(
      0.74 -
        Math.abs(u - 0.5) * 0.88 +
        0.12 * Math.sin(v * 26 + u * 31) * Math.sin(v * 7 - u * 11) -
        detail * 0.19 +
        0.07 * Math.cos(v * 4) +
        0.34 * (0.18 - veins),
    );
  }
  return field;
}
export function combine(
  first: Uint8ClampedArray,
  second: Uint8ClampedArray,
  field: Float32Array,
  recipe: Recipe,
) {
  if (recipe.mix <= 0) return first.slice();
  const tinted = second.slice();
  if (recipe.lighting.weight) relight(second, tinted, recipe.lighting);
  if (recipe.mix >= 1) return tinted;
  for (let n = 0; n < field.length; n++) {
    const t = smooth(-0.15, 0.15, recipe.mix * 1.3 - 0.15 - field[n]);
    for (let i = n * 4; i < n * 4 + 3; i++) tinted[i] = first[i] + t * (tinted[i] - first[i]);
  }
  return tinted;
}
export function toPlates(source: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const w = source.width,
    h = source.height;
  const image = source.getContext('2d')!.getImageData(0, 0, w, h).data;
  const basis = mask.getContext('2d')!.getImageData(0, 0, w, h).data;
  const layers = names.map(() => new ImageData(w, h));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (x + y * w) * 4;
      const idx = matte(x / w, y / h, basis[i], basis[i + 1], basis[i + 2]);
      const pixel = layers[idx].data;
      pixel[i] = image[i];
      pixel[i + 1] = image[i + 1];
      pixel[i + 2] = image[i + 2];
      pixel[i + 3] = 255;
    }
  return layers;
}
