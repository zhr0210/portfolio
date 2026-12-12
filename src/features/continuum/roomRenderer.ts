import { room, sourceAt, type View } from './room';

export type Camera = View & { split: number };
type Renderer = { draw: (camera: Camera) => void; dispose: () => void };

const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv=vec2(p.x,1.-p.y);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`;
// Cast one ray into the four corridor walls and the far plane. The original
// camera is the projector. Samples in front of its near edge have no colour.
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D image;
uniform vec3 camera;
uniform vec2 size;
out vec4 color;
const vec2 center=vec2(${room.x},${room.y});
const float farZ=${room.far.toFixed(1)};
void main(){
  vec2 f=uv-center;
  f.x*=size.x/size.y/${room.sourceAspect.toFixed(6)};
  vec2 origin=vec2(camera.x,0.);
  vec2 ray=f-origin/farZ;
  vec2 side=step(vec2(0.),ray)-center-origin;
  vec2 t=abs(side)/max(vec2(.00001),abs(ray));
  float travel=min(farZ-camera.y,min(t.x,t.y));
  float depth=travel+camera.y;
  vec2 src=center+(origin+ray*travel)/depth;
  float known=step(1.,depth);
  vec3 photo=texture(image,src).rgb;
  vec2 pos=(origin+ray*travel);
  vec2 lattice=t.x<t.y?vec2(depth*7.,pos.y*13.):vec2(depth*7.,pos.x*12.);
  if(depth>=farZ-.001)lattice=pos*12.;
  vec2 edges=abs(fract(lattice-.5)-.5)/max(vec2(.0001),fwidth(lattice));
  float grid=1.-smoothstep(.02,.85,min(edges.x,edges.y));
  vec3 fog=vec3(.049,.059,.064)+vec3(.21,.25,.22)*grid*(.7-depth*.06);
  vec2 sampleGrid=src*vec2(218.,114.);
  vec2 q=abs(fract(sampleGrid)-.5);
  float grain=1.-smoothstep(.14,.33,length(q));
  float intensity=dot(photo,vec3(.2126,.7152,.0722));
  vec3 cloud=fog+grain*(mix(photo,vec3(.72,.84,.78),.45)*(.46+intensity*.9));
  float zone=smoothstep(camera.z-.036,camera.z+.036,uv.x);
  vec3 pixel=mix(photo,cloud,zone);
  color=vec4(mix(fog,pixel,known),1.);
}`;

function webgl(gl: WebGL2RenderingContext, image: HTMLImageElement): Renderer | null {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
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
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  const eye = gl.getUniformLocation(program, 'camera'),
    size = gl.getUniformLocation(program, 'size');
  return {
    draw({ pan, move, split }) {
      const w = gl.drawingBufferWidth,
        h = gl.drawingBufferHeight;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(size, w, h);
      gl.uniform3f(eye, pan, move, split);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
}

/** Same projection for browsers without WebGL. Cap the software buffer on mobile. */
function software(canvas: HTMLCanvasElement, image: HTMLImageElement): Renderer {
  const ctx = canvas.getContext('2d')!;
  const src = document.createElement('canvas');
  src.width = image.naturalWidth;
  src.height = image.naturalHeight;
  const input = src.getContext('2d')!;
  input.drawImage(image, 0, 0);
  const rgb = input.getImageData(0, 0, src.width, src.height).data;
  const buffer = document.createElement('canvas');
  const target = buffer.getContext('2d')!;
  return {
    draw(camera) {
      const w = (buffer.width = Math.min(canvas.width, 640));
      const h = (buffer.height = Math.round((w * canvas.height) / canvas.width));
      const pixels = target.createImageData(w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const u = room.x + ((x / w - room.x) * w) / h / room.sourceAspect;
          const pt = sourceAt(u, y / h, camera);
          const source =
            (Math.floor(pt.x * (src.width - 1)) + Math.floor(pt.y * (src.height - 1)) * src.width) *
            4;
          const offset = (x + y * w) * 4;
          const known = pt.z >= 0.9999;
          const photo = x / w < camera.split;
          const dot = Math.hypot(((pt.x * 164) % 1) - 0.5, ((pt.y * 85) % 1) - 0.5) < 0.28;
          const line = (pt.z * 7) % 1 < 0.03;
          for (let i = 0; i < 3; i++)
            pixels.data[offset + i] = known && (photo || dot) ? rgb[source + i] : line ? 50 : 15;
          pixels.data[offset + 3] = 255;
        }
      target.putImageData(pixels, 0, 0);
      ctx.drawImage(buffer, 0, 0, canvas.width, canvas.height);
    },
    dispose() {
      buffer.width = buffer.height = 0;
    },
  };
}

/** Render on camera input, resize or context restoration only. */
export function createRoom(host: HTMLDivElement, photo: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
  });
  const gpu = gl && webgl(gl, photo);
  const surface = !gpu && gl ? document.createElement('canvas') : canvas;
  let renderer = gpu || software(surface, photo);
  host.replaceChildren(surface);
  surface.dataset.backend = gpu ? 'webgl2' : 'canvas';
  let last: Camera | null = null,
    raf = 0;
  const draw = () => {
    raf = 0;
    if (!last || document.hidden || !host.clientWidth || !host.clientHeight) return;
    const scale = Math.min(2, devicePixelRatio, 1580 / host.clientWidth);
    const w = Math.round(host.clientWidth * scale),
      h = Math.round(host.clientHeight * scale);
    if (surface.width !== w || surface.height !== h) {
      surface.width = w;
      surface.height = h;
    }
    renderer.draw(last);
  };
  const request = () => {
    if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
  };
  const restore = () => {
    if (gl) renderer = webgl(gl, photo) || renderer;
    request();
  };
  const resize = new ResizeObserver(request);
  resize.observe(host);
  surface.addEventListener('webglcontextlost', (e) => e.preventDefault());
  surface.addEventListener('webglcontextrestored', restore);
  document.addEventListener('visibilitychange', request);
  return {
    update(camera: Camera) {
      last = camera;
      request();
    },
    destroy() {
      resize.disconnect();
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', request);
      surface.removeEventListener('webglcontextrestored', restore);
      renderer.dispose();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      surface.remove();
    },
  };
}
