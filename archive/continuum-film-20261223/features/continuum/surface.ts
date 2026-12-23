export function fit(canvas: HTMLCanvasElement, limit = 1200) {
  const scale = Math.min(2, devicePixelRatio, limit / Math.max(1, canvas.clientWidth));
  const width = Math.round(canvas.clientWidth * scale),
    height = Math.round(canvas.clientHeight * scale);
  if (!width || !height) return false;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return true;
}
