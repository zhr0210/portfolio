const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 影像从入口处的一点光张开。返回圆的半径，1 时刚好盖住离它最远的角。 */
export const aperture = (progress: number) => {
  const t = ease(0, 1, clamp(progress));
  return t * t * 0.72 + t * 0.28;
};
/** 滚动只穿过一次。时间平滑只跟随滚动位置。 */
export function rise(progress: number, reduced = false) {
  const p = clamp(progress);
  return {
    alpha: reduced ? p : p > 0 ? 1 : 0,
    field: reduced ? 1 - p : 1 - ease(0.1, 0.9, p) * 0.75,
    lift: reduced ? 0 : -ease(0, 1, p) * 9,
    zoom: reduced ? 1 : 1.2 - 0.2 * ease(0.05, 1, p),
    // 百分比半径以 √(宽²+高²)/√2 为基准，126% 在任何画幅下都能盖住上方两角。
    clip: reduced || p === 1 ? 'none' : `circle(${(aperture(p) * 126).toFixed(2)}% at 50% 87%)`,
  };
}

export function settleTarget(progress: number, direction: number) {
  if (progress < 0.065) return 0;
  if (progress > 0.935) return 1;
  return direction > 0 ? 1 : 0;
}
