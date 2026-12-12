import { clamp } from './timeline';
import { fit, type Study } from './surface';

const TAU = Math.PI * 2;
const { sin, cos } = Math;
const studioWidth = 900,
  studioHeight = 1110;

function surface(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d', { alpha: false })!;
  return () => {
    if (!fit(canvas)) return;
    context.setTransform(canvas.width / studioWidth, 0, 0, canvas.height / studioHeight, 0, 0);
    return context;
  };
}

/** Sweep a rotating ellipse around a continuous three-lobed spatial path.
    Orthogonal sections vary with phase and frequency. Depth controls the ink. */
export function sonic(canvas: HTMLCanvasElement): Study {
  const begin = surface(canvas);
  return {
    draw(time, amount) {
      const c = begin();
      if (!c) return;
      c.fillStyle = '#111816';
      c.fillRect(0, 0, studioWidth, studioHeight);
      const aura = c.createRadialGradient(410, 482, 25, 450, 511, 620);
      aura.addColorStop(0, '#26332d');
      aura.addColorStop(1, '#101513');
      c.fillStyle = aura;
      c.fillRect(0, 0, 900, 1110);
      const t = time * 0.42;
      c.save();
      c.translate(441, 479);
      c.rotate(-0.26 + 0.1 * cos(t * 0.8));
      c.globalCompositeOperation = 'lighter';
      const count = 238;
      for (let j = 0; j < count; j++) {
        const a = (j / count) * TAU;
        const phi = 3 * a + amount * 5.5 + t;
        const ring = 272 + 49 * sin(phi * 2) + 36 * amount * cos(5 * a - t);
        const x = ring * cos(a),
          y = ring * sin(a) * 0.93,
          z = 134 * sin(phi);
        const warp = 0.68 + 0.43 * sin(phi) + amount * 0.49;
        const tilt = 2 * a + 0.8 * sin(3 * a + t) + amount * 3.6;
        const rx = cos(tilt),
          ry = sin(tilt);
        const fade = clamp(0.59 + z / 350);
        c.beginPath();
        for (let k = 0; k <= 56; k++) {
          const b = (TAU * k) / 56;
          const dx = cos(b) * 132 * warp;
          const dy = sin(b) * (38 + 72 * (0.5 + 0.5 * sin(2 * a + t)));
          const depth = 1200 / (1200 - z - 42 * sin(b));
          const xx = (x + rx * dx - ry * dy) * depth,
            yy = (y + ry * dx + rx * dy) * depth;
          if (k) c.lineTo(xx, yy);
          else c.moveTo(xx, yy);
        }
        c.lineWidth = j % 6 ? 1.1 : 1.5;
        c.strokeStyle = 'rgba(175,205,185,' + (0.11 + 0.51 * fade) + ')';
        c.stroke();
      }
      c.restore();
      c.fillStyle = '#e9eadc';
      c.textAlign = 'center';
      c.font = 'italic 134px "Times New Roman",serif';
      c.fillText('Sonic', 452, 535);
      c.textAlign = 'left';
      c.font = '18px monospace';
      c.fillText('FREQUENCY', 38, 56);
      c.textAlign = 'right';
      c.fillText(Math.round(88 + amount * 352) + ' Hz', 862, 56);
      c.textAlign = 'left';
      c.font = '500 87px "Helvetica Neue",Arial,sans-serif';
      c.fillText('Sound as form.', 34, 1025, 730);
      c.font = '16px monospace';
      c.fillStyle = '#b4c4b7';
      c.fillText('FIG. 01   /   HARMONIC STUDY', 38, 1075);
      for (let n = 0; n <= 37; n++) {
        const x = 583 + n * 7.5,
          h = 4 + Math.pow(sin(n * 0.29 + t), 2) * 9 + 12 * amount * Math.pow(cos(n * 1.1 + t), 4);
        c.fillRect(x, 1069 - h * 0.5, 2, h);
      }
    },
  };
}

