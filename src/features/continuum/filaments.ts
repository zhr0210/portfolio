import { fit } from './surface';
import type { Plane } from './optical';
import type { Point } from './room';
import { mix } from './timeline';

function bezier(t: number, a: number, b: number, c: number, d: number) {
  const g = 1 - t;
  return g * g * g * a + 3 * g * g * t * b + 3 * g * t * t * c + t * t * t * d;
}
/** Connect ports with a bundle of optical fibres. A transverse displacement
 * travels down each bundle and resolves into a pulse at the far port. */
export function weave(
  canvas: HTMLCanvasElement,
  inputs: Plane[],
  gate: Plane,
  end: Plane,
  vertical: boolean,
  time: number,
  power: number,
  splay: number,
) {
  if (!fit(canvas, 1660)) return;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const c = canvas.getContext('2d')!;
  c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  c.clearRect(0, 0, w, h);
  const lumi = Math.min(w, h) * 0.003;
  const bundle = (start: Point, finish: Point, n: number) => {
    const dx = finish.x - start.x,
      dy = finish.y - start.y;
    const direction = n === 0 ? 1 : n === 1 ? -1 : 1;
    const amplitude = Math.min(w, h) * (vertical ? 0.061 : 0.114);
    const ca = vertical ? start.x : start.x + dx * 0.42;
    const cb = vertical ? start.y + dy * 0.49 : start.y;
    const cc = vertical ? finish.x : finish.x - dx * 0.48;
    const cd = vertical ? finish.y - dy * 0.46 : finish.y;
    const radius = amplitude * (0.44 + 0.66 * power) * (1 + splay * 2);
    c.lineWidth = 0.72;
    c.lineCap = 'round';
    for (let i = 0; i < 37; i++) {
      const k = i / 36 - 0.5;
      const y = radius * k;
      const phase = time * 0.54 + k * 4 + n;
      c.beginPath();
      for (let j = 0; j <= 43; j++) {
        const t = j / 43;
        const d =
          direction *
          Math.sin(t * Math.PI) *
          (y * Math.cos(t * 5 + phase) + radius * 0.18 * Math.sin(phase + 6 * t));
        const x = bezier(t, start.x, ca, cc, finish.x) + (vertical ? d : d * 0.23);
        const z = bezier(t, start.y, cb, cd, finish.y) + (vertical ? d * 0.06 : d);
        c.lineTo(x, z);
      }
      c.strokeStyle =
        'rgba(230,230,230,' +
        (0.086 + Math.cos(phase * 1.8) * 0.046 + (i % 9 === 0 ? 0.178 : 0)) +
        ')';
      c.stroke();
    }
    c.beginPath();
    c.moveTo(start.x, start.y);
    c.bezierCurveTo(ca, cb, cc, cd, finish.x, finish.y);
    c.strokeStyle = '#f6f6f6a8';
    c.stroke();
    for (let i = 0; i < 5; i++) {
      const t = (i / 5 + 0.196 * time + n * 0.171) % 1;
      const x = bezier(t, start.x, ca, cc, finish.x),
        y = bezier(t, start.y, cb, cd, finish.y);
      const r = lumi * mix(0.42, 0.92, (i % 3) / 2);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = 'white';
      c.fill();
    }
    for (const p of [start, finish]) {
      c.beginPath();
      c.arc(p.x, p.y, lumi * 1.38, 0, Math.PI * 2);
      c.fillStyle = '#fafafa';
      c.fill();
    }
  };
  for (const [i, input] of inputs.entries()) {
    const d = i ? 1 : -1;
    bundle(
      vertical
        ? { x: input.x, y: input.y + input.height / 2 }
        : { x: input.x + input.width / 2, y: input.y },
      vertical
        ? { x: gate.x + d * gate.width * 0.23, y: gate.y - gate.width * 0.428 }
        : { x: gate.x - gate.width * 0.422, y: gate.y + gate.width * 0.258 * d },
      i,
    );
  }
  bundle(
    vertical
      ? { x: gate.x, y: gate.y + gate.height / 2 }
      : { x: gate.x + gate.width / 2, y: gate.y },
    vertical ? { x: end.x, y: end.y - end.height / 2 } : { x: end.x - end.width / 2, y: end.y },
    2,
  );
}
