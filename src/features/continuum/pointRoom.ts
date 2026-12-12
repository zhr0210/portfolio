import { room } from './room';
import { fit } from './surface';
import { gardenAspect, lens, particle, pivot, pointScreen, type Eye, type Lens } from './cloudMath';
import { clamp } from './timeline';

type Renderer = { draw: (view: Lens) => void; destroy: () => void };
type Cloud = { points: Float32Array; count: number };

function scan(source: HTMLCanvasElement, countX: number): Cloud {
  const w = countX,
    h = Math.round(countX / gardenAspect);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const points = new Float32Array(w * h * 7);
  let seed = 129573,
    at = 0;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let y = h - 1; y >= 0; y--)
    for (let x = 0; x < w; x++) {
      const i = (x + y * w) * 4;
      const r = pixels[i] / 255,
        g = pixels[i + 1] / 255,
        b = pixels[i + 2] / 255;
      const u = (x + random() * 0.88) / w,
        v = (y + random() * 0.88) / h;
      const speck = random();
      const fog = speck < 0.038 ? 1.46 : speck < 0.15 ? 0.31 : 0.052;
      const wave = Math.sin(u * 41 + v * 5) * Math.cos(v * 37 - u * 11);
      const ripple = Math.sin(u * 21 + v * 13) * Math.cos(v * 16);
      const glow = clamp(r * 2.1 - g * 0.8 - 0.14);
      const nearEdge = Math.min(u, 1 - u, v, 1 - v);
      const fringe = clamp(1 - nearEdge * 4.6);
      const density = clamp(
        0.21 + 1.75 * g + glow + wave * 0.18 + ripple * 0.24 + 0.38 * (1 - fringe),
        0.015,
        1,
      );
      if (random() > density * clamp(nearEdge * 12 + 0.25 * ripple + 0.25 * glow)) continue;
      const d = particle(
        u,
        v,
        (random() - 0.5) * fog +
          (wave * 0.16 + ripple * 0.31) * (0.8 - 0.72 * glow) +
          0.28 * fringe,
      );
      const spray = fringe * fringe * random() ** 4 * (1 - glow * 0.63);
      d.x += (random() - 0.5) * spray * 1.6;
      d.y += (random() - 0.5) * spray * 1.15;
      points[at++] = d.x;
      points[at++] = d.y;
      points[at++] = d.z;
      const leaf = clamp(0.9 - r * 1.9);
      const sparkle = random();
      const base = 0.024 + leaf * (0.03 + sparkle ** 3 * 0.38);
      points[at++] = r ** 0.61 * 1.11 + 0.57 * base;
      points[at++] = g ** 0.57 * 1.01 + 0.87 * base;
      points[at++] = b ** 0.6 * 0.95 + 0.76 * base;
      points[at++] = 0.56 + 0.84 * sparkle;
    }
  return { points: points.subarray(0, at), count: at / 7 };
}
function gpu(gl: WebGL2RenderingContext, cloud: Cloud): Renderer | null {
  const program = gl.createProgram();
  if (!program) return null;
  const vertex = `#version 300 es
 precision highp float;
 layout(location=0) in vec3 P;
 layout(location=1) in vec4 pigment;
 uniform vec4 spin;
 uniform vec4 optics;
 uniform float opening;
 out vec4 color;
 void main(){
   vec3 p=P-vec3(0.,0.,${pivot.toFixed(2)});
   float t=spin.x*p.z-spin.y*p.x;
   float d=t*spin.z+spin.w*p.y+${pivot.toFixed(2)}+optics.z;
   vec2 projected=vec2(spin.x*p.x+spin.y*p.z,p.y*spin.z-spin.w*t-.13)*optics.xy;
   vec2 photo=vec2(${(2 * room.x - 1).toFixed(5)},${(1 - 2 * room.y).toFixed(5)})+2.*P.xy/vec2(P.z*${gardenAspect.toFixed(8)},P.z);
   gl_Position=vec4(mix(photo*d,projected,opening),d*.8-.34,d);
   gl_PointSize=clamp(optics.w*pigment.a*2.46/max(.3,d),1.,7.);
   color=vec4(pigment.rgb,.92*smoothstep(.25,1.1,d));
 }`;
  const fragment = `#version 300 es
 precision mediump float;
 in vec4 color;
 out vec4 result;
 void main(){
   float r=length(gl_PointCoord-.5);
   if(r>.5)discard;
   result=vec4(color.rgb,color.a*(1.-smoothstep(.22,.5,r)));
 }`;
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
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
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, cloud.points, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
  const spin = gl.getUniformLocation(program, 'spin'),
    optics = gl.getUniformLocation(program, 'optics'),
    opening = gl.getUniformLocation(program, 'opening');
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  return {
    draw(v) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(opening, v.depth);
      gl.uniform4f(spin, v.h, v.s, v.a, v.b);
      gl.uniform4f(optics, v.x, v.f, v.z, Math.max(1.48, w / 638));
      gl.drawArrays(gl.POINTS, 0, cloud.count);
    },
    destroy() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function cpu(el: HTMLCanvasElement, cloud: Cloud): Renderer {
  const ctx = el.getContext('2d')!;
  const { points } = cloud;
  const rgb = new Uint8ClampedArray(cloud.count * 4);
  for (let i = 0; i < cloud.count; i++) {
    for (let c = 0; c < 3; c++) rgb[i * 4 + c] = points[i * 7 + 3 + c] * 255;
    rgb[i * 4 + 3] = 240;
  }
  const colours = new Uint32Array(rgb.buffer);
  return {
    draw(v) {
      const w = el.width,
        h = el.height;
      const image = ctx.createImageData(w, h),
        buffer = new Uint32Array(image.data.buffer);
      const depths = new Float32Array(w * h);
      depths.fill(Infinity);
      for (let i = 0, k = 0; i < cloud.count; i++, k += 7) {
        const p = pointScreen(v, points[k], points[k + 1], points[k + 2]);
        if (p.d < 0.22 || Math.abs(p.x) >= 1 || Math.abs(p.y) >= 1) continue;
        const x = Math.floor((p.x + 1) * 0.5 * w),
          y = Math.floor((1 - p.y) * 0.5 * h);
        const size = Math.max(1, Math.min(Math.round((5 * points[k + 6]) / p.d), 3));
        for (let j = y; j < Math.min(h, y + size); j++)
          for (let l = x; l < Math.min(w, x + size); l++) {
            const idx = j * w + l;
            if (p.d < depths[idx]) {
              depths[idx] = p.d;
              buffer[idx] = colours[i];
            }
          }
      }
      ctx.putImageData(image, 0, 0);
    },
    destroy() {
      el.width = 0;
      el.height = 0;
    },
  };
}

export function pointRoom(mount: HTMLDivElement, source: HTMLCanvasElement) {
  const surface = document.createElement('canvas');
  const gl = surface.getContext('webgl2', {
    alpha: true,
    antialias: false,
    preserveDrawingBuffer: true,
  });
  const cloud = scan(source, gl ? (innerWidth > 820 ? 650 : 450) : 300);
  const primary = gl && gpu(gl, cloud);
  const target = gl && !primary ? document.createElement('canvas') : surface;
  const software = !primary && gl ? scan(source, 300) : cloud;
  let painter = primary || cpu(target, software);
  target.dataset.backend = primary ? 'webgl2' : 'canvas';
  target.setAttribute('aria-hidden', 'true');
  mount.replaceChildren(target);
  let last: Eye | null = null,
    raf = 0;
  const draw = () => {
    raf = 0;
    if (!last || document.hidden || !fit(target, primary ? 1820 : 880)) return;
    painter.draw(lens(last, target.width / target.height));
  };
  const request = () => {
    if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
  };
  const observer = new ResizeObserver(request);
  observer.observe(target);
  const restore = () => {
    if (gl && primary) painter = gpu(gl, cloud) ?? painter;
    request();
  };
  target.addEventListener('webglcontextlost', (e) => e.preventDefault());
  target.addEventListener('webglcontextrestored', restore);
  document.addEventListener('visibilitychange', request);
  return {
    count: primary ? cloud.count : software.count,
    update(eye: Eye) {
      if (
        last &&
        eye.yaw === last.yaw &&
        eye.walk === last.walk &&
        eye.pitch === last.pitch &&
        eye.depth === last.depth
      )
        return;
      last = eye;
      cancelAnimationFrame(raf);
      draw();
    },
    destroy() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('visibilitychange', request);
      target.removeEventListener('webglcontextrestored', restore);
      painter.destroy();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      target.remove();
    },
  };
}
