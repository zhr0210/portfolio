/**
 * 海报机：每张海报只有一条规矩，版面全由圆的位置推出来。
 * 圆挪一点，整张重排。没有一张是提前画好的。
 */
import { SEED_R, SHEET } from './pose.ts';

/** 画布上用到的那部分接口，测试时可以换成记录器。 */
export type Pen = CanvasRenderingContext2D;
type Ink = readonly [paper: string, ink: string, accent: string, extra: string];
export type Poster = {
  id: number;
  rule: number;
  inks: Ink;
  seed: number;
  /** 圆的老家和半径，以海报宽度为 1，高度为 7/5。 */
  x: number;
  y: number;
  r: number;
};

const W = 1,
  H = 1 / SHEET,
  TAU = Math.PI * 2;
export const INKS: readonly Ink[] = [
  ['#ff4a1c', '#fbfbf8', '#0b0b0b', '#ffc9b8'],
  ['#f4efe4', '#111111', '#e8361f', '#1f49e0'],
  ['#1a3df0', '#f7f3e8', '#ff6a3d', '#0b1650'],
  ['#ffd21f', '#121212', '#e23a1e', '#fff7d6'],
  ['#0f0f0f', '#f5f2ea', '#ff4a1c', '#5b5b58'],
  ['#ffb3cf', '#c2102e', '#143c2b', '#fff0f5'],
  ['#0d5c43', '#ffd8e6', '#f6e24b', '#06281d'],
  ['#d9d4ff', '#2a1a8a', '#ff5a36', '#ffffff'],
  ['#e9e6df', '#0d5c43', '#ff8a00', '#111111'],
  ['#c9f04d', '#10240f', '#ff3d7f', '#ffffff'],
  ['#7a1f2b', '#f7d9b6', '#ff7a4a', '#2c0a10'],
  ['#8fd3ff', '#0b2a6b', '#ff4a1c', '#ffffff'],
];

const rand = (seed: number, i: number) => {
  const v = Math.sin(seed * 91.7 + i * 47.31 + 3.1) * 43758.5453;
  return v - Math.floor(v);
};
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

function dot(c: Pen, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, Math.max(0, r), 0, TAU);
  c.fill();
}

