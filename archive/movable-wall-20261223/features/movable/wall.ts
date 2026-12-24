import { BLOCK_FRAG, BLOCK_VERT, FIELD_FRAG, FIELD_VERT } from './shaders.ts';
import { noise, type Grid } from './grid.ts';
import type { Surface } from './paint.ts';

export type View = { yaw: number; pitch: number; dist: number; x: number; y: number };
export type Frame = {
  view: View;
  from: number;
  to: number;
  t: number;
  lag: number;
  arc: number;
  flip: boolean;
  axis: [number, number];
  cut: number;
  focus: number;
  read: number;
  index: number;
  towerX: number;
  sortMix: number;
  pointer: [number, number, number];
  hole: [number, number, number, number];
  light: [number, number, number];
  tone: [number, number, number];
  glow: [number, number, number, number];
  relight: number;
  rim: number;
  worksReady: number;
  fade: number;
};
export const LENS = Math.tan((17.5 * Math.PI) / 180);
/** 这个距离上，z=0 的墙面恰好铺满视口。英雄页因此能与墙面逐像素重合。 */
export const HOME = 1 / LENS;

export function eyeOf(v: View): [number, number, number] {
  const c = Math.cos(v.pitch);
  return [
    v.x + Math.sin(v.yaw) * c * v.dist,
    v.y + Math.sin(v.pitch) * v.dist,
    Math.cos(v.yaw) * c * v.dist,
  ];
}
export function matrix(v: View, aspect: number) {
  const [ex, ey, ez] = eyeOf(v);
  const z = [ex - v.x, ey - v.y, ez].map((n) => n / v.dist);
  const len = Math.hypot(z[2], z[0]) || 1;
  const x = [z[2] / len, 0, -z[0] / len];
  const y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
  const near = 0.05,
    far = 30,
    f = HOME,
    a = (far + near) / (near - far),
    b = (2 * far * near) / (near - far);
  const tx = -(x[0] * ex + x[1] * ey + x[2] * ez),
    ty = -(y[0] * ex + y[1] * ey + y[2] * ez),
    tz = -(z[0] * ex + z[1] * ey + z[2] * ez);
  const fx = f / aspect;
  // prettier-ignore
  return new Float32Array([
    fx * x[0], f * y[0], a * z[0], -z[0],
    fx * x[1], f * y[1], a * z[1], -z[1],
    fx * x[2], f * y[2], a * z[2], -z[2],
    fx * tx, f * ty, a * tz + b, -tz,
  ]);
}
/** 世界坐标到屏幕像素，供页面上的按钮贴住墙上的物体。 */
export function toScreen(p: [number, number, number], m: Float32Array, w: number, h: number) {
  const q = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return {
    x: (((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / q) * 0.5 + 0.5) * w,
    y: (0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / q) * 0.5) * h,
  };
}

function cube() {
  const v: number[] = [];
  const face = (n: number[], u: number[], w: number[]) => {
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ])
      v.push(...[0, 1, 2].map((i) => (n[i] + u[i] * a + w[i] * b) / 2), ...n);
  };
  face([0, 0, 1], [1, 0, 0], [0, 1, 0]);
  face([1, 0, 0], [0, 0, -1], [0, 1, 0]);
  face([-1, 0, 0], [0, 0, 1], [0, 1, 0]);
  face([0, 1, 0], [1, 0, 0], [0, 0, -1]);
  face([0, -1, 0], [1, 0, 0], [0, 0, 1]);
  face([0, 0, -1], [-1, 0, 0], [0, 1, 0]);
  return new Float32Array(v);
}

type Uniforms = Record<string, WebGLUniformLocation | null>;
type Slot = 'hero' | 'lit' | 'photos' | 'works';
const UNIT: Record<Slot | 'field', number> = { hero: 0, lit: 1, photos: 2, works: 3, field: 4 };

