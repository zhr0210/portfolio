import { Quaternion, Raycaster, Vector2, Vector3, Matrix3, Matrix4, type Texture } from 'three';
import { siteConfig } from '../../config/site';
import { asset } from '../../lib/assets.js';
import {
  chapterFor,
  clamp,
  END,
  film,
  follow,
  fromEdge,
  mix,
  playing,
  presence,
  rest,
  sceneAt,
  sceneFor,
  smooth,
  STEPS,
  STOPS,
  weight,
  WORKS,
  WORKS_AT,
  WORKS_END,
  type SceneId,
} from './score';
import {
  layout,
  orbAt,
  PICTURE,
  personAt,
  reelAt,
  slicesAt,
  stackAt,
  worldAt,
  type Layout,
  type Rect,
} from './pose';
import { EYE, Stage, swap, texture } from './render';
import { LAYERS, STRIPS } from './assets';
import type { Rail } from './rail';

type SiteWindow = Window & {
  __STORY__?: unknown;
  __INTRO_ACTIVE__?: boolean;
  __PORTFOLIO_TEST__?: boolean;
};
type Settings = { current: { space: string; reduced: boolean } };

const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1),
  UPRIGHT = new Quaternion();

async function load(path: string) {
  const img = new Image();
  img.decoding = 'async';
  img.src = asset(path);
  await img.decode();
  return img;
}