type Rule = (c: Pen, p: Poster, x: number, y: number, r: number) => void;
/** 每条规矩拿到的都只有纸、墨和圆。 */
export const RULES: { name: string; draw: Rule }[] = [
  {
    name: '留白',
    draw(c, p, x, y, r) {
      c.fillStyle = p.inks[1];
      dot(c, x, y, r);
    },
  },
  {
    name: '回声',
    // 一圈套一圈，圆心一路退向对面的角。
    draw(c, p, x, y, r) {
      const n = 13,
        tx = W - x,
        ty = H - y;
      for (let i = n; i >= 0; i--) {
        const k = i / n;
        c.fillStyle = i % 2 ? p.inks[1] : i % 4 ? p.inks[2] : p.inks[0];
        dot(c, x + (tx - x) * k * 0.42, y + (ty - y) * k * 0.42, r * 0.5 + k * 1.15);
      }
      c.fillStyle = p.inks[1];
      dot(c, x, y, r * 0.5);
    },
  },
  {
    name: '切片',
    // 圆切成横条，每条按自己的高度滑开。
    draw(c, p, x, y, r) {
      const R = r * 2.1,
        n = 15,
        h = (R * 2) / n;
      for (let i = 0; i < n; i++) {
        const cy = y - R + h * (i + 0.5),
          half = Math.sqrt(Math.max(0, R * R - (cy - y) ** 2));
        const slip = Math.sin(i * 0.9 + p.seed) * (0.08 + Math.abs(x - 0.5) * 0.9);
        c.fillStyle = p.inks[i % 5 === 2 ? 2 : 1];
        c.fillRect(x - half + slip, cy - h * 0.42, half * 2, h * 0.84);
      }
    },
  },
  {
    name: '网点',
    // 网点离圆越近越大。
    draw(c, p, x, y, r) {
      const n = 13,
        s = W / n;
      c.fillStyle = p.inks[1];
      for (let j = 0; j <= Math.ceil(H / s); j++)
        for (let i = 0; i < n; i++) {
          const gx = (i + 0.5) * s,
            gy = (j + 0.5) * s,
            d = Math.hypot(gx - x, gy - y);
          dot(c, gx, gy, s * 0.62 * clamp(1.15 - d / (r * 4.4), 0.08, 1));
        }
      c.fillStyle = p.inks[2];
      dot(c, x, y, r * 0.62);
    },
  },
  {
    name: '放射',
    draw(c, p, x, y, r) {
      const n = 18 + (p.seed % 3) * 6;
      c.fillStyle = p.inks[1];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + p.seed;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3);
        c.lineTo(x + Math.cos(a + TAU / n / 2) * 3, y + Math.sin(a + TAU / n / 2) * 3);
        c.fill();
      }
      c.fillStyle = p.inks[0];
      dot(c, x, y, r * 1.25);
      c.fillStyle = p.inks[2];
      dot(c, x, y, r);
    },
  },
  {
    name: '拼砖',
    // 每块砖是四分之一个圆，都转过去看着圆。
    draw(c, p, x, y, r) {
      const n = 5,
        s = W / n;
      for (let j = 0; j < H / s; j++)
        for (let i = 0; i < n; i++) {
          const gx = i * s,
            gy = j * s,
            dx = x - gx - s / 2,
            dy = y - gy - s / 2,
            k = Math.floor(rand(p.seed, i * 7 + j * 13) * 3);
          c.fillStyle = p.inks[k === 0 ? 2 : k === 1 ? 1 : 3];
          c.beginPath();
          const qx = dx > 0 ? gx + s : gx,
            qy = dy > 0 ? gy + s : gy;
          const from = dx > 0 ? (dy > 0 ? Math.PI : Math.PI / 2) : dy > 0 ? -Math.PI / 2 : 0;
          c.moveTo(qx, qy);
          c.arc(qx, qy, s, from, from + Math.PI / 2);
          c.fill();
        }
      c.fillStyle = p.inks[0];
      dot(c, x, y, r * 0.95);
      c.fillStyle = p.inks[1];
      dot(c, x, y, r * 0.68);
    },
  },
  {
    name: '套印',
    // 三个版没对准，反而好看。
    draw(c, p, x, y, r) {
      const R = r * 1.75,
        dx = (0.5 - x) * 0.7 + 0.06,
        dy = (H / 2 - y) * 0.5 + 0.05;
      c.globalCompositeOperation = p.inks[0] === '#0f0f0f' ? 'screen' : 'multiply';
      [p.inks[2], p.inks[1], p.inks[3]].forEach((ink, i) => {
        c.fillStyle = ink;
        dot(c, x + dx * (i - 0.4), y + dy * (i - 0.4), R * (1 - i * 0.12));
      });
      c.globalCompositeOperation = 'source-over';
    },
  },
  {
    name: '绕行',
    // 竖线遇到圆就让开。
    draw(c, p, x, y, r) {
      const n = 21;
      c.strokeStyle = p.inks[1];
      c.lineWidth = 0.02;
      c.lineJoin = 'round';
      for (let i = 0; i <= n; i++) {
        const base = (i / n) * 1.1 - 0.05,
          side = base < x ? -1 : 1;
        c.beginPath();
        for (let j = 0; j <= 34; j++) {
          const gy = (j / 34) * H,
            dy = gy - y,
            wall = Math.sqrt(Math.max(0, (r * 1.7) ** 2 - dy * dy)),
            gap = Math.abs(base - x),
            push = wall * Math.exp(-gap / (r * 1.5));
          const gx = base + side * push;
          if (j) c.lineTo(gx, gy);
          else c.moveTo(gx, gy);
        }
        c.stroke();
      }
      c.fillStyle = p.inks[2];
      dot(c, x, y, r * 0.92);
    },
  },
  {
    name: '山脊',
    // 一行行横线，被圆顶起来。
    draw(c, p, x, y, r) {
      const n = 24;
      c.lineWidth = 0.009;
      for (let i = 0; i < n; i++) {
        const base = 0.16 + (i / n) * (H - 0.22),
          k = Math.exp(-(((base - y) / (r * 2.3)) ** 2));
        c.beginPath();
        c.moveTo(0.08, base);
        for (let j = 0; j <= 48; j++) {
          const gx = 0.08 + (j / 48) * 0.84,
            bump = Math.exp(-(((gx - x) / (r * 1.25)) ** 2)) * k;
          const rough = 0.7 + 0.3 * Math.sin(j * 0.9 + i * 1.7 + p.seed);
          c.lineTo(gx, base - bump * rough * 0.27);
        }
        c.fillStyle = p.inks[0];
        c.strokeStyle = i % 6 === 3 ? p.inks[2] : p.inks[1];
        c.lineTo(0.92, base + 0.03);
        c.lineTo(0.08, base + 0.03);
        c.fill();
        c.stroke();
      }
    },
  },
  {
    name: '棋盘',
    // 棋盘布上放了一颗球。
    draw(c, p, x, y, r) {
      const n = 12,
        s = W / n,
        R = r * 2.4;
      const warp = (gx: number, gy: number) => {
        const dx = gx - x,
          dy = gy - y,
          d = Math.hypot(dx, dy) / R;
        if (d >= 1 || d < 1e-6) return [gx, gy] as const;
        const k = Math.sin((d * Math.PI) / 2) / d;
        return [x + dx * k, y + dy * k] as const;
      };
      c.fillStyle = p.inks[1];
      c.beginPath();
      for (let j = -1; j <= Math.ceil(H / s); j++)
        for (let i = -1; i <= n; i++) {
          if ((i + j) & 1) continue;
          for (let e = 0; e < 8; e++) {
            const t = (e % 2) / 2,
              edge = e >> 1;
            const ux = edge === 0 ? t : edge === 1 ? 1 : edge === 2 ? 1 - t : 0,
              uy = edge === 0 ? 0 : edge === 1 ? t : edge === 2 ? 1 : 1 - t;
            const [gx, gy] = warp((i + ux) * s, (j + uy) * s);
            if (e) c.lineTo(gx, gy);
            else c.moveTo(gx, gy);
          }
          c.closePath();
        }
      c.fill();
    },
  },
  {
    name: '分家',
    // 两条线从圆心出发，把纸分成四户，各刷各的颜色。
    draw(c, p, x, y, r) {
      const order = [1, 2, 3, 0].map((v, i) => p.inks[(v + i * (p.seed % 3)) % 4]);
      c.fillStyle = order[0];
      c.fillRect(0, 0, x, y);
      c.fillStyle = order[1];
      c.fillRect(x, 0, W - x, y);
      c.fillStyle = order[2];
      c.fillRect(0, y, x, H - y);
      c.fillStyle = order[3];
      c.fillRect(x, y, W - x, H - y);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = order[3 - i];
        c.beginPath();
        c.moveTo(x, y);
        c.arc(x, y, r * 2, Math.PI + (i * Math.PI) / 2, Math.PI * 1.5 + (i * Math.PI) / 2);
        c.fill();
      }
    },
  },
  {
    name: '挤',
    // 一群圆，谁都想离主角近一点，又都怕碰到它。
    draw(c, p, x, y, r) {
      for (let i = 0; i < 95; i++) {
        const a = i * 2.39996,
          R = r * 1.5 + Math.sqrt(i) * 0.105,
          size = 0.042 * (0.45 + rand(p.seed, i) * 0.9) * (1 + R * 0.35);
        c.fillStyle = p.inks[i % 7 === 0 ? 2 : i % 11 === 0 ? 3 : 1];
        dot(c, x + Math.cos(a) * R, y + Math.sin(a) * R, size);
      }
      c.fillStyle = p.inks[2];
      dot(c, x, y, r);
    },
  },
];

