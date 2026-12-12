// Scroll travels through the aperture once. Time smoothing only follows the measured scroll.
export function aperture(progress: number, reduced = false) {
  const p = Math.max(0, Math.min(1, progress));
  const ease = (a: number, b: number) => {
    const t = Math.max(0, Math.min(1, (p - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const reveal = ease(0.04, 0.97);
  return {
    alpha: reduced ? p : ease(0.02, 0.38),
    field: reduced ? 1 - p : 1 - ease(0.08, 0.82),
    scale: reduced ? 1 : 1 - reveal * 0.14,
    top: reduced ? 0 : (1 - ease(0.14, 1)) * 47.5,
    side: reduced ? 0 : (1 - ease(0, 0.87)) * 41,
    zoom: reduced ? 1 : 1.22 - 0.22 * reveal,
  };
}

export function settleTarget(progress: number, direction: number) {
  if (progress < 0.065) return 0;
  if (progress > 0.935) return 1;
  return direction > 0 ? 1 : 0;
}
