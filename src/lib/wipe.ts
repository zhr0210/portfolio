const ease = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};
/** 每一格的闭合程度。前半程合上，正中完全遮住，后半程按原顺序翻开。 */
export function shutter(progress: number, delay: number) {
  return progress < 0.5
    ? ease((progress / 0.46 - delay * 0.55) / 0.45)
    : 1 - ease(((progress - 0.54) / 0.46 - delay * 0.55) / 0.45);
}
/** 换页用一面闭合又翻开的方块幕，和墙是同一种动作。 */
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
  if (reduced) {
    ctx.globalAlpha = Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI);
    ctx.fillStyle = '#050505';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    return;
  }
  const rows = w < 768 ? 16 : 10,
    size = h / rows,
    cols = Math.ceil(w / size) + 1,
    left = (w - cols * size) / 2;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const noise = Math.abs(Math.sin((x * 12.9898 + y * 78.233) * 43.7585)) % 1;
      const far = Math.hypot((x + 0.5) / cols - 0.5, ((y + 0.5) / rows - 1) * 0.8) / 0.95;
      const k = shutter(progress, Math.min(1, far * 0.78 + noise * 0.22));
      if (k <= 0) continue;
      const width = size * k + (k >= 1 ? 1 : 0),
        shade = Math.round(5 + (1 - k) * 46);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(left + (x + 0.5) * size - width / 2, y * size, width, size + 1);
    }
}
