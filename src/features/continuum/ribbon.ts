import { clamp, mix, smooth } from './timeline.ts';

export type Ribbon = {
  p: number;
  aspect: number;
  time: number;
  mx: number;
  my: number;
  position: number;
  turn: number;
  style: number;
  focus: number;
  still: boolean;
};
export const SEGMENTS = 480;
export const CELLS = 7;
export const FOCAL = 2.16;
const TAU = Math.PI * 2;
const { sin, cos, hypot } = Math;
export const geometry = () => new Float32Array((SEGMENTS + 1) * 10);
export const curl = (p: number) => smooth(2.14, 2.94, p);
export const unwind = (p: number) => smooth(3.16, 3.96, p);
export const drawBack = (p: number) => smooth(1.085, 1.94, p);

function loop(t: number, phase: number, variant: number) {
  const a = t + phase * 0.26;
  const b = 2 * t - phase * 0.14;
  // The two typographic studies share a closed surface. Deform a trefoil into a folded orbit.
  const ring = 2.35 + 0.29 * sin(3 * t + phase);
  const bx = ring * cos(t),
    by = ring * sin(t) * 0.86,
    bz = 1.33 * cos(2 * t + phase);
  return [
    mix(sin(a) + 1.93 * sin(b), bx, variant),
    mix(cos(a) - 1.93 * cos(b), by, variant),
    mix(-1.32 * sin(a + b), bz, variant),
  ];
}

export function shape(buffer: Float32Array, s: Ribbon) {
  const { p, aspect, time, mx, my, turn, style } = s;
  const small = smooth(0.76, 1.44, aspect);
  const back = drawBack(p),
    bend = curl(p),
    away = unwind(p);
  const initial =
    Math.max(aspect, 1.78) * 1.16 * (1 + 0.06 * s.focus + 0.53 * (1 - smooth(0.12, 1.1, p)));
  const card = mix(initial, clamp(aspect * 0.337, 0.39, 0.74), back);
  const velocity = (p - 2) * 0.96;
  const rise = clamp(0.18 * aspect, 0.117, 0.198);
  const angle = 0.18 + turn * 1.32 + time * 0.105 + mx * 0.32 + smooth(2.12, 3.95, p) * 1.25;
  const yaw = my * 0.46 + turn * 0.27 + sin(time * 0.21) * 0.19;
  const ph = time * 0.44 + turn * 3.6 + (p - 3) * 3.7;
  const radius = clamp(aspect * 0.132, 0.044, 0.117) * (1 + 0.29 * Math.sin(Math.PI * away));
  const thickness = radius * (1.61 + style * 0.05);
  const sy = 1.08 + 0.17 * small,
    sx = 1.02 + 0.64 * small;
  const shift = (1 - back) * mx * 0.014;
  const wireY = -0.025 - 0.064 * (1 - small);
  for (let k = 0; k <= SEGMENTS; k++) {
    const u = k / SEGMENTS - 0.5;
    const q = u * CELLS;
    const arc = q * 1.56 + velocity + mx * 0.33;
    const tx = 0.43 * cos(arc) * sin(arc * 0.61) + 0.17 + my * 0.29;
    const roll = 0.76 * sin(arc + 0.82) - 0.27 + 0.42 * my + 0.7 * velocity;
    const z = back * (0.43 * cos(arc - 0.22) + 0.1 * sin(arc * 2 + 0.45));
    const x = q * card + shift;
    const y =
      back * (-0.037 - (1 - small) * 0.042 - rise * sin(arc) + 0.028 * q + 0.028 * my) +
      (1 - back) * (0.07 + my * 0.012 + 0.08 * (1 - smooth(0.1, 0.9, p)));
    let centerX = x,
      centerY = y,
      centerZ = z;
    let axisX = back * tx * card * 0.69,
      axisY = card * mix(1 / (1.746 * 0.752), cos(roll) * 0.72, back);
    let axisZ = back * card * sin(roll) * 0.82;
    if (bend > 0) {
      const t = (u + 0.5) * TAU;
      const [a, b, c] = loop(t, ph, style);
      const next = loop(t + 0.0005, ph, style);
      const dx = next[0] - a,
        dy = next[1] - b,
        dz = next[2] - c;
      const run = Math.max(0.00001, hypot(dx, dy)),
        len = hypot(run, dz);
      // Project the strip's two edges in the normal plane of its centreline.
      const twist = (0.95 + 0.3 * style) * sin(t * 3 + ph) + 0.42 * sin(t * 2 + ph * 0.33) + 0.24;
      const d = cos(twist),
        e = sin(twist);
      const ax = (-dy * d - ((dx * dz) / len) * e) / run,
        ay = (dx * d - ((dy * dz) / len) * e) / run,
        az = (run / len) * e;
      const rollX = cos(angle),
        rollY = sin(angle),
        cy = cos(yaw),
        syaw = sin(yaw);
      const rotate = (x: number, y: number, z: number) => {
        const tilt = y * cy - z * syaw;
        return [
          (x * rollX - tilt * rollY) * sx,
          (x * rollY + tilt * rollX) * sy,
          (y * syaw + z * cy) * 1.65,
        ];
      };
      const spine = rotate(a, b, c),
        axis = rotate(ax, ay, az);
      const strand = TAU * u + away * 2.4;
      const width = aspect * (1.63 - 0.66 * small);
      const fall = smooth(0.41, 0.99, away);
      const lead = 0.054 * small;
      centerX = mix(x, mix(lead + radius * spine[0], u * width, away), bend);
      centerY = mix(
        y,
        mix(-0.045 + radius * spine[1], wireY + 0.15 * sin(strand * 1.75) * (1 - fall), away),
        bend,
      );
      centerZ = mix(z, mix(radius * spine[2], 0.31 * sin(strand), away), bend);
      axisX = mix(axisX, thickness * axis[0] * (1 - away), bend);
      axisY = mix(axisY, mix(thickness * axis[1], 0.24 * (1 - fall) * cos(strand), away), bend);
      axisZ = mix(axisZ, thickness * axis[2] * (1 - away), bend);
    }
    for (let edge = 0; edge < 2; edge++) {
      const j = k * 10 + edge * 5;
      const v = edge - 0.5;
      buffer[j] = centerX + axisX * v;
      buffer[j + 1] = centerY + axisY * v;
      buffer[j + 2] = centerZ + axisZ * v;
      buffer[j + 3] = q;
      buffer[j + 4] = edge;
    }
  }
  const settle = smooth(0.58, 1, bend) * (1 - smooth(0.06, 0.4, away));
  if (settle > 0) frameLoop(buffer, aspect, settle, small);
  return buffer;
}

