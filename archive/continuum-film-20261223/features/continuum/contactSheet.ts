import { clamp, GATE, galleryFrame, mix, PRINT_END, smooth } from './timeline.ts';
import type { Viewport } from './optical.ts';
type Shot = Viewport & { p: number; x: number; y: number; time: number; still: boolean };
const turn = Math.PI * 2;
export function exhibition(s: Shot, count: number) {
  const { w, h, p, x, y, still } = s;
  const tall = w / h < 0.95;
  const frame = galleryFrame(p, count);
  const local = frame % 1;
  // Short, flat landings at the optical centre without snapping the wheel.
  const cursor = still
    ? Math.round(frame)
    : Math.floor(frame) + mix(local, smooth(0.052, 0.948, local), 0.87);
  const reveal = smooth(6.21, GATE, p);
  const fan = smooth(PRINT_END + 0.048, PRINT_END + 1.09, p);
  const radius = Math.min(w * (tall ? 0.54 : 0.311), h * (tall ? 0.314 : 0.45));
  const compact = h < 630 || w <= 1100;
  const mid = h * (tall ? 0.377 : compact ? 0.401 : 0.435);
  const height = Math.min(h * (tall ? 0.455 : compact ? 0.556 : 0.646), w * (tall ? 0.809 : 0.491));
  const width = (height * 640) / 820;
  const roll = still ? 0 : s.time * 0.044 + x * 0.124;
  return {
    w,
    h,
    x,
    y,
    still,
    tall,
    frame,
    count,
    cursor,
    mid,
    height,
    width,
    radius,
    fan,
    roll,
    reveal,
  };
}
type Layout = ReturnType<typeof exhibition>;

/** One continuous contact sheet. Each print starts at the far end of the
 * point cloud, faces the viewer, then becomes a blade of the closing iris. */
export function leaf(sheet: Layout, index: number, page: number) {
  const { w, h, x, y, tall, mid, cursor, count, radius, fan, roll, reveal, width, height, still } =
    sheet;
  const delta = index - cursor;
  const d = delta - count * Math.round(delta / count);
  const k = Math.abs(d);
  const side = Math.tanh(3.5 * d);
  const ahead = 1 - smooth(0.08, 0.97, k);
  const near = ahead * (page === 0 ? 1 : 0);
  const bound = 1 - smooth(count * 0.5 - 0.62, count * 0.5, k);
  const sep = page === 0 ? 0 : page === 1 ? -0.124 : page === 2 ? 0.105 : 0.215;
  const dx = (0.592 * side + 0.407 * d + sep * (0.84 + 0.09 * k)) * width * (tall ? 0.88 : 1);
  const dy = height * (0.083 * Math.sin(d * 1.83) + 0.078 * k - 0.018 * page);
  const a = clamp(1 - 0.26 * k - 0.086 * page, 0.135, 1);
  const away = still ? 1 : smooth(0.1 * Math.min(4, k), 0.98, reveal);
  const elevation = Math.sin(roll + page * 1.3 + index * 1.08);
  const position = (index * 4 + page) / (4 * count);
  const theta = turn * position + roll + fan * 2.24;
  const angle = theta + roll * 0.04;
  const ringX = radius * (tall ? 0.98 : 1.12) * Math.cos(angle);
  const ringY = radius * (tall ? 0.87 : 0.688) * Math.sin(angle);
  const ripple = Math.cos(theta * 2 + 0.4);
  const size = radius * (tall ? 0.55 : 0.543) * (1 + 0.15 * ripple);
  const motion = still ? 0 : 1;
  const flung = motion * (1 - away);
  const originX = w * 0.5 + width * (x * 0.023 + side * 0.088) * motion;
  const originY = mid + height * (0.1 - 0.026 * y) * motion;
  const startX = mix(originX, w * 0.5 + dx + width * x * (0.032 + 0.027 * k), away);
  const startY = mix(originY, mid + dy + height * y * 0.021, away);
  const twist = motion * (1 - fan) * Math.sin(fan * Math.PI) * 0.83;
  const size0 = a * (1 - flung * 0.98);
  const iris = still ? Number(fan > 0.5) : fan;
  const alpha = mix(
    (page === 0 ? 1 : 0.88) * bound * smooth(0, 0.54, away),
    0.88 + 0.12 * ripple,
    fan,
  );
  return {
    x: mix(startX, w * 0.5 + ringX - x * radius * 0.044, iris) + twist * ringX * 0.31,
    y: mix(startY, mid + ringY - y * radius * 0.049, iris) + twist * ringY * 0.63,
    scale: mix(size0, size / height, iris),
    yaw: mix(-side * 51 + sep * 68 + x * 4 + flung * 84, 18 * Math.sin(theta) + 4 * x, iris),
    tilt: mix(-y * 5.4 - d * 3, -18 * Math.cos(theta) - y * 6, iris),
    roll: mix(
      3.7 * d + 22 * sep + flung * (elevation * 42 - 17),
      (angle * 180) / Math.PI + 58,
      iris,
    ),
    gray: clamp(1 - near * (1 - smooth(0.04, 0.57, fan))),
    light: mix(
      0.55 + 0.45 * near - 0.087 * k - 0.054 * page,
      0.42 + 0.32 * (1 + Math.sin(theta * 3 + 2)) * 0.5,
      fan,
    ),
    depth: Math.round(
      mix(500 - 90 * k - 19 * page, 160 + 97 * Math.cos(turn * position - 0.48), fan),
    ),
    opacity: alpha,
  };
}
