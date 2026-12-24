const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => {
  const t = clamp(v);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/**
 * 换页是一次日食：黑色圆盘从底部的月亮处升到正中，盖满画面，再从中间张开。
 * 返回值以画面半对角线为 1。shade 是黑盘半径，hole 是张开的洞。
 */
export function eclipse(progress: number) {
  const p = clamp(progress);
  return {
    rise: ease(p / 0.44),
    shade: 1.06 * Math.pow(ease(p / 0.47), 1.6),
    hole: 1.06 * Math.pow(ease((p - 0.53) / 0.47), 1.5),
    glow: Math.sin(clamp(p < 0.5 ? p / 0.47 : (1 - p) / 0.47) * Math.PI),
  };
}
export function drawWipe(el: HTMLCanvasElement, progress: number, reduced: boolean) {
  const w = innerWidth,
    h = innerHeight,
    dpr = Math.min(devicePixelRatio || 1, 1.5);
  if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
    el.width = Math.round(w * dpr);
    el.height = Math.round(h * dpr);
  }
  const ctx = el.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#050505';
  if (reduced) {
    ctx.globalAlpha = Math.sin(clamp(progress) * Math.PI);
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    return;
  }
  const { rise, shade, hole, glow } = eclipse(progress);
  const half = Math.hypot(w, h) / 2,
    x = w / 2,
    y = h - 58 + (h / 2 - h + 58) * rise;
  const circle = (r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  };
  const corona = (r: number, inward: boolean) => {
    if (glow < 0.004 || r < 1) return;
    const reach = Math.min(half * 0.34, r * 0.5 + 20);
    const a = inward ? Math.max(0, r - reach) : r,
      b = inward ? r : r + reach;
    const light = ctx.createRadialGradient(x, y, a, x, y, b);
    const near = `rgba(251,251,248,${(0.85 * glow).toFixed(3)})`,
      mid = `rgba(251,251,248,${(0.2 * glow).toFixed(3)})`,
      off = 'rgba(251,251,248,0)';
    light.addColorStop(inward ? 1 : 0, near);
    light.addColorStop(inward ? 0.86 : 0.14, mid);
    light.addColorStop(inward ? 0 : 1, off);
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#050505';
  };
  if (hole <= 0) {
    // 黑盘外缘的日冕
    corona(shade * half, false);
    circle(shade * half);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.arc(x, y, hole * half, 0, Math.PI * 2, true);
    ctx.fill();
    ctx.save();
    circle(hole * half);
    ctx.clip();
    corona(hole * half, true);
    ctx.restore();
  }
}
