import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  CustomBlending,
  DataTexture,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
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
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  CircleGeometry,
} from 'three';
import * as shaders from './shaders';

/** 相机放在这里时，z = 0 平面的画面半高正好是 1。 */
export const EYE = 3.4;
const LAYERS = 3;

type Uniforms = Record<string, { value: unknown }>;
const blank = (() => {
  let t: DataTexture | null = null;
  return () => {
    if (!t) {
      t = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
      t.needsUpdate = true;
    }
    return t;
  };
})();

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

/** 每片：外壁三段，两面切面。合拢时外壁正好拼成一个球。 */
function sliceGeometry(count: number, segments: number) {
  const shape: number[] = [],
    index: number[] = [];
  const push = (a: number, r: number, s: number, cap: number) =>
    shape.push((a / segments) * Math.PI * 2, r, s, cap) / 4 - 1;
  const bands = 3;
  for (let b = 0; b < bands; b++) {
    const base = shape.length / 4;
    for (let k = 0; k <= 1; k++) for (let a = 0; a <= segments; a++) push(a, 1, (b + k) / bands, 0);
    for (let a = 0; a < segments; a++) {
      const i = base + a,
        j = i + segments + 1;
      index.push(i, i + 1, j, i + 1, j + 1, j);
    }
  }
  for (const cap of [-1, 1]) {
    const mid = push(0, 0, cap > 0 ? 1 : 0, cap);
    const base = mid + 1;
    for (let a = 0; a <= segments; a++) push(a, 1, cap > 0 ? 1 : 0, cap);
    for (let a = 0; a < segments; a++) index.push(mid, base + a, base + a + 1);
  }
  const g = new InstancedBufferGeometry();
  // three 需要 position 才能确定顶点数量。
  g.setAttribute('position', new BufferAttribute(new Float32Array((shape.length / 4) * 3), 3));
  g.setAttribute('aShape', new BufferAttribute(new Float32Array(shape), 4));
  g.setAttribute(
    'aIndex',
    new InstancedBufferAttribute(
      Float32Array.from({ length: count }, (_, i) => i),
      1,
    ),
  );
  g.setIndex(index);
  g.instanceCount = count;
  return g;
}
function stripGeometry(across: number, along: number) {
  const strip: number[] = [],
    index: number[] = [];
  for (let y = 0; y <= along; y++)
    for (let x = 0; x <= across; x++) strip.push(x / across, y / along);
  for (let y = 0; y < along; y++)
    for (let x = 0; x < across; x++) {
      const i = y * (across + 1) + x,
        j = i + across + 1;
      index.push(i, j, i + 1, i + 1, j, j + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array((strip.length / 2) * 3), 3));
  g.setAttribute('aStrip', new BufferAttribute(new Float32Array(strip), 2));
  g.setIndex(index);
  return g;
}

export function texture(
  image: TexImageSource,
  { mips = true, repeat = false, anisotropy = 1 } = {},
) {
  const t = new Texture(image as HTMLImageElement);
  t.colorSpace = NoColorSpace;
  t.flipY = false;
  t.generateMipmaps = mips;
  t.minFilter = mips ? LinearMipmapLinearFilter : LinearFilter;
  t.magFilter = LinearFilter;
  t.wrapS = repeat ? RepeatWrapping : ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}
