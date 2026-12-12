import { asset } from '../../lib/assets.js';
import { still } from './Controls';
import { fit } from './surface';
import {
  geometry,
  shape,
  projectEdge,
  SEGMENTS,
  drawBack,
  curl,
  unwind,
  createMesh,
  type Ribbon,
} from './ribbon';
import { vertex, fragment } from './emulsion';
import { clamp, smooth } from './timeline';

function sheet(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
function grey(sheet: HTMLCanvasElement) {
  const c = sheet.getContext('2d')!;
  c.fillStyle = '#131313';
  c.fillRect(0, 0, sheet.width, sheet.height);
  return c;
}
function typography() {
  const canvas = sheet(2048, 2048);
  const c = grey(canvas);
  c.fillStyle = 'black';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = 'white';
  c.textBaseline = 'alphabetic';
  const title = (value: string, band: number, weight: number, spacing: string) => {
    c.save();
    c.font = weight + ' 464px "Helvetica Neue",Arial,sans-serif';
    c.letterSpacing = spacing;
    const m = c.measureText(value);
    const w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
    const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    c.translate(band ? 95 : 12, band * 512 + (band ? 32 : 10));
    c.scale((band ? 1858 : 2024) / w, (band ? 448 : 492) / h);
    c.fillText(value, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    c.restore();
  };
  title('FRAME', 0, 720, '-7px');
  title('SONIC', 1, 760, '-24px');
  title('BERLIN', 2, 820, '-23px');
  c.font = '600 112px monospace';
  c.letterSpacing = '3px';
  c.fillText('KZ    35    ▶     24 FPS', 78, 1536 + 174, 1900);
  c.fillRect(80, 1536 + 261, 1888, 6);
  for (let i = 0; i < 112; i++)
    c.fillRect(80 + 17 * i, 1536 + 294, i % 8 ? 4 : 9, i % 5 ? 90 : 135);
  return canvas;
}
function cover(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = w / scale,
    ih = h / scale;
  c.drawImage(
    img,
    (img.naturalWidth - iw) * 0.5,
    (img.naturalHeight - ih) * 0.5,
    iw,
    ih,
    x,
    y,
    w,
    h,
  );
}
type Painter = {
  draw: (s: Ribbon, buf: Float32Array) => void;
  refresh: () => void;
  dispose: () => void;
};
type Material = { pictures: HTMLCanvasElement; type: HTMLCanvasElement };

function glPainter(canvas: HTMLCanvasElement, m: Material): Painter | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  if (!program) return null;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('Film shader', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const size = uniform('size'),
    aspect = uniform('aspect'),
    lens = uniform('lens'),
    phase = uniform('phase'),
    motion = uniform('motion');
  const mesh = createMesh(10);
  const buffer = gl.createBuffer(),
    order = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 32, 20);
  const texture = (unit: number, name: string, source: HTMLCanvasElement) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(uniform(name), unit);
    return tex;
  };
  const stock = texture(0, 'stock', m.pictures),
    type = texture(1, 'typeplate', m.type);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  return {
    draw(s, data) {
      const { width, height } = canvas;
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(aspect, s.aspect);
      gl.uniform2f(size, width, height);
      gl.uniform4f(lens, s.p, s.mx, s.my, s.focus);
      gl.uniform4f(phase, drawBack(s.p), curl(s.p), unwind(s.p), s.position);
      gl.uniform4f(motion, s.time, s.style, s.turn, 0);
      mesh.write(data);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.vertices);
      gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
    },
    refresh() {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, stock);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.pictures);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    dispose() {
      gl.deleteTexture(type);
      gl.deleteTexture(stock);
      gl.deleteBuffer(order);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

// A low-resolution affine strip approximation for browsers without WebGL.
function inkPainter(canvas: HTMLCanvasElement, m: Material): Painter {
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const film = sheet(4 * 640, 460),
    ctx = film.getContext('2d')!;
  const shadow = sheet(1, 1);
  const labels = sheet(2 * 990, 410),
    label = labels.getContext('2d')!;
  const fill = () => {
    ctx.clearRect(0, 0, film.width, film.height);
    ctx.fillStyle = '#161616';
    ctx.fillRect(0, 0, film.width, film.height);
    const a = m.pictures.width * 0.5,
      b = m.pictures.height * 0.5;
    for (let j = 0; j < 4; j++) {
      ctx.drawImage(
        m.pictures,
        (j % 2) * a,
        Math.floor(j / 2) * b,
        a,
        b,
        j * 640 + 10,
        57,
        620,
        346,
      );
      for (let i = 0; i < 12; i++)
        for (const y of [17, 424]) ctx.clearRect(j * 640 + 13 + (i * 640) / 12, y, 26, 19);
    }
    for (let n = 0; n < 2; n++) {
      const grad = label.createLinearGradient(n * 990, 0, (n + 1) * 990, 128);
      ['#575757', '#eeeeee', '#888888', '#fafafa', '#333333'].forEach((v, i) =>
        grad.addColorStop(i * 0.25, v),
      );
      label.fillStyle = grad;
      label.fillRect(n * 990, 0, 990, 410);
      label.globalCompositeOperation = 'difference';
      label.drawImage(m.type, 0, (n + 1) * 512, 2048, 512, n * 990, 0, 990, 410);
      label.globalCompositeOperation = 'source-over';
    }
  };
  fill();
  return {
    draw(s, buf) {
      const w = canvas.width,
        h = canvas.height;
      c.clearRect(0, 0, w, h);
      const spans = [];
      const step = curl(s.p) > 0.03 ? 1 : 2;
      for (let i = 0; i < SEGMENTS; i += step) spans.push(i * 10);
      spans.sort((i, j) => buf[i + 2] + buf[i + 7] - buf[j + 2] - buf[j + 7]);
      const type = curl(s.p) > 0.44;
      const d = type ? 990 : 640,
        H = type ? 410 : 460;
      for (const k of spans) {
        const a = projectEdge(buf, k, w, h),
          b = projectEdge(buf, k + 5, w, h);
        const e = projectEdge(buf, k + 10 * step, w, h),
          f = projectEdge(buf, k + 10 * step + 5, w, h);
        const u = type
          ? (buf[k + 3] * 6) / 7 + s.time * 0.052 + s.turn * 0.12
          : buf[k + 3] + 0.5 + s.position;
        const start = type
          ? (u - Math.floor(u) + Math.round(s.style)) * d
          : (u - 4 * Math.floor(u / 4)) * d;
        const length = (((type ? 6 : 7) * step) / SEGMENTS) * d;
        const c1 = (e[0] + f[0] - a[0] - b[0]) * 0.5,
          c2 = (e[1] + f[1] - a[1] - b[1]) * 0.5;
        c.setTransform(c1 / length, c2 / length, (b[0] - a[0]) / H, (b[1] - a[1]) / H, a[0], a[1]);
        c.drawImage(
          type ? labels : film,
          Math.min(start, (type ? labels.width : film.width) - length),
          0,
          length,
          H,
          0,
          0,
          length + 1.55,
          H,
        );
      }
      c.resetTransform();
      const fade = 1 - smooth(1.08, 1.56, s.p);
      if (fade > 0) {
        const ww = Math.min(w * 0.884, h * 1.63),
          hh = clamp(ww * 0.246, h * 0.14, h * 0.41);
        const title = fade * smooth(0.39, 0.9, s.p);
        const x = (s.mx + 1) * 0.5 * w,
          y = (s.my + 1) * 0.5 * h;
        const zoom = s.focus * h * 0.146;
        c.fillStyle = 'rgba(0,0,0,' + 0.37 * fade + ')';
        c.fillRect(0, 0, w, h);
        if (zoom > 0.5) {
          c.save();
          c.beginPath();
          c.arc(x, y, zoom, 0, Math.PI * 2);
          c.clip();
          c.drawImage(
            canvas,
            x - 0.61 * zoom,
            y - 0.61 * zoom,
            1.22 * zoom,
            1.22 * zoom,
            x - zoom,
            y - zoom,
            zoom * 2,
            zoom * 2,
          );
          c.restore();
        }
        if (title > 0) {
          // Read just the summit. Occlude letters at the silhouette, and keep the loupe clear.
          const left = Math.floor(Math.max(w * 0.5 - h * 0.166, 0)),
            top = Math.floor(h * 0.241);
          const region = c.getImageData(left, top, w - 2 * left, Math.ceil(h * 0.407));
          const bytes = region.data;
          for (let j = 0; j < region.height; j++) {
            for (let i = 0; i < region.width; i++) {
              const pixel = (j * region.width + i) * 4;
              const darkness = 1 - smooth(40, 58, bytes[pixel]);
              bytes[pixel + 3] = Math.round(
                255 *
                  darkness *
                  smooth(0.048, 0.116, j / h) *
                  (1 - smooth(0.09, 0.164, Math.abs(i - region.width * 0.5) / h)),
              );
            }
          }
          c.save();
          c.globalCompositeOperation = 'screen';
          c.globalAlpha = title;
          if (zoom > 0.5) {
            c.beginPath();
            c.rect(0, 0, w, h);
            c.arc(x, y, zoom, 0, Math.PI * 2);
            c.clip('evenodd');
          }
          c.drawImage(
            m.type,
            0,
            0,
            2048,
            512,
            (w - ww) * 0.5,
            h * (0.416 - 0.17 * (1 - title) - 0.022 * s.my) - hh * 0.5,
            ww,
            hh,
          );
          c.restore();
          if (shadow.width !== region.width || shadow.height !== region.height) {
            shadow.width = region.width;
            shadow.height = region.height;
          }
          shadow.getContext('2d')!.putImageData(region, 0, 0);
          c.drawImage(shadow, left, top);
        }
        const shade = c.createLinearGradient(0, 0, 0, h);
        shade.addColorStop(0, '#020202c4');
        shade.addColorStop(0.31, '#02020200');
        shade.addColorStop(0.56, '#02020200');
        shade.addColorStop(1, '#020202c9');
        c.globalAlpha = fade;
        c.fillStyle = shade;
        c.fillRect(0, 0, w, h);
        c.globalAlpha = 1;
        if (s.p < 0.835) {
          const open = smooth(0.025, 0.835, s.p);
          const cx = w * (0.5 + (1 - open) * (0.132 + 0.146 * smooth(0.62, 1.24, s.aspect)));
          const cy = h * (0.438 + 0.062 * open);
          const width = h * (0.011 + Math.sin(open * Math.PI) * 0.153);
          const radius = Math.hypot(w, h) * 0.594 * open ** 1.2;
          const iris = (r: number) => {
            const path = new Path2D();
            for (let j = 0; j < 8; j++) {
              const a = (j * Math.PI) / 4 - open * 1.64;
              path.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            }
            path.closePath();
            return path;
          };
          c.save();
          c.globalCompositeOperation = 'destination-in';
          c.fillStyle = 'white';
          c.fill(iris(radius + width));
          c.globalCompositeOperation = 'source-over';
          c.strokeStyle = '#272727';
          c.lineWidth = width;
          c.stroke(iris(radius + width * 0.5));
          c.strokeStyle = '#999';
          c.lineWidth = 1.3;
          c.stroke(iris(radius));
          c.stroke(iris(radius + width * 0.92));
          c.restore();
        }
      }
    },
    refresh: fill,
    dispose: () => {},
  };
}

export function createFilm(host: HTMLElement, request: () => void) {
  const width = innerWidth <= 640 ? 896 : 1440,
    height = Math.round(width / 1.746);
  const pictures = sheet(width * 2, height * 2),
    ctx = grey(pictures),
    type = typography();
  let alive = true,
    visible = false,
    dirty = false,
    canvas = document.createElement('canvas');
  const data = geometry();
  const surface = { pictures, type };
  const make = () => {
    let painter = glPainter(canvas, surface);
    if (!painter) {
      canvas = document.createElement('canvas');
      painter = inkPainter(canvas, surface);
      canvas.dataset.renderer = 'canvas';
    } else canvas.dataset.renderer = 'webgl2';
    host.replaceChildren(canvas);
    return painter;
  };
  let painter = make();
  const lost = (e: Event) => e.preventDefault();
  const restore = () => {
    painter.dispose();
    painter = make();
    request();
  };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restore);
  const paths = [
    still('ridge'),
    still('avenue'),
    still('threshold'),
    '/images/about-crops/corridor.webp',
  ];
  paths.forEach((path, index) => {
    const photo = new Image();
    photo.src = asset(path);
    photo
      .decode()
      .then(() => {
        if (!alive) return;
        ctx.filter = 'grayscale(1)';
        cover(ctx, photo, (index % 2) * width, Math.floor(index / 2) * height, width, height);
        ctx.filter = 'none';
        dirty = true;
        if (index === 0) visible = true;
        request();
      })
      .catch(() => {
        if (index === 0) {
          visible = true;
          request();
        }
      });
  });
  return {
    paint(s: Ribbon) {
      const alpha = smooth(0.008, 0.18, s.p) * (1 - smooth(3.62, 3.957, s.p));
      host.style.opacity = String(alpha);
      if (
        !visible ||
        alpha <= 0 ||
        !fit(canvas, canvas.dataset.renderer === 'canvas' ? 1120 : 2080)
      )
        return;
      if (dirty) {
        painter.refresh();
        dirty = false;
      }
      painter.draw(s, shape(data, s));
    },
    dispose() {
      alive = false;
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restore);
      painter.dispose();
      canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    },
  };
}
