import { clamp } from './timeline.ts';
export const FPS = 24;
export const DURATION = 6;
export const FRAMES = FPS * DURATION;
export const ticker = (n: number) => String(n).padStart(2, '0');
export const frameAt = (progress: number) =>
  Math.min(FRAMES - 1, Math.floor(clamp(progress) * FRAMES));
export const timecode = (frame: number) =>
  '00:' + ticker(Math.floor(frame / FPS)) + ':' + ticker(frame % FPS);
export const shotAt = (frame: number, reversed: boolean) =>
  Number(frame >= FRAMES / 2 !== reversed);