/** 换贴图时释放旧的那张。 */
export function swap(slot: { value: unknown }, next: Texture | null) {
  const old = slot.value as Texture;
  slot.value = next ?? blank();
  if (old && old !== blank() && old !== next) old.dispose();
}

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera((Math.atan(1 / EYE) * 360) / Math.PI, 1, 0.1, 30);
  readonly orb: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly portrait: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly slices: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly layers: Mesh<CircleGeometry, ShaderMaterial>[];
  readonly stack = new Group();
  readonly world: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly ribbons: Mesh<BufferGeometry, ShaderMaterial>[];
  readonly anisotropy: number;
  readonly maxTexture: number;
  private readonly scene = new Scene();
  aspect = 1;

  constructor(canvas: HTMLCanvasElement, works: number, phone: boolean) {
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
    this.maxTexture = r.capabilities.maxTextureSize;
    this.camera.position.z = EYE;
    const quad = new PlaneGeometry(2, 2);
    const add = <T extends Mesh>(mesh: T, order: number) => {
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    };
    const v = (value: unknown) => ({ value });
    this.orb = add(
      new Mesh(
        quad,
        material(shaders.orb, {
          uCenter: v(new Vector3()),
          uSize: v(1),
          uRadius: v(1),
          uCrisp: v(0),
          uHalo: v(1),
          uPower: v(1),
          uPixel: v(0.002),
        }),
      ),
      1,
    );
    this.portrait = add(
      new Mesh(
        quad,
        material(shaders.portrait, {
          uMap: v(blank()),
          uDepth: v(blank()),
          uRect: v(new Vector4()),
          uLamp: v(new Vector3()),
          uLit: v(0),
          uShadow: v(0),
          uFade: v(1),
          uPhone: v(phone ? 1 : 0),
          uOut: v(0),
        }),
      ),
      2,
    );
    this.slices = add(
      new Mesh(
        sliceGeometry(33, phone ? 56 : 96),
        material(
          shaders.slices,
          {
            uAtlas: v(blank()),
            uMaster: v(blank()),
            uCenter: v(new Vector3()),
            uRadius: v(1),
            uOpen: v(0),
            uClose: v(0),
            uAt: v(0),
            uGap: v(0.1),
            uRoom: v(0.6),
            uBig: v(0.74),
            uSmall: v(0.46),
            uTilt: v(1.18),
            uFinal: v(0.8),
            uFade: v(1),
            uBoil: v(0),
            uReady: v(0),
          },
          true,
        ),
      ),
      4,
    );
    this.stack.visible = false;
    this.scene.add(this.stack);
    const circle = new CircleGeometry(1, 128);
    this.layers = Array.from({ length: LAYERS }, (_, i) => {
      const mesh = new Mesh(
        circle,
        material(shaders.layer, {
          uFrom: v(blank()),
          uTo: v(blank()),
          uNoise: v(blank()),
          uGen: v(0),
          uFade: v(1),
          uRimLight: v(0),
          uSplit: v(0),
          uSeed: v(0),
          uChosen: v(0),
          uShow: v(1),
        }),
      );
      mesh.renderOrder = 5 + i;
      mesh.frustumCulled = false;
      this.stack.add(mesh);
      return mesh;
    });
    this.world = add(
      new Mesh(
        quad,
        material(shaders.world, {
          uPano: v(blank()),
          uNoise: v(blank()),
          uSky: v(blank()),
          uMid: v(blank()),
          uFront: v(blank()),
          uMixed: v(0),
          uPicture: v(new Vector2(1, 0)),
          uHalf: v(new Vector2(1, 1)),
          uHole: v(new Vector3(0, 0, 1)),
          uHoleSoft: v(0),
          uFocal: v(1),
          uBack: v(0),
          uYaw: v(0),
          uPitch: v(0),
          uRoll: v(0),
          uGrow: v(0),
          uVeil: v(0),
          uFade: v(1),
          uPlanet: v(0),
          uSpin: v(0),
          uWhite: v(0),
          uPixel: v(0.002),
          uShift: v(new Vector2()),
        }),
      ),
      9,
    );
    const strip = stripGeometry(phone ? 14 : 22, phone ? 240 : 420);
    this.ribbons = Array.from({ length: works }, (_, i) =>
      add(
        new Mesh(
          strip,
          material(
            shaders.ribbon,
            {
              uMap: v(blank()),
              uLength: v(10),
              uFront: v(0),
              uRadius: v(0.7),
              uWidth: v(0.6),
              uLift: v(0.01),
              uTop: v(3),
              uTurns: v(1),
              uWrap: v(1),
              uSpin: v(0),
              uCenter: v(new Vector3()),
              uPose: v(new Matrix3()),
              uFade: v(1),
              uReady: v(0),
              uDim: v(1),
              uHover: v(0),
              uTone: v(new Vector3(0.1, 0.1, 0.1)),
            },
            true,
          ),
        ),
        12 + i,
      ),
    );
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
      const mesh = o as Mesh<BufferGeometry, ShaderMaterial>;
      if (!mesh.isMesh) return;
      gone.add(mesh.geometry).add(mesh.material);
      for (const { value } of Object.values(mesh.material.uniforms))
        if (value instanceof Texture && value !== blank()) gone.add(value);
    });
    for (const item of gone) item.dispose();
    this.renderer.dispose();
  }
}