/** 先铺纸，再按规矩画。画布已经缩放到海报宽度为 1。 */
export function print(c: Pen, p: Poster, x = p.x, y = p.y) {
  c.fillStyle = p.inks[0];
  c.fillRect(0, 0, W, H);
  RULES[p.rule].draw(c, p, x, y, p.r);
}

/**
 * 一整墙海报。第一张和最后一张固定：
 * 前者接住灯，铺满屏幕时就是那个圆；后者是黑底白圆，放大后就是下一章的球。
 */
export function wall(count: number, seed: number, first: number, last: number): Poster[] {
  return Array.from({ length: count }, (_, id) => {
    if (id === first) return { id, rule: 0, inks: INKS[0], seed: 1, x: 0.5, y: H / 2, r: SEED_R };
    if (id === last)
      return {
        id,
        rule: 0,
        inks: ['#080808', '#fbfbf8', '#fbfbf8', '#fbfbf8'],
        seed: 1,
        x: 0.5,
        y: H / 2,
        r: SEED_R,
      };
    // 相邻的海报换规矩也换颜色。
    const rule = 1 + ((id * 5 + seed * 3) % (RULES.length - 1)),
      inks = INKS[1 + ((id * 7 + seed * 5) % (INKS.length - 1))];
    return {
      id,
      rule,
      inks,
      seed: (id * 13 + seed * 29) % 97,
      x: 0.28 + rand(seed + id, 1) * 0.44,
      y: H * (0.26 + rand(seed + id, 2) * 0.48),
      r: 0.12 + rand(seed + id, 3) * 0.07,
    };
  });
}
export { H as TALL };
