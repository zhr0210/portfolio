import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  CustomBlending,
  DataTexture,
  DoubleSide,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Matrix3,
  Mesh,
  NoColorSpace,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  RGFormat,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import * as shaders from './glsl';
import { noise, type Cloud } from './pixels';
import { GRID, SPAN } from './glyph';

/** 相机放在这里时，z = 0 平面的画面半高正好是 1。 */
export const EYE = 3.4;
export const DECK = 5; // 同时画出来的联想图张数
export const DENTS = 10; // 材质球上同时留得住的坑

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

/** 两个字的底稿放进一张贴图：红是第一个字，绿是第二个。 */
export function spell(first: Float32Array, second: Float32Array) {
  const data = new Uint16Array(first.length * 2);
  for (let i = 0; i < first.length; i++) {
    data[i * 2] = DataUtils.toHalfFloat(first[i]);
    data[i * 2 + 1] = DataUtils.toHalfFloat(second[i]);
  }
  const t = new DataTexture(data, GRID, GRID, RGFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

const v = (value: unknown) => ({ value });

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera((Math.atan(1 / EYE) * 360) / Math.PI, 1, 0.1, 30);
  readonly orb: Quad;
  readonly form: Quad;
  readonly matter: Quad;
  readonly deck: Quad[];
  readonly prints: Quad[];
  readonly cloud: Points<BufferGeometry, ShaderMaterial>;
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
    this.form = this.add(shaders.form, 2, {
      uSpell: v(blank()),
      uNext: v(blank()),
      uMorph: v(0),
      uReach: v(3),
      uFade: v(1),
      uGrow: v(1),
      uSpan: v(SPAN),
      uView: v(new Vector2()),
      uLamp: v(new Vector3(1.5, 3, 3)),
    });
    this.matter = this.add(shaders.matter, 2, {
      uReach: v(1.4),
      uKind: v(0),
      uFade: v(1),
      uFlow: v(0),
      uWave: v(0),
      uBorn: v(1),
      uDent: v(Array.from({ length: DENTS }, () => new Vector4(0, 0, 1, 0))),
      uHand: v(new Vector4(0, 0, 1, 0)),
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
    this.prints = [0, 1].map(() =>
      this.add(shaders.print, 70, {
        uMap: v(blank()),
        uRect: v(new Vector4()),
        uFade: v(0),
        uBrush: v(0),
        uWide: v(0),
        uPointer: v(new Vector3()),
      }),
    );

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
          uWide: v(0),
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
    const gone = new Set<{ dispose(): void }>();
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
