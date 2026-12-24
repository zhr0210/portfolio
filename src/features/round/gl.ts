import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  CustomBlending,
  DataTexture,
  DoubleSide,
  FloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Matrix3,
  Mesh,
  NearestFilter,
  NoColorSpace,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RedFormat,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import * as shaders from './glsl';
import { BARS } from './grade';
import { noise, type Cloud } from './pixels';
import { FRAMES } from './score';

/** 相机放在这里时，z = 0 平面的画面半高正好是 1。 */
export const EYE = 3.4;
export const DECK = 5; // 同时画出来的联想图张数
export const SIDES = 3;

type Uniforms = Record<string, { value: unknown }>;
export type Quad = Mesh<PlaneGeometry, ShaderMaterial>;
export const u = (mesh: { material: ShaderMaterial }) => mesh.material.uniforms;

let empty: DataTexture | null = null;
export const blank = () => {
  if (!empty) {
    empty = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    empty.needsUpdate = true;
  }
  return empty;
};

function material(source: { vertex: string; fragment: string }, uniforms: Uniforms, solid = false) {
  return new ShaderMaterial({
    vertexShader: source.vertex,
    fragmentShader: source.fragment,
    uniforms,
    transparent: true,
    premultipliedAlpha: true,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    depthTest: solid,
    depthWrite: solid,
    side: DoubleSide,
  });
}

export function texture(image: TexImageSource, { mips = true, anisotropy = 1 } = {}) {
  const t = new Texture(image as HTMLImageElement);
  t.colorSpace = NoColorSpace;
  t.flipY = false;
  t.generateMipmaps = mips;
  t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
  t.magFilter = LinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

const v = (value: unknown) => ({ value });

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera((Math.atan(1 / EYE) * 360) / Math.PI, 1, 0.1, 30);
  readonly orb: Quad;
  readonly lens: Quad;
  readonly wheel: Quad;
  readonly deck: Quad[];
  readonly sides: Quad[];
  readonly prints: Quad[];
  readonly cloud: Points<BufferGeometry, ShaderMaterial>;
  readonly bars: DataTexture;
  readonly anisotropy: number;
  private readonly scene = new Scene();
  private readonly quad = new PlaneGeometry(2, 2);
  aspect = 1;

  constructor(canvas: HTMLCanvasElement, count: number) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    const r = this.renderer;
    r.outputColorSpace = LinearSRGBColorSpace;
    r.setClearColor(0, 0);
    r.debug.checkShaderErrors = import.meta.env.DEV;
    this.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
    this.camera.position.z = EYE;

    this.orb = this.add(shaders.orb, 3, {
      uReach: v(1.3),
      uCrisp: v(0),
      uHalo: v(1),
      uPower: v(1),
    });
    this.lens = this.add(shaders.lens, 1, {
      uMap: v(blank()),
      uDepth: v(blank()),
      uReach: v(1.04),
      uOpen: v(1),
      uWhite: v(1),
      uBlur: v(0),
      uFocus: v(0.5),
      uFade: v(1),
      uRim: v(1),
      uReady: v(0),
      uTilt: v(new Vector2()),
    });
    this.bars = new DataTexture(new Float32Array(BARS), BARS, 1, RedFormat, FloatType);
    this.bars.minFilter = this.bars.magFilter = NearestFilter;
    this.wheel = this.add(shaders.wheel, 2, {
      uAtlas: v(blank()),
      uBars: v(this.bars),
      uReach: v(1.72),
      uTurn: v(0),
      uFrame: v(0),
      uRing: v(0),
      uUnroll: v(0),
      uBarsOn: v(0),
      uFade: v(1),
      uReady: v(0),
      uCols: v(6),
      uRows: v(4),
      uCount: v(FRAMES),
      uSpeed: v(0),
      uTint: v(new Vector2()),
    });
    this.deck = Array.from({ length: DECK }, () =>
      this.add(shaders.card, 10, {
        uMap: v(blank()),
        uHalf: v(new Vector2(1, 1)),
        uAngle: v(0),
        uGrow: v(1),
        uRound: v(0),
        uDim: v(1),
        uFade: v(1),
      }),
    );
    const picture = () => ({
      uMap: v(blank()),
      uRect: v(new Vector4()),
      uZ: v(0),
      uFade: v(0),
      uDim: v(1),
      uBrush: v(0),
      uPointer: v(new Vector3()),
    });
    this.sides = Array.from({ length: SIDES }, () => this.add(shaders.print, 50, picture()));
    this.prints = [0, 1].map(() => this.add(shaders.print, 70, picture()));

    const g = new BufferGeometry();
    const seed = Float32Array.from({ length: count }, (_, i) => noise(i + 11));
    g.setAttribute('aSeed', new BufferAttribute(seed, 1));
    this.cloud = new Points(
      g,
      material(
        shaders.points,
        {
          uT: v(0),
          uSizeFrom: v(0.01),
          uSizeTo: v(0.01),
          uScreen: v(800),
          uBrush: v(0),
          uFlat: v(1),
          uFade: v(1),
          uPlaceFrom: v(new Vector4()),
          uPlaceTo: v(new Vector4()),
          uSpinFrom: v(new Matrix3()),
          uSpinTo: v(new Matrix3()),
          uPointer: v(new Vector3()),
        },
        true,
      ),
    );
    this.cloud.frustumCulled = false;
    this.cloud.visible = false;
    this.cloud.renderOrder = 60;
    this.scene.add(this.cloud);
  }
  private add(
    source: { vertex: string; fragment: string },
    order: number,
    uniforms: Uniforms,
  ): Quad {
    const mesh = new Mesh(
      this.quad,
      material(source, { uDisc: v(new Vector3(0, 0, 1)), uPixel: v(0.002), ...uniforms }),
    );
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.scene.add(mesh);
    return mesh;
  }
  /** 换上两张画面的点。同一份缓冲只上传一次。 */
  cast(from: Packed, to: Packed) {
    const g = this.cloud.geometry;
    if (g.getAttribute('aFrom') !== from.place) {
      g.setAttribute('aFrom', from.place);
      g.setAttribute('cFrom', from.color);
    }
    if (g.getAttribute('aTo') !== to.place) {
      g.setAttribute('aTo', to.place);
      g.setAttribute('cTo', to.color);
      // three 用 position 的长度决定画多少个点。
      g.setAttribute('position', to.place);
    }
  }
  resize(width: number, height: number, ratio: number) {
    this.aspect = width / height;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }
  render() {
    this.renderer.render(this.scene, this.camera);
  }
  destroy() {
    const gone = new Set<{ dispose(): void }>([this.bars]);
    this.scene.traverse((o) => {
      const mesh = o as Quad;
      if (!mesh.geometry) return;
      gone.add(mesh.geometry).add(mesh.material);
      for (const { value } of Object.values(mesh.material.uniforms))
        if (value instanceof Texture && value !== blank()) gone.add(value);
    });
    for (const item of gone) item.dispose();
    this.renderer.dispose();
  }
}

export type Packed = {
  place: BufferAttribute;
  color: BufferAttribute;
  aspect: number;
  grid: number;
};
export const pack = (c: Cloud): Packed => ({
  place: new BufferAttribute(c.place, 3),
  color: new BufferAttribute(c.color, 3, true),
  aspect: c.aspect,
  grid: c.grid,
});