export function drive(host: HTMLElement, rail: Rail, settings: Settings) {
  const win = window as SiteWindow,
    body = document.body,
    root = document.documentElement;
  const run = document.getElementById('about-hero-run')!,
    gate = run.querySelector<HTMLElement>('.camera-gate')!,
    hero = document.getElementById('global-canvas')!,
    canvas = gate.querySelector<HTMLCanvasElement>('.light-stage')!,
    figure = hero.querySelector<HTMLElement>('.hero-portrait-plane')!,
    glow = document.getElementById('hero-light-orb')!;
  const collect = () =>
    [...host.querySelectorAll<HTMLElement>('[data-beat]')].map((el) => ({
      el,
      id: el.dataset.beat as SceneId,
      glyphs: [...el.querySelectorAll<HTMLElement>('[data-glyph-lit]')],
    }));
  let beats = collect();
  const period = host.querySelector<HTMLElement>('.period')!,
    strip = host.querySelector<HTMLElement>('.reel-hit')!,
    works = host.querySelector<HTMLElement>('[data-beat="rolls"]')!,
    bar = document.querySelector<HTMLElement>('.site-nav');
  run.style.setProperty('--take', String(END));

  const control = new AbortController(),
    { signal } = control;
  let stage: Stage | null = null,
    flat = false,
    lost = 0,
    gone = false,
    boil = 0,
    stirred = 0,
    stirAt = -1,
    retry = 0,
    retries = 0,
    refill = 0;
  const goFlat = (reason: string) => {
    if (flat) return;
    console.warn('Light stage:', reason);
    flat = true;
    stage?.destroy();
    stage = null;
    canvas.style.visibility = 'hidden';
    figure.style.transform = '';
    glow.style.visibility = '';
    host.dataset.flat = 'true';
    rail.onFlat();
  };
  let w = innerWidth,
    h = innerHeight,
    aspect = w / h,
    phone = w < 768,
    plan: Layout = layout(aspect, phone),
    span = 1,
    quality = 1;
  try {
    stage = new Stage(canvas, WORKS, phone);
  } catch (error) {
    goFlat((error as Error).message);
  }

  let p = 0,
    progress = 0,
    previewing: number | null = null,
    raf = 0,
    last = 0,
    slow = 0,
    dead = false,
    measured = false;
  let scene: SceneId | '' = '',
    workIndex = -1,
    stepShown = -1;
  let auto: { from: number; to: number; birth: number; duration: number } | null = null;
  let home: Rect | null = null;
  const pointer = { nx: 0, ny: 0, x: 0, y: 0, on: 0, goal: 0, touch: false };
  // 环视：拖动改变朝向，继续滚动时回正。
  const look = {
    x: 0,
    y: 0,
    gx: 0,
    gy: 0,
    grab: null as null | { id: number; x: number; y: number },
  };
  let tap: null | { id: number; x: number; y: number } = null;
  let stepBy: number | null = null,
    stepHold = 0,
    stepLast = 0;
  const layers = Array.from({ length: LAYERS.length }, () => ({
    picked: 0,
    next: 0,
    want: 0,
    gen: 0,
    show: 1,
    goal: 1,
    chosen: 0,
  }));
  let chosen = 2,
    hover = -1;
  let reel = film(
    STRIPS.map((s) => s.ratio),
    plan.reel.width,
    0.7,
  );
  const ready = { portrait: 0, steps: 0, master: 0, layers: 0, world: 0 };
  const lit = { portrait: false, steps: false, master: false, layers: false, world: false };
  const strips = STRIPS.map(() => ({
    state: 'idle' as 'idle' | 'loading' | 'ready',
    in: 0,
    tries: 0,
    until: 0,
  }));

  const visible = () =>
    !dead &&
    !document.hidden &&
    settings.current.space === 'about' &&
    (!body.dataset.overlayOpen || previewing !== null);
  const demand = () => {
    if (!raf && visible()) raf = requestAnimationFrame(tick);
  };
  const actual = () => clamp(scrollY / span) * END;
  /** 屏幕像素与舞台单位互换。 */
  const toStage = (px: number, py: number) => ({
    x: (px / w - 0.5) * 2 * aspect,
    y: 1 - (py / h) * 2,
  });
  const toPixel = (x: number, y: number) => ({
    x: (x / aspect / 2 + 0.5) * w,
    y: (0.5 - y / 2) * h,
  });

  function measure() {
    measured = true;
    const nw = gate.clientWidth || innerWidth,
      nh = gate.clientHeight || innerHeight;
    const next = Math.max(1, run.offsetHeight - nh);
    if (span > 1 && Math.abs(next - span) > 1 && !auto && !win.__INTRO_ACTIVE__)
      scrollTo({ top: progress * next, behavior: 'instant' });
    span = next;
    w = nw;
    h = nh;
    aspect = w / h;
    phone = w < 768;
    plan = layout(aspect, phone);
    reel = film(
      STRIPS.map((s) => s.ratio),
      plan.reel.width,
      0.7,
    );
    home = null;
    if (stage) {
      const limit = phone ? 2_600_000 : 5_200_000;
      stage.resize(w, h, Math.min(devicePixelRatio || 1, 2, Math.sqrt(limit / (w * h))) * quality);
    }
  }
  /** 英雄页人像在舞台坐标里的位置。只在它没有被位移时测量。 */
  function person(): Rect {
    if (!home) {
      const kept = figure.style.transform;
      figure.style.transform = 'none';
      const r = figure.querySelector('img')!.getBoundingClientRect(),
        g = gate.getBoundingClientRect();
      figure.style.transform = kept;
      const c = toStage(r.left - g.left + r.width / 2, r.top - g.top + r.height / 2);
      home = { ...c, w: (r.width / w) * aspect, h: r.height / h };
    }
    return home;
  }

  /* ---------- 素材 ---------- */
  const maps = new Map<string, Texture>();
  const own = async (path: string, options?: Parameters<typeof texture>[1]) => {
    const kept = maps.get(path);
    if (kept) return kept;
    const img = await load(path);
    const twin = maps.get(path);
    if (twin) return twin;
    const made = texture(img, options);
    maps.set(path, made);
    return made;
  };
  const u = (mesh: { material: { uniforms: Record<string, { value: unknown }> } }) =>
    mesh.material.uniforms;
  let loading = false;
  async function begin() {
    if (loading || flat || dead) return;
    loading = true;
    let failed = false;
    const size = phone ? '-m' : '';
    const part = async (key: keyof typeof lit, make: (s: Stage) => Promise<void>) => {
      if (lit[key] || dead || !stage) return;
      try {
        await make(stage);
        lit[key] = true;
        demand();
      } catch (error) {
        failed = true;
        console.warn('Light stage images:', key, (error as Error).message);
      }
    };
    await part('portrait', async (s) => {
      const [map, depth] = await Promise.all([
        own('/images/optimized/portrait-light.webp'),
        own('/images/orb/portrait-relief.webp', { mips: false }),
      ]);
      u(s.portrait).uMap.value = map;
      u(s.portrait).uDepth.value = depth;
    });
    await part('steps', async (s) => {
      const atlas = await own(`/images/orb/steps${size}.webp`, { mips: false });
      u(s.slices).uAtlas.value = atlas;
      u(s.world).uNoise.value = atlas;
      for (const mesh of s.layers) u(mesh).uNoise.value = atlas;
    });
    await part('master', async (s) => {
      u(s.slices).uMaster.value = await own('/images/orb/master.webp');
    });
    await part('layers', async (s) => {
      const first = await Promise.all(LAYERS.map((l) => own(l.options[0].src)));
      first.forEach((map, i) => (u(s.layers[i]).uFrom.value = map));
    });
    await part('world', async (s) => {
      u(s.world).uPano.value = await own(`/images/orb/world${size}.webp`, {
        anisotropy: s.anisotropy,
        repeat: true,
      });
    });
    loading = false;
    if (failed && !dead && retries < 5)
      retry = window.setTimeout(() => void begin(), 1200 * 2 ** retries++);
  }
  /** 长卷贴图随走片加载；手机只留当前和前后各一张。 */
  function stock(index: number) {
    if (!stage) return;
    const now = performance.now();
    strips.forEach((entry, i) => {
      const near = i >= index - 1 && i <= index + (phone ? 1 : 2);
      if (near && entry.state === 'idle' && now >= entry.until) {
        entry.state = 'loading';
        load(STRIPS[i].src)
          .then((img) => {
            if (dead || !stage) return;
            swap(u(stage.ribbons[i]).uMap, texture(img, { anisotropy: stage.anisotropy }));
            entry.state = 'ready';
            entry.tries = 0;
            demand();
          })
          .catch(() => {
            entry.state = 'idle';
            const wait = Math.min(30_000, 1200 * 2 ** entry.tries++);
            entry.until = performance.now() + wait;
            clearTimeout(refill);
            refill = window.setTimeout(demand, wait + 20);
          });
      } else if (phone && !near && entry.state === 'ready') {
        swap(u(stage!.ribbons[i]).uMap, null);
        entry.state = 'idle';
        entry.in = 0;
      }
    });
  }

  /* ---------- 绘制 ---------- */
  const poses = STRIPS.map((_, i) => {
    // 七条片子绕球的方向按黄金角错开，任何角度看都盖得住光。
    const q = new Quaternion().setFromAxisAngle(Z, 0.5 + i * 2.39996);
    return q.multiply(new Quaternion().setFromAxisAngle(Y, Math.sin(i * 1.7) * 0.5));
  });
  const turn = new Quaternion(),
    pose = new Quaternion(),
    m4 = new Matrix4(),
    m3 = new Matrix3();
  const caster = new Raycaster();

  /** 指针压在哪一层上。前面的层透明处可以点穿。 */
  function pick(nx: number, ny: number) {
    if (!stage) return -1;
    caster.setFromCamera(new Vector2(nx, ny), stage.camera);
    const hits = caster.intersectObjects(stage.layers, false);
    if (!hits.length) return -1;
    // 三片互相遮挡，取圆心离指针最近的一片。
    let best = -1,
      far = Infinity;
    for (const hit of hits) {
      const i = stage.layers.indexOf(hit.object as (typeof stage.layers)[number]);
      const c = hit.object.getWorldPosition(new Vector3()).project(stage.camera);
      const d = Math.hypot((c.x - nx) * aspect, c.y - ny);
      if (d < far) {
        far = d;
        best = i;
      }
    }
    return best;
  }

  /** 把一层换成访客最后点的那个候选。上一次还没长完时，由 draw 在长完后接着叫。 */
  function regrow(i: number) {
    const entry = layers[i],
      map = maps.get(LAYERS[i].options[entry.want].src);
    if (!stage || !map || entry.next !== entry.picked || entry.want === entry.picked) return;
    const f = u(stage.layers[i]);
    f.uTo.value = map;
    f.uSeed.value = Math.random();
    entry.next = entry.want;
    entry.gen = 0.0001;
    demand();
  }

  function draw(
    q: number,
    dt: number,
    now: number,
  ): { busy: boolean; light: { x: number; y: number; r: number } } {
    const s = stage!;
    let busy = false;
    const pixel = 2 / (h * s.renderer.getPixelRatio());
    const still = settings.current.reduced;
    for (const key of Object.keys(ready) as (keyof typeof ready)[]) {
      const goal = lit[key] ? 1 : 0;
      if (ready[key] !== goal) {
        ready[key] = clamp(ready[key] + dt / 420, 0, goal);
        busy = true;
      }
    }

    /* 光 */
    const spot = period.getBoundingClientRect(),
      top = gate.getBoundingClientRect().top;
    const dot = toStage(spot.left + spot.width / 2, spot.top - top + spot.height / 2);
    const orb = orbAt(q, aspect, plan, { ...dot, r: Math.max(0.008, spot.width / h) });
    const steer =
      weight(presence(p, 'profile')) *
      smooth(0.96, 1.08, p) *
      (1 - smooth(1.34, 1.44, p)) *
      pointer.on;
    if (steer > 0.001) {
      const reach = Math.abs(pointer.x * aspect - plan.head.x);
      orb.x = mix(orb.x, pointer.x * aspect, steer);
      orb.y = mix(orb.y, pointer.y, steer);
      orb.z = mix(orb.z, mix(0.78, -0.32, smooth(0.35, 1.15, reach)), steer);
      orb.front = orb.z > 0;
    }
    const size = mix(orb.r * 1.3, orb.r * 3.4 + 0.3, orb.crisp);
    const o = u(s.orb);
    s.orb.visible = p > 0.0015 && orb.power > 0.001;
    s.orb.renderOrder = orb.front && q < 2 ? 3 : 1;
    (o.uCenter.value as Vector3).set(orb.x, orb.y, 0);
    o.uSize.value = size;
    o.uRadius.value = orb.r;
    o.uCrisp.value = orb.crisp;
    o.uHalo.value = orb.halo;
    o.uPower.value = orb.power;
    o.uPixel.value = pixel;
    glow.style.visibility = s.orb.visible || q > 0.5 ? 'hidden' : 'visible';

    /* 人像：先移动页面里的原图，到位后换成可以打光的那张 */
    const from = person(),
      now1 = personAt(q, from, plan);
    const taken = smooth(0.28, 0.36, q) * ready.portrait;
    if (q > 0.0015 && q < 0.62) {
      const a = toPixel(from.x, from.y),
        b = toPixel(now1.x, now1.y);
      figure.style.transform = `translate3d(${(b.x - a.x).toFixed(2)}px,${(b.y - a.y).toFixed(2)}px,0) scale(${(now1.h / from.h).toFixed(4)})`;
    } else figure.style.transform = '';
    figure.style.opacity = q > 0.0015 ? String(1 - (taken >= 1 ? 1 : taken * 0.999)) : '';
    s.portrait.visible = taken > 0 && q < 1.95;
    if (s.portrait.visible) {
      const f = u(s.portrait);
      (f.uRect.value as { set(...v: number[]): void }).set(now1.x, now1.y, now1.w, now1.h);
      (f.uLamp.value as Vector3).set(orb.x, orb.y, orb.z);
      f.uShadow.value = smooth(0.3, 0.5, q) * (1 - smooth(0.62, 0.8, q));
      f.uLit.value = smooth(0.6, 0.66, q);
      f.uFade.value = taken < 1 ? taken : 1 - smooth(1.56, 1.86, q);
      f.uPhone.value = phone ? 1 : 0;
    }

    /* 切片 */
    const cut = slicesAt(q);
    s.slices.visible = cut.on && ready.steps > 0;
    let at = cut.at;
    if (stepBy === null) stepHold = Math.max(0, stepHold - dt / 380);
    else {
      stepHold = 1;
      stepLast =
        still || Math.abs(stepBy - stepLast) < 0.02
          ? stepBy
          : mix(stepLast, stepBy, 1 - Math.exp(-dt / 90));
      if (stepLast !== stepBy) busy = true;
    }
    if (stepHold > 0) {
      at = mix(at, stepLast, smooth(0, 1, stepHold) * (1 - cut.close));
      if (stepBy === null) busy = true;
    }
    if (s.slices.visible) {
      const f = u(s.slices),
        d = plan.disc;
      const c = mix(orb.y, d.y, 1);
      (f.uCenter.value as Vector3).set(0, c, 0);
      f.uRadius.value = plan.ball;
      f.uOpen.value = cut.open;
      f.uClose.value = cut.close;
      f.uAt.value = mix(at, STEPS, cut.close);
      f.uGap.value = d.gap;
      f.uRoom.value = d.room;
      f.uBig.value = d.big;
      f.uSmall.value = d.small;
      f.uFinal.value = d.final;
      f.uFade.value = cut.fade * ready.steps;
      f.uReady.value = ready.master;
      f.uTilt.value = 1.18 + (still ? 0 : pointer.x * pointer.on * 0.1);
      // 噪声以每秒十二格的速度翻动；停止滚动一秒后静下来，展开后不再翻。
      if (Math.abs(p - stirAt) > 0.0001) {
        stirAt = p;
        stirred = now;
      }
      if (cut.open < 0.98 && !still && now - stirred < 1000) {
        if (now - boil > 82) {
          boil = now;
          f.uBoil.value = Math.floor(now / 82) % 997;
        }
        if (q < 2.4) busy = true;
      }
    }

    /* 图层 */
    const st = stackAt(q, plan);
    s.stack.visible = st.on && ready.layers > 0;
    if (s.stack.visible) {
      const tilt = still ? 0 : st.split * pointer.on;
      s.stack.position.set(st.x, st.y, 0);
      s.stack.scale.setScalar(st.r);
      s.stack.rotation.set(st.pitch - pointer.y * 0.12 * tilt, st.yaw + pointer.x * 0.2 * tilt, 0);
      layers.forEach((entry, i) => {
        const mesh = s.layers[i],
          f = u(mesh);
        const wish = i === chosen || i === hover ? 1 : 0;
        const go = still ? 1 : 1 - Math.exp(-dt / 120);
        entry.chosen += (wish - entry.chosen) * go;
        entry.show += (entry.goal - entry.show) * go;
        if (Math.abs(wish - entry.chosen) > 0.004 || Math.abs(entry.goal - entry.show) > 0.004)
          busy = true;
        if (entry.next !== entry.picked) {
          entry.gen = clamp(entry.gen + dt / (still ? 1 : 1500));
          busy = true;
          if (entry.gen >= 1) {
            entry.picked = entry.next;
            entry.gen = 0;
            f.uFrom.value = f.uTo.value;
            regrow(i);
          }
        }
        mesh.position.set(0, 0, ((i - 1) * st.gap) / st.r + entry.chosen * 0.07 * st.split);
        f.uGen.value = entry.gen;
        f.uFade.value = st.fade * (i ? smooth(3.7, 3.74, q) : 1) * ready.layers;
        f.uSplit.value = st.split;
        f.uChosen.value = entry.chosen;
        f.uShow.value = mix(1, entry.show, smooth(0.2, 0.6, st.split));
      });
    }

    /* 全景 */
    const land = worldAt(q, aspect, plan);
    s.world.visible = land.on && ready.world > 0;
    const back = still ? 1 : 1 - Math.exp(-dt / 160);
    if (!look.grab && land.look < 0.5) look.gx = look.gy = 0;
    look.x += (look.gx - look.x) * back;
    look.y += (look.gy - look.y) * back;
    if (Math.abs(look.gx - look.x) + Math.abs(look.gy - look.y) > 0.0006) busy = true;
    if (s.world.visible) {
      const f = u(s.world);
      (f.uHalf.value as Vector2).set(aspect, 1);
      (f.uHole.value as Vector3).set(land.x, mix(0, land.y, 1), land.hole);
      f.uHoleSoft.value = land.soft;
      f.uFocal.value = land.focal;
      f.uBack.value = land.back;
      f.uYaw.value = land.yaw + look.x;
      f.uPitch.value = clamp(land.pitch + look.y * (1 - land.back), -Math.PI / 2, 1.2);
      f.uGrow.value = still ? 1 : land.grow;
      f.uPlanet.value = land.planet;
      f.uMixed.value = layers.some((l) => l.next !== 0) ? ready.layers : 0;
      (f.uPicture.value as Vector2).set(PICTURE.half, PICTURE.pitch);
      (['uSky', 'uMid', 'uFront'] as const).forEach((name, i) => {
        const from = u(s.layers[i]);
        f[name].value = layers[i].next === layers[i].picked ? from.uFrom.value : from.uTo.value;
      });
      f.uVeil.value = land.veil;
      f.uWhite.value = land.white;
      f.uFade.value = land.fade * ready.world;
      f.uPixel.value = pixel * 1.4;
      (f.uShift.value as Vector2).set(land.x, land.y);
    }

    /* 长卷 */
    const roll = reelAt(q, reel);
    const spin = roll.front / plan.reel.r;
    turn.setFromAxisAngle(X, -spin);
    s.ribbons.forEach((mesh, i) => {
      const f = u(mesh);
      const front = roll.front - reel.starts[i],
        length = reel.lengths[i];
      mesh.visible = roll.on && front < length + 3 && roll.wrap(i) > 0.001;
      if (!mesh.visible) return;
      const align = i === 0 ? smooth(7.5, 7.98, q) : smooth(-0.95, -0.05, front);
      pose.copy(turn).multiply(poses[i]).slerp(UPRIGHT, align);
      m3.setFromMatrix4(m4.makeRotationFromQuaternion(pose));
      (f.uPose.value as Matrix3).copy(m3);
      (f.uCenter.value as Vector3).set(orb.x, orb.y, 0);
      f.uLength.value = length;
      f.uFront.value = Math.max(0, front);
      f.uRadius.value = Math.max(0.02, orb.r);
      f.uWidth.value = plan.reel.width * (orb.r / plan.reel.r);
      f.uLift.value = 0.006 + (align > 0.5 ? 0.05 : (WORKS - i) * 0.005);
      f.uTop.value = 1.9;
      f.uTurns.value = align > 0 ? 0.62 : 0.94;
      f.uWrap.value = roll.wrap(i);
      f.uDim.value = mix(0.5, 1, align);
      (f.uTone.value as Vector3).set(...STRIPS[i].tone);
      const entry = strips[i];
      if (entry.state === 'ready' && entry.in < 1) {
        entry.in = clamp(entry.in + dt / 420);
        busy = true;
      }
      f.uReady.value = entry.in;
    });

    s.render();
    let light = { x: orb.x, y: orb.y, r: orb.r };
    if (q > 1.98 && q < 3.7) light = { x: 0, y: plan.disc.y, r: plan.disc.big };
    else if (q >= 3.7 && q < 5.2) light = { x: st.x, y: st.y, r: st.r };
    else if (q >= 5.2 && q < 7.4)
      light = {
        x: mix(pointer.x * aspect * pointer.on, land.x, land.back),
        y: mix(0.3, land.y, land.back),
        r: 0.5,
      };
    else if (q > WORKS_AT - 0.3 && q < WORKS_END + 0.3)
      light = { x: plan.reel.x, y: phone ? -0.2 : 0.35, r: 0.9 };
    return { busy, light };
  }

  function letters(light: { x: number; y: number; r: number }) {
    // 标题的字重由光决定：离光越近，笔画越粗。汉字等宽，字重变化不会推动排版。
    const c = toPixel(light.x, light.y),
      reach = Math.min(w, h) * (phone ? 0.95 : 0.9);
    for (const { el, id, glyphs } of beats) {
      if (!glyphs.length || el.style.visibility === 'hidden') continue;
      const k = weight(presence(p, id));
      const boxes = glyphs.map((g) => g.getBoundingClientRect());
      glyphs.forEach((g, i) => {
        const b = boxes[i];
        const d =
          Math.hypot(b.left + b.width / 2 - c.x, b.top + b.height / 2 - c.y) - (light.r * h) / 2;
        const near = Math.exp(-Math.pow(Math.max(0, d) / reach, 2) * 3.2);
        const value = Math.round(mix(120, mix(230, 900, near), k) / 10) * 10;
        if (g.dataset.w !== String(value)) {
          g.dataset.w = String(value);
          g.style.fontVariationSettings = `'wght' ${value}`;
        }
      });
    }
  }

  function paint(now: number, instant = false) {
    if (!measured) measure();
    const still = settings.current.reduced;
    const dt = last ? clamp(now - last, 0, 50) : 16.7;
    if (last && now - last > 27 && !instant) slow++;
    else slow = Math.max(0, slow - 0.35);
    if (slow > 34 && quality > 0.6) {
      quality *= 0.8;
      slow = 0;
      measured = false;
    }
    last = now;
    if (auto) {
      const k = clamp((now - auto.birth) / auto.duration);
      p = mix(auto.from, auto.to, k * k * k * (k * (k * 6 - 15) + 10));
      scrollTo({ top: (span * p) / END, behavior: 'instant' });
      if (k >= 1) auto = null;
    } else {
      const goal = previewing ?? actual();
      p = instant || still ? goal : follow(p, goal, dt, siteConfig.motion.cameraDamping);
    }
    if (previewing === null) progress = clamp(scrollY / span);
    // 减少动态时，画面停在章节姿态上，靠明暗切换；去噪与走片仍跟随滚动。
    let q = p,
      dip = 1;
    if (still) {
      q = rest(p);
      dip = clamp(fromEdge(p) / 0.14);
    }
    canvas.style.opacity = dip < 1 ? dip.toFixed(3) : '';
    const pull = still ? 1 : 1 - Math.exp(-dt / 110);
    pointer.x += (pointer.nx - pointer.x) * pull;
    pointer.y += (pointer.ny - pointer.y) * pull;
    pointer.on += (pointer.goal - pointer.on) * pull;
    const moving =
      Math.abs(pointer.nx - pointer.x) +
        Math.abs(pointer.ny - pointer.y) +
        Math.abs(pointer.goal - pointer.on) >
      0.003;

    const found = sceneAt(p);
    if (found !== scene) {
      scene = found;
      host.dataset.scene = gate.dataset.scene = scene;
      hero.inert = scene !== 'hero';
      body.dataset.atHero = String(scene === 'hero');
      for (const beat of beats) {
        const on = beat.id === scene;
        beat.el.inert = !on;
        beat.el.setAttribute('aria-hidden', String(!on));
      }
      win.dispatchEvent(new Event('story-scene'));
    }
    hero.style.setProperty('--hero-base', String(1 - smooth(0.05, 0.3, p)));
    hero.style.setProperty('--hero-copy', String(1 - smooth(0.02, 0.2, p)));
    hero.style.visibility = p > 0.62 ? 'hidden' : 'visible';
    bar?.style.setProperty('--head', (p / END).toFixed(4));
    for (const { el, id } of beats) {
      const v = presence(p, id),
        k = weight(v);
      el.style.visibility = k > 0.001 ? 'visible' : 'hidden';
      if (k > 0.001) {
        el.style.setProperty('--enter', v.enter.toFixed(4));
        el.style.setProperty('--leave', v.leave.toFixed(4));
        el.style.setProperty('--w', k.toFixed(4));
      }
    }
    const step = Math.round(
      stepBy ?? (stepHold > 0.5 ? stepLast : clamp((p - 2.26) / 1.02) * STEPS),
    );
    if (step !== stepShown) {
      stepShown = step;
      rail.onStep(step);
    }
    const now0 = playing(p);
    const along = clamp(now0.u + 0.06, 0, WORKS - 0.001),
      shown = Math.floor(along),
      local = along - shown;
    if (shown !== workIndex) {
      workIndex = shown;
      rail.onWork(shown);
    }
    if (p > WORKS_AT - 2.4 && p < WORKS_END + 1) stock(shown);
    works.style.setProperty(
      '--swap',
      (
        (shown === 0 ? 1 : smooth(0, 0.1, local)) *
        (shown === WORKS - 1 ? 1 : 1 - smooth(0.88, 0.98, local))
      ).toFixed(4),
    );
    works.style.setProperty('--read', clamp(local * 1.06).toFixed(4));

    let busy = false;
    if (stage) {
      canvas.style.visibility = p > 0.0015 && !gone ? 'visible' : 'hidden';
      if (p > 0.0015) {
        const out = draw(q, dt, now);
        busy = out.busy;
        letters(out.light);
        if (scene === 'rolls') {
          // 平直的片子浮在球前面，离镜头更近，可点区域按透视放大。
          const near = EYE / (EYE - plan.reel.r),
            half = (plan.reel.width / 2) * near;
          const a = toPixel((plan.reel.x - 0) * near - half, 0),
            b = toPixel(plan.reel.x * near + half, 0);
          strip.style.transform = `translate3d(${a.x.toFixed(1)}px,0,0)`;
          strip.style.width = (b.x - a.x).toFixed(1) + 'px';
        }
      } else {
        figure.style.transform = figure.style.opacity = '';
        glow.style.visibility = 'visible';
      }
    }
    if (!stage) {
      // 没有舞台时，人像和光斑随英雄页一起淡出，由静态图接替。
      const seen = p > 0.0015 ? (1 - smooth(0.05, 0.4, p)).toFixed(3) : '';
      figure.style.opacity = glow.style.opacity = seen;
    }
    const settling = !still && Math.abs(p - (previewing ?? actual())) > 0.0001;
    if (auto || busy || moving || settling || !measured) demand();
    else last = 0;
  }
  function tick(now: number) {
    raf = 0;
    if (visible()) paint(now);
  }

  /* ---------- 导航 ---------- */
  const to = (value: number, instant = false) => {
    if (win.__INTRO_ACTIVE__ || !Number.isFinite(value) || settings.current.space !== 'about')
      return;
    measure();
    const goal = clamp(value, 0, END);
    auto = null;
    if (instant || settings.current.reduced || Math.abs(goal - p) < 0.03) {
      scrollTo({ top: Math.ceil((goal * span) / END), behavior: 'instant' });
      previewing = null;
      p = goal;
      paint(performance.now(), true);
      return;
    }
    const far = Math.abs(goal - p);
    auto = {
      from: p,
      to: goal,
      birth: performance.now(),
      duration: clamp(800 + Math.sqrt(far) * 900, 800, 4200),
    };
    demand();
  };
  const go = (id: string, instant = false) => {
    const s = sceneFor(id);
    if (s) to(STOPS[s], instant);
  };
  const state = () => ({
    scene: scene || 'hero',
    chapter: chapterFor(scene || 'hero'),
    position: p,
    progress: p / END,
    scroll: clamp(scrollY / span),
    running: !!raf,
    step: stepShown,
    layers: layers.map((l) => l.next),
    look: [look.gx, look.gy],
    ready: { ...lit, strips: strips.map((s) => s.state) },
  });
  win.__STORY__ = {
    go,
    getState: state,
    ...(win.__PORTFOLIO_TEST__ && { seek: (v: number) => to(v, true) }),
  };
  Object.assign(rail, {
    to,
    step: (value: number | null) => {
      if (value !== null && stepBy === null && stepHold < 0.5)
        stepLast = clamp((p - 2.26) / 1.02) * STEPS;
      stepBy = value;
      demand();
    },
    choose: (i: number) => {
      chosen = i;
      demand();
    },
    toggle: (i: number, on: boolean) => {
      layers[i].goal = on ? 1 : 0;
      demand();
    },
    redraw: async (i: number, option: number) => {
      const entry = layers[i];
      entry.want = option;
      if (!stage) return option;
      try {
        await own(LAYERS[i].options[option].src);
      } catch {
        // 期间又点了别的，就以后来的为准。
        if (entry.want === option) entry.want = entry.next;
      }
      if (!dead) regrow(i);
      return entry.want;
    },
    look: (dx: number, dy: number) => {
      look.gx += dx;
      look.gy = clamp(look.gy + dy, -0.7, 0.9);
      demand();
    },
    rect: () => {
      if (scene !== 'rolls') return null;
      const r = strip.getBoundingClientRect();
      return new DOMRect(r.x, 0, r.width, h * 0.72);
    },
    collect: () => {
      beats = collect();
      demand();
    },
    request: demand,
  });

  const pause = () => {
    auto = null;
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };
  const wake = () => {
    measured = false;
    if (visible()) demand();
    else pause();
  };
  const drop = () => {
    look.grab = null;
    delete gate.dataset.grab;
  };
  const point = (e: PointerEvent) => {
    pointer.nx = (e.clientX / w) * 2 - 1;
    pointer.ny = 1 - (e.clientY / h) * 2;
    pointer.touch = e.pointerType !== 'mouse';
    if (!pointer.goal && pointer.on < 0.05) {
      pointer.x = pointer.nx;
      pointer.y = pointer.ny;
    }
    pointer.goal = 1;
    // 右键菜单可能吞掉松手事件，鼠标没有按键时就放开。
    if (!pointer.touch && !e.buttons && look.grab) drop();
    if (look.grab?.id === e.pointerId) {
      const k = 2.2 / h;
      rail.look(
        -(e.clientX - look.grab.x) * k,
        (e.clientY - look.grab.y) * k * (pointer.touch ? 0 : 1),
      );
      look.grab.x = e.clientX;
      look.grab.y = e.clientY;
    }
    if (scene === 'layers' && !pointer.touch) {
      const free = !(e.target as Element).closest?.('button, a, input');
      const now = free ? pick(pointer.nx, pointer.ny) : -1;
      if (now !== hover) {
        hover = now;
        gate.dataset.hover = String(now);
      }
    }
    if (p > 0.01) demand();
  };
  const leave = () => {
    pointer.goal = 0;
    hover = -1;
    demand();
  };
  const choose = () => {
    const i = pick(pointer.nx, pointer.ny);
    if (i >= 0) rail.onChoose(i);
  };
  win.addEventListener('pointermove', point, { signal, passive: true });
  gate.addEventListener(
    'pointerdown',
    (e) => {
      point(e);
      if (e.button !== 0 || e.ctrlKey) return;
      if ((e.target as Element).closest('button, a, input')) return;
      if (scene === 'world') {
        look.grab = { id: e.pointerId, x: e.clientX, y: e.clientY };
        gate.dataset.grab = 'true';
      }
      if (scene === 'layers') {
        // 触屏上先分清是点还是滚，松手时才算数。
        if (pointer.touch) tap = { id: e.pointerId, x: e.clientX, y: e.clientY };
        else choose();
      }
    },
    { signal, passive: true },
  );
  const release = (e: PointerEvent) => {
    if (look.grab?.id === e.pointerId) drop();
    if (tap?.id === e.pointerId) {
      if (e.type === 'pointerup' && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 8) choose();
      tap = null;
    }
    if (e.pointerType !== 'mouse') leave();
  };
  win.addEventListener('pointerup', release, { signal, passive: true });
  win.addEventListener('pointercancel', release, { signal, passive: true });
  root.addEventListener('pointerleave', leave, { signal });
  win.addEventListener(
    'scroll',
    () => {
      if (!win.__INTRO_ACTIVE__) demand();
    },
    { signal, passive: true },
  );
  const cancel = () => {
    auto = null;
  };
  for (const type of ['wheel', 'touchstart'])
    win.addEventListener(type, cancel, { signal, passive: true, capture: true });
  win.addEventListener(
    'keydown',
    (e) => {
      if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(e.key)) cancel();
    },
    { signal, capture: true },
  );
  win.addEventListener('pause-scroll', pause, { signal });
  const heard = (name: string, fn: (detail: unknown) => void) =>
    win.addEventListener(name, (e) => fn((e as CustomEvent).detail), { signal });
  heard('story-seek', (ratio) => {
    if (win.__INTRO_ACTIVE__ || settings.current.space !== 'about') return;
    auto = null;
    scrollTo({ top: clamp(Number(ratio)) * span, behavior: 'instant' });
    demand();
  });
  heard('story-preview', (id) => {
    const s = id === null ? null : sceneFor(id);
    previewing = s === null ? null : STOPS[s];
    auto = null;
    demand();
  });
  heard('story-land', (id) => {
    const s = sceneFor(id);
    previewing = null;
    if (!s) return demand();
    if (Math.abs(STOPS[s] - p) > 0.8) return to(STOPS[s]);
    scrollTo({ top: Math.ceil((STOPS[s] * span) / END), behavior: 'instant' });
    demand();
  });
  win.addEventListener(
    'intro-complete',
    () => {
      wake();
    },
    { signal },
  );
  for (const type of ['resize', 'portfolio-space-change', 'story-refresh', 'resume-scroll'])
    win.addEventListener(type, wake, { signal });
  document.addEventListener('visibilitychange', wake, { signal });
  document.fonts.ready.then(() => !dead && wake());
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      gone = true;
      pause();
      canvas.style.visibility = 'hidden';
      clearTimeout(lost);
      lost = window.setTimeout(() => {
        goFlat('context was not restored');
        wake();
      }, 2000);
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      clearTimeout(lost);
      gone = false;
      // three 会在恢复后重新上传全部贴图与着色器。
      if (!dead && !flat) wake();
    },
    { signal },
  );
  const sizes = new ResizeObserver(wake);
  sizes.observe(run);
  sizes.observe(gate);
  measure();
  paint(performance.now(), true);
  void begin();
  return () => {
    dead = true;
    pause();
    clearTimeout(retry);
    clearTimeout(lost);
    clearTimeout(refill);
    sizes.disconnect();
    control.abort();
    for (const map of maps.values()) map.dispose();
    stage?.destroy();
    delete win.__STORY__;
    hero.inert = false;
    for (const name of ['--hero-base', '--hero-copy', 'visibility'])
      hero.style.removeProperty(name);
    figure.style.transform = figure.style.opacity = '';
    glow.style.visibility = glow.style.opacity = '';
  };
}