export function projectEdge(data: Float32Array, i: number, w: number, h: number) {
  const f = h / (1 - data[i + 2] / FOCAL);
  return [w * 0.5 + f * data[i], h * 0.5 + f * data[i + 1]];
}
/** Reframe in projected coordinates, leaving the captions and controls in clear space. */
function frameLoop(data: Float32Array, aspect: number, weight: number, wide: number) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (let i = 0; i < data.length; i += 5) {
    const k = 1 - data[i + 2] / FOCAL;
    const x = data[i] / k,
      y = data[i + 1] / k;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const centerY = mix(-0.1, -0.061, wide);
  const scale = Math.min(
    (aspect * mix(0.918, 0.827, wide)) / (right - left),
    mix(0.45, 0.69, wide) / (bottom - top),
  );
  for (let i = 0; i < data.length; i += 5) {
    const k = 1 - data[i + 2] / FOCAL;
    data[i] = mix(data[i], (data[i] - (left + right) * 0.5 * k) * scale, weight);
    data[i + 1] = mix(
      data[i + 1],
      (data[i + 1] - (top + bottom) * 0.5 * k) * scale + centerY * k,
      weight,
    );
  }
}

/** Split the ruled surface across its width. Neighbouring vertices share the
 * same tangent, keeping studio reflections continuous under sharp twists. */
export function createMesh(steps: number) {
  const row = steps + 1;
  const vertices = new Float32Array((SEGMENTS + 1) * row * 8);
  const indices = new Uint16Array(SEGMENTS * steps * 6);
  let at = 0;
  for (let i = 0; i < SEGMENTS; i++)
    for (let j = 0; j < steps; j++) {
      const v = i * row + j;
      indices[at++] = v;
      indices[at++] = v + 1;
      indices[at++] = v + row;
      indices[at++] = v + row;
      indices[at++] = v + 1;
      indices[at++] = v + row + 1;
    }
  return {
    vertices,
    indices,
    write(data: Float32Array) {
      for (let i = 0; i <= SEGMENTS; i++) {
        const base = i * 10;
        const before = Math.max(0, base - 10),
          after = Math.min(SEGMENTS * 10, base + 10);
        const bx = data[base + 5] - data[base],
          by = data[base + 6] - data[base + 1],
          bz = data[base + 7] - data[base + 2];
        for (let j = 0; j <= steps; j++) {
          const k = (i * row + j) * 8,
            v = j / steps;
          const dx = mix(data[after] - data[before], data[after + 5] - data[before + 5], v);
          const dy = mix(data[after + 1] - data[before + 1], data[after + 6] - data[before + 6], v);
          const dz = mix(data[after + 2] - data[before + 2], data[after + 7] - data[before + 7], v);
          vertices[k] = data[base] + v * bx;
          vertices[k + 1] = data[base + 1] + v * by;
          vertices[k + 2] = data[base + 2] + v * bz;
          vertices[k + 3] = data[base + 3];
          vertices[k + 4] = v;
          vertices[k + 5] = dy * bz - dz * by;
          vertices[k + 6] = dz * bx - dx * bz;
          vertices[k + 7] = dx * by - dy * bx;
        }
      }
    },
  };
}