export class Wall {
  readonly gl: WebGL2RenderingContext;
  readonly maxTexture: number;
  private blocks: { program: WebGLProgram; u: Uniforms };
  private field: { program: WebGLProgram; u: Uniforms };
  private vao: WebGLVertexArrayObject;
  private empty: WebGLVertexArrayObject;
  private buffers: Record<'cell' | 'random' | 'sort', WebGLBuffer>;
  private textures = {} as Record<Slot | 'field', WebGLTexture>;
  private grid: Grid = { cols: 0, rows: 0, count: 0, aspect: 1 };
  private fits = new Float32Array(24);

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL 2 is not available.');
    this.gl = gl;
    this.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    this.blocks = this.build(BLOCK_VERT, BLOCK_FRAG);
    this.field = this.build(FIELD_VERT, FIELD_FRAG);
    this.vao = gl.createVertexArray()!;
    this.empty = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const shape = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, shape);
    gl.bufferData(gl.ARRAY_BUFFER, cube(), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const attribute = (location: number, size: number) => {
      const buffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(location, 1);
      return buffer;
    };
    this.buffers = { cell: attribute(2, 2), random: attribute(3, 4), sort: attribute(4, 4) };
    gl.bindVertexArray(null);
    for (const name of Object.keys(UNIT) as (Slot | 'field')[]) {
      this.textures[name] = gl.createTexture()!;
      this.bind(name);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(4),
      );
      const filter = name === 'field' ? gl.NEAREST : gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
  }
  private build(vertex: string, fragment: string) {
    const gl = this.gl,
      program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(shader) || 'Shader failed');
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(gl.getProgramInfoLog(program) || 'Program failed');
    const u: Uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(program, i)!.name;
      u[name.replace('[0]', '')] = gl.getUniformLocation(program, name);
    }
    return { program, u };
  }
  private bind(name: Slot | 'field') {
    this.gl.activeTexture(this.gl.TEXTURE0 + UNIT[name]);
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.textures[name]);
  }
  setGrid(grid: Grid) {
    this.grid = grid;
    const cells = new Float32Array(grid.count * 2),
      random = new Float32Array(grid.count * 4),
      next = noise(2917);
    for (let i = 0; i < grid.count; i++) {
      cells[i * 2] = i % grid.cols;
      cells[i * 2 + 1] = Math.floor(i / grid.cols);
      for (let k = 0; k < 4; k++) random[i * 4 + k] = next();
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.cell);
    gl.bufferData(gl.ARRAY_BUFFER, cells, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.random);
    gl.bufferData(gl.ARRAY_BUFFER, random, gl.STATIC_DRAW);
  }
  /** 每个方块重排前、重排后的格子坐标。 */
  setOrder(before: Uint32Array, after: Uint32Array) {
    const { cols, count } = this.grid,
      data = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      data[i * 4] = before[i] % cols;
      data[i * 4 + 1] = Math.floor(before[i] / cols);
      data[i * 4 + 2] = after[i] % cols;
      data[i * 4 + 3] = Math.floor(after[i] / cols);
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.sort);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  }
  setFits(fits: (readonly number[])[]) {
    fits.forEach((f, i) => this.fits.set(f, i * 4));
  }
  setField(data: Uint8Array) {
    const gl = this.gl;
    this.bind('field');
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      this.grid.cols,
      this.grid.rows,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      data,
    );
  }
  setImage(name: Slot, source: Surface) {
    const gl = this.gl;
    this.bind(name);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  resize(width: number, height: number, dpr: number) {
    const w = Math.round(width * dpr),
      h = Math.round(height * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }
  render(f: Frame) {
    const gl = this.gl,
      aspect = this.grid.aspect,
      vp = matrix(f.view, aspect);
    if (gl.isContextLost()) return vp;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    let { program, u } = this.field;
    gl.useProgram(program);
    gl.bindVertexArray(this.empty);
    gl.uniform3fv(u.u_tone, f.tone);
    gl.uniform4fv(u.u_glow, f.glow);
    gl.uniform1f(u.u_aspect, aspect);
    gl.uniform1f(u.u_fade, f.fade);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    ({ program, u } = this.blocks);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.useProgram(program);
    gl.bindVertexArray(this.vao);
    gl.uniformMatrix4fv(u.u_vp, false, vp);
    gl.uniform2f(u.u_grid, this.grid.cols, this.grid.rows);
    gl.uniform2i(u.u_pose, f.from, f.to);
    gl.uniform2fv(u.u_flipAxis, f.axis);
    gl.uniform3fv(u.u_ptr, f.pointer);
    gl.uniform4fv(u.u_hole, f.hole);
    gl.uniform4fv(u.u_fit, this.fits);
    gl.uniform3fv(u.u_light, f.light);
    gl.uniform3fv(u.u_eye, eyeOf(f.view));
    const numbers: Record<string, number> = {
      u_aspect: aspect,
      u_t: f.t,
      u_lag: f.lag,
      u_arc: f.arc,
      u_flip: f.flip ? 1 : 0,
      u_cut: f.cut,
      u_focus: f.focus,
      u_read: f.read,
      u_index: f.index,
      u_towerX: f.towerX,
      u_sortMix: f.sortMix,
      u_relight: f.relight,
      u_rim: f.rim,
      u_ready: f.worksReady,
      u_fade: f.fade,
    };
    for (const [name, v] of Object.entries(numbers)) if (u[name]) gl.uniform1f(u[name], v);
    for (const [name, slot] of [
      ['u_hero', 'hero'],
      ['u_lit', 'lit'],
      ['u_photos', 'photos'],
      ['u_works', 'works'],
      ['u_field', 'field'],
    ] as const) {
      this.bind(slot);
      gl.uniform1i(u[name], UNIT[slot]);
    }
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, this.grid.count);
    gl.bindVertexArray(null);
    return vp;
  }
  destroy() {
    const gl = this.gl;
    Object.values(this.textures).forEach((t) => gl.deleteTexture(t));
    Object.values(this.buffers).forEach((b) => gl.deleteBuffer(b));
    gl.deleteProgram(this.blocks.program);
    gl.deleteProgram(this.field.program);
    gl.deleteVertexArray(this.vao);
    gl.deleteVertexArray(this.empty);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
