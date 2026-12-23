import { useEffect, useState } from 'react';
import { asset } from '../../lib/assets.js';
import { corridor, still } from './Controls';
import { combine, fillMap, type Recipe } from './composite';

const width = 960,
  height = 546;
function sheet() {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image;
}
async function decode(url: string) {
  const photo = new Image();
  photo.src = asset(url);
  await photo.decode();
  const board = sheet(),
    ctx = board.getContext('2d', { willReadFrequently: true })!;
  const ratio = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const w = photo.naturalWidth * ratio,
    h = photo.naturalHeight * ratio;
  ctx.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
  return { board, pixels: ctx.getImageData(0, 0, width, height).data };
}
type Input = {
  a: Uint8ClampedArray;
  b: Uint8ClampedArray;
  mask: HTMLCanvasElement;
  field: Float32Array;
};
export type Plate = { source: HTMLCanvasElement; mask: HTMLCanvasElement };
export function useGardenImage(near: boolean, recipe: Recipe) {
  const [input, set] = useState<Input | null>(null);
  const [plate, commit] = useState<Plate | null>(null);
  const [failed, error] = useState(false);
  useEffect(() => {
    if (input || !near) return;
    let cancelled = false;
    Promise.all([decode(corridor), decode(still('grove')), decode(still('membrane'))])
      .then(([a, b, leaf]) => {
        if (!cancelled)
          set({
            a: a.pixels,
            b: b.pixels,
            mask: b.board,
            field: fillMap(b.pixels, width, leaf.pixels),
          });
      })
      .catch(() => {
        if (!cancelled) error(true);
      });
    return () => {
      cancelled = true;
    };
  }, [input, near]);
  useEffect(() => {
    if (!input) return;
    const raf = requestAnimationFrame(() => {
      const board = sheet(),
        c = board.getContext('2d', { willReadFrequently: true })!;
      const result = c.createImageData(width, height);
      result.data.set(combine(input.a, input.b, input.field, recipe));
      c.putImageData(result, 0, 0);
      commit({ source: board, mask: input.mask });
    });
    return () => cancelAnimationFrame(raf);
  }, [recipe, input]);
  return { plate, failed };
}
