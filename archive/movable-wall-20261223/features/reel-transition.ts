const STRIPS = 7;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 影像由七条竖碑升起拼成，与长图章节是同一组七条。返回每条的顶边，1 为画面底部。 */
export function strips(progress: number) {
  return Array.from({ length: STRIPS }, (_, i) => {
    const delay = (Math.abs(i - (STRIPS - 1) / 2) / ((STRIPS - 1) / 2)) * 0.42;
    return 1 - ease(delay, delay + 0.56, clamp(progress));
  });
}
/** 滚动只穿过一次。时间平滑只跟随滚动位置。 */
export function rise(progress: number, reduced = false) {
  const p = clamp(progress);
  const skyline = strips(p).flatMap((top, i) => {
    const y = (top * 100).toFixed(2) + '%';
    return [
      `${((i / STRIPS) * 100).toFixed(3)}% ${y}`,
      `${(((i + 1) / STRIPS) * 100).toFixed(3)}% ${y}`,
    ];
  });
  return {
    alpha: reduced ? p : p > 0 ? 1 : 0,
    field: reduced ? 1 - p : 1 - ease(0.1, 0.9, p) * 0.75,
    lift: reduced ? 0 : -ease(0, 1, p) * 14,
    zoom: reduced ? 1 : 1.16 - 0.16 * ease(0.05, 1, p),
    clip: reduced || p === 1 ? 'none' : `polygon(0% 100%, ${skyline.join(', ')}, 100% 100%)`,
  };
}

export function settleTarget(progress: number, direction: number) {
  if (progress < 0.065) return 0;
  if (progress > 0.935) return 1;
  return direction > 0 ? 1 : 0;
}