function typeset() {
  const print = document.createElement('canvas');
  print.width = 1350;
  print.height = 1665;
  const c = print.getContext('2d')!;
  c.scale(1.5, 1.5);
  c.fillStyle = '#e6e3d8';
  c.fillRect(0, 0, 900, 1110);
  c.fillStyle = '#151813';
  c.strokeStyle = '#151813';
  c.lineWidth = 2;
  c.fillRect(45, 74, 810, 3);
  c.fillRect(45, 945, 810, 3);
  c.fillRect(45, 554, 810, 2);
  c.font = 'bold 24px Arial';
  c.fillText('FASHION WEEK', 45, 56);
  c.textAlign = 'right';
  c.fillText('BERLIN 2022', 855, 56);
  c.font = 'bold 578px "Helvetica Neue",Arial';
  c.textAlign = 'left';
  const set = (text: string, x: number, y: number, width: number, height: number) => {
    c.save();
    c.translate(x, y);
    const m = c.measureText(text);
    c.scale(
      width / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft),
      height / m.actualBoundingBoxAscent,
    );
    c.fillText(text, m.actualBoundingBoxLeft, 0);
    c.restore();
  };
  set('BER', 45, 538, 810, 440);
  set('LIN', 45, 924, 810, 353);
  c.font = '22px Arial';
  c.fillText('IDENTITY', 45, 999);
  c.font = 'italic 80px "Times New Roman"';
  c.fillText('Modewoche', 40, 1072);
  c.textAlign = 'right';
  c.font = 'bold 91px Arial';
  c.fillText('FW—22', 852, 1056);
  c.lineWidth = 1;
  for (let n = 0; n < 56; n++) c.fillRect(385 + n * 1.8, 979, 1 + (n % 3) * 0.12, 88);
  for (let y = 0; y < 1110; y += 3) {
    c.fillStyle = y % 2 ? '#2022190b' : '#fffee918';
    c.fillRect(0, y, 900, 1);
  }
  return print;
}

/** Fold one printed type specimen over rippling cloth. Diffuse light follows
    the local slope, so the letterforms and the highlights turn together. */
export function berlin(canvas: HTMLCanvasElement): Study {
  const begin = surface(canvas);
  const print = typeset();
  return {
    draw(time, amount) {
      const c = begin();
      if (!c) return;
      c.fillStyle = '#797a73';
      c.fillRect(0, 0, 900, 1110);
      const phase = time * 0.85 + amount * 7;
      c.save();
      c.translate(450, 555);
      c.rotate(-0.047);
      c.scale(1.05, 1.09);
      c.translate(-450, -555);
      const z = (u: number) =>
        0.47 * sin(11 * u + phase) +
        0.32 * cos(u * 23 - 1.2 + phase) +
        0.12 * sin(u * 41 + phase * 0.5);
      const strength = 0.38 + 0.82 * amount;
      const px = (u: number) => 900 * u + 17 * strength * z(u);
      const step = 2;
      for (let x = -60; x < 962; x += step) {
        const u = x / 900;
        const h = z(u);
        const dx = px(u),
          width = px((x + step) / 900) - dx;

        const height = 1110 + h * 45 * strength;
        const y = -(height - 1110) * 0.5 + (h * 42 + 22 * sin(u * 8 + phase)) * strength;
        const crop = clamp(x, 0, 898);
        c.drawImage(print, crop * 1.5, 0, 3, 1665, dx, y, width + 1, height);
        const slope = (z(u + 0.001) - h) * 45;
        const v = 0.3 + strength * (0.27 * h + 0.55 * slope);
        c.fillStyle =
          v > 0
            ? 'rgba(15,17,15,' + clamp(v, 0, 0.76) + ')'
            : 'rgba(250,249,231,' + clamp(-v, 0, 0.34) + ')';
        c.fillRect(dx, y, width + 0.2, height);
      }
      c.restore();
      const shade = c.createLinearGradient(0, 0, 800, 1110);
      shade.addColorStop(0, '#070a0c16');
      shade.addColorStop(0.52, '#e5e3df08');
      shade.addColorStop(1, '#16191456');
      c.fillStyle = shade;
      c.fillRect(0, 0, 900, 1110);
    },
    dispose: () => {
      print.width = 0;
      print.height = 0;
    },
  };
}
