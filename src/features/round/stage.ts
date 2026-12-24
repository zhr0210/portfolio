import { Matrix3, Matrix4, type Texture, type Vector2, type Vector3, type Vector4 } from 'three';
import { siteConfig } from '../../config/site';
import { asset } from '../../lib/assets.js';
import {
  chapterFor,
  clamp,
  DREAM,
  dreamAt,
  ease,
  END,
  FRAMES,
  follow,
  fromEdge,
  irisAt,
  mix,
  pixelsAt,
  playing,
  presence,
  reelAt,
  rest,
  sceneAt,
  sceneFor,
  smooth,
  STOPS,
  weight,
  WORKS,
  WORKS_AT,
  WORKS_END,
  type SceneId,
} from './score';
import {
  beadAt,
  COVER,
  discAt,
  finaleAt,
  lampAt,
  layout,
  printAt,
  sidesAt,
  type Disc,
  type Layout,
  type Rect,
} from './pose';
import { DECK, EYE, pack, Stage, texture, u, type Packed, type Quad } from './gl';
import { ball, disc as discCloud, palette, sheet, spark, type Cloud } from './pixels';
import { spectrum, type Tint } from './grade';
import { fit, flow, type Page } from './typeset';
import { CARDS, HALF, PASSAGE, PLATE, REEL, SHOT } from './assets';
import type { Rail } from './rail';

type SiteWindow = Window & {
  __STORY__?: unknown;
  __INTRO_ACTIVE__?: boolean;
  __PORTFOLIO_TEST__?: boolean;
};
type Settings = { current: { space: string; reduced: boolean } };

async function load(path: string) {
  const img = new Image();
  img.decoding = 'async';
  img.src = asset(path);
  await img.decode();
  return img;
}
/** 把图片缩到指定大小，读出像素。 */
function read(img: HTMLImageElement, w: number, h: number, part?: number[]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingQuality = 'high';
  if (part) x.drawImage(img, part[0], part[1], part[2], part[3], 0, 0, w, h);
  else x.drawImage(img, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}
/** 让出主线程，免得一口气排完九张画面的像素。 */
const breathe = () => new Promise<void>((done) => setTimeout(done, 0));
const slice = (work: number, part: number) => `/images/panorama/0${work + 1}-0${part}.webp`;
const TAU = Math.PI * 2;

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
  const stop = host.querySelector<HTMLElement>('.full-stop')!,
    period = host.querySelector<HTMLElement>('.period')!,
    works = host.querySelector<HTMLElement>('[data-beat="pieces"]')!,
    hit = host.querySelector<HTMLElement>('.print-hit')!,
    scale = host.querySelector<HTMLElement>('.f-scale')!,
    sheetEl = host.querySelector<HTMLCanvasElement>('.passage')!,
    ink = sheetEl.getContext('2d')!,
    bar = document.querySelector<HTMLElement>('.site-nav');
  run.style.setProperty('--take', String(END));

  const control = new AbortController(),
    { signal } = control;
  let w = innerWidth,
    h = innerHeight,
    aspect = w / h,
    phone = w < 768,
    plan: Layout = layout(aspect, phone, h < (aspect < 0.8 ? 700 : 480)),
    span = 1,
    quality = 1;
  // 每张画面的像素数。横竖比与作品封面一致。
  const cols = phone ? 112 : 176,
    rows = Math.round(cols / COVER),
    count = cols * rows;
  let stage: Stage | null = null,
    flat = false,
    lost = 0,
    gone = false,
    retry = 0,
    retries = 0;
  const goFlat = (reason: string) => {
    if (flat) return;
    console.warn('Round stage:', reason);
    flat = true;
    stage?.destroy();
    stage = null;
    canvas.style.visibility = 'hidden';
    glow.style.visibility = '';
    host.dataset.flat = 'true';
    rail.onFlat();
  };
  try {
    stage = new Stage(canvas, count);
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
    cardIndex = -1,
    frameIndex = -1,
    irisShown = -1;
  let auto: { from: number; to: number; birth: number; duration: number } | null = null;
  const pointer = {
    stir: 0,
    nx: 0,
    ny: 0,
    x: 0,
    y: 0,
    on: 0,
    goal: 0,
    touch: false,
  };

  /* ---------- 四件手艺与联想的手动状态 ---------- */
  const iris = { by: null as number | null, hold: 0, last: 0.74 };
  const focus = { goal: 0.5, now: 0.5, set: false };
  const wheel = {
    spin: 0,
    speed: 0,
    grab: null as null | { id: number; angle: number; at: number },
  };
  const tint = { x: 0, y: 0, gx: 0, gy: 0, mine: false, grab: -1, drawn: '' };
  const spree = { id: -1, extra: 0, beat: 0, at: 0 };
  const globe = {
    yaw: 0,
    pitch: 0,
    gy: 0,
    gp: 0,
    grab: null as null | { id: number; x: number; y: number },
  };
  let depth: Uint8ClampedArray | null = null,
    swatch: Uint8ClampedArray | null = null;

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
  const spot = (el: HTMLElement): Disc => {
    const r = el.getBoundingClientRect(),
      top = gate.getBoundingClientRect().top;
    return {
      ...toStage(r.left + r.width / 2, r.top - top + r.height / 2),
      r: Math.max(0.006, r.width / h),
    };
  };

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
    plan = layout(aspect, phone, h < (aspect < 0.8 ? 700 : 480));
    if (stage) {
      const limit = phone ? 2_600_000 : 5_200_000;
      stage.resize(w, h, Math.min(devicePixelRatio || 1, 2, Math.sqrt(limit / (w * h))) * quality);
    }
    setType();
  }

  /* ---------- 排版 ---------- */
  const chars = [...PASSAGE.text],
    letters_ = chars.map(() => ({ x: 0, y: 0, k: 0 }));
  let page: Page = { left: 0, right: 1, top: 0, bottom: 1 },
    em = 20,
    typed = false,
    face = '';
  function setType() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    sheetEl.width = Math.round(w * dpr);
    sheetEl.height = Math.round(h * dpr);
    const edge = parseFloat(getComputedStyle(scale).getPropertyValue('--edge-px')) || w * 0.05;
    const low = h < 540;
    page = {
      left: edge,
      right: w - edge,
      top: low ? 64 : Math.max(84, h * 0.115),
      bottom: h - (low ? 20 : plan.phone ? Math.max(118, h * 0.17) : h * 0.13),
    };
    em = fit(PASSAGE.text, PASSAGE.head, page, (plan.type.r * h) / 2 + 14, plan.phone ? 34 : 64);
    face = getComputedStyle(period).fontFamily;
    typed = false;
  }
  /** 返回字是否还在移动。 */
  function typeset(d: Disc, show: number, dt: number, still: boolean) {
    const c = toPixel(d.x, d.y),
      r = (d.r * h) / 2;
    const slots = flow(PASSAGE.text, PASSAGE.head, page, em, { ...c, r: r + em * 0.36 });
    const pull = still || !typed ? 1 : 1 - Math.exp(-dt / 85);
    typed = true;
    let far = 0;
    const dpr = sheetEl.width / w;
    ink.setTransform(dpr, 0, 0, dpr, 0, 0);
    ink.clearRect(0, 0, w, h);
    ink.textBaseline = 'middle';
    ink.textAlign = 'center';
    ink.fillStyle = '#fbfbf8';
    const reach = Math.min(w, h) * 0.62;
    let font = '';
    slots.forEach((s, i) => {
      const g = letters_[i];
      const gx = s.x + s.size / 2,
        gy = s.y + s.size / 2;
      g.x += (gx - g.x) * pull;
      g.y += (gy - g.y) * pull;
      far = Math.max(far, Math.abs(gx - g.x), Math.abs(gy - g.y));
      const near = Math.exp(
        -Math.pow(Math.max(0, Math.hypot(g.x - c.x, g.y - c.y) - r) / reach, 2) * 3,
      );
      // 从圆边开始一圈一圈显出来，离场时原路收回。
      const birth = clamp(
        show * 1.9 - 0.9 * clamp(Math.hypot(g.x - c.x, g.y - c.y) / Math.hypot(w, h)),
      );
      if (birth <= 0.002) return;
      const big = i < PASSAGE.head;
      const wght = Math.round((big ? mix(420, 900, near) : mix(170, 820, near)) / 40) * 40;
      const next = `${wght} ${s.size.toFixed(1)}px ${face}`;
      if (next !== font) ink.font = font = next;
      ink.globalAlpha = birth * (big ? mix(0.75, 1, near) : mix(0.46, 1, near));
      ink.fillText(chars[i], g.x, g.y);
    });
    ink.globalAlpha = 1;
    if (!stage) {
      // 没有 WebGL 时，圆也由这张画布来画。
      ink.globalAlpha = show;
      ink.beginPath();
      ink.arc(c.x, c.y, r, 0, TAU);
      ink.fill();
      ink.globalAlpha = 1;
    }
    return far > 0.4;
  }

  /* ---------- 素材 ---------- */
  const lit = { lens: false, reel: false, plate: false, covers: 0 };
  const ready = { lens: 0, reel: 0 };
  const cards = CARDS.map(() => ({
    state: 'idle' as 'idle' | 'loading' | 'ready',
    map: null as Texture | null,
    until: 0,
    tries: 0,
  }));
  let plateMap: Texture | null = null;
  const covers: (Texture | null)[] = Array.from({ length: WORKS }, () => null);
  const details = Array.from({ length: WORKS }, () => ({
    state: 'idle' as 'idle' | 'loading' | 'ready',
    maps: [] as Texture[],
    until: 0,
    tries: 0,
  }));
  /** 0 盘子，1 色球，2–8 作品，9 白光。 */
  const clouds: (Packed | null)[] = Array.from({ length: WORKS + 3 }, () => null);
  let loading = false;
  let refill = 0;

  async function begin() {
    if (loading || flat || dead) return;
    loading = true;
    let failed = false;
    const part = async (done: () => boolean, make: (s: Stage) => Promise<void>) => {
      if (done() || dead || !stage) return;
      try {
        await make(stage);
        demand();
      } catch (error) {
        failed = true;
        console.warn('Round stage images:', (error as Error).message);
      }
    };
    await part(
      () => lit.lens,
      async (s) => {
        const [map, z] = await Promise.all([load(SHOT.src), load(SHOT.depth)]);
        if (dead) return;
        u(s.lens).uMap.value = texture(map, { mips: false });
        u(s.lens).uDepth.value = texture(z, { mips: false });
        depth = read(z, 96, 96);
        focus.goal = focus.now = depthAt(SHOT.focus[0], SHOT.focus[1]);
        lit.lens = true;
      },
    );
    await part(
      () => lit.reel,
      async (s) => {
        const img = await load(phone ? REEL.small : REEL.src);
        if (dead) return;
        u(s.wheel).uAtlas.value = texture(img, { mips: false });
        const side = img.naturalWidth / REEL.cols,
          i = FRAMES - 1;
        swatch = read(img, 56, 56, [
          (i % REEL.cols) * side,
          Math.floor(i / REEL.cols) * side,
          side,
          side,
        ]);
        tint.drawn = '';
        lit.reel = true;
      },
    );
    await part(
      () => lit.plate,
      async (s) => {
        const img = await load(PLATE.src);
        if (dead) return;
        plateMap = texture(img, { anisotropy: s.anisotropy });
        const side = 420;
        clouds[0] = pack(discCloud(read(img, side, side), side, count));
        clouds[WORKS + 2] = pack(spark(count));
        lit.plate = true;
      },
    );
    await part(
      () => lit.covers === WORKS,
      async (s) => {
        const kept: Cloud[] = [];
        for (let i = 0; i < WORKS; i++) {
          const img = await load(slice(i, 1));
          if (dead) return;
          covers[i] ??= texture(img, { anisotropy: s.anisotropy });
          const data = read(img, cols, rows);
          rail.onPalette(i, palette(read(img, 64, 82)));
          kept[i] = sheet(data, cols, rows);
          clouds[i + 2] = pack(kept[i]);
          await breathe();
        }
        clouds[1] = pack(ball(kept, count));
        lit.covers = WORKS;
      },
    );
    loading = false;
    if (failed && !dead && retries < 5)
      retry = window.setTimeout(() => void begin(), 1200 * 2 ** retries++);
  }
  const depthAt = (x: number, y: number) =>
    depth
      ? depth[
          (Math.floor(clamp(y, 0, 0.999) * 96) * 96 + Math.floor(clamp(x, 0, 0.999) * 96)) * 4
        ] / 255
      : 0.5;

  /** 失败后隔一会儿再试，间隔逐次加长。 */
  type Entry = { state: 'idle' | 'loading' | 'ready'; until: number; tries: number };
  function fetchInto(entry: Entry, get: () => Promise<void>) {
    if (entry.state !== 'idle' || performance.now() < entry.until) return;
    entry.state = 'loading';
    get()
      .then(() => {
        if (dead) return;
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
  }
  /** 联想图只留当前位置附近的几张在显存里。按住连翻时方向固定，往前多备一些。 */
  function stockCards(at: number) {
    const ahead = phone ? 7 : 12,
      behind = phone ? 5 : 8,
      n = CARDS.length;
    cards.forEach((entry, i) => {
      const gap = (i - at + n * 2) % n;
      const near = gap <= ahead || gap >= n - behind;
      if (near)
        fetchInto(entry, async () => {
          const img = await load(`/images/round/${phone ? 'm/' : ''}${CARDS[i].id}.webp`);
          if (!dead && stage) entry.map = texture(img, { anisotropy: stage.anisotropy });
        });
      else if (entry.state === 'ready') {
        entry.map?.dispose();
        entry.map = null;
        entry.state = 'idle';
      }
    });
  }
  function stockWorks(index: number) {
    details.forEach((entry, i) => {
      if (Math.abs(i - index) <= 1)
        fetchInto(entry, async () => {
          const got = await Promise.all([2, 3, 4].map((k) => load(slice(i, k))));
          if (!dead && stage)
            entry.maps = got.map((img) => texture(img, { anisotropy: stage!.anisotropy }));
        });
    });
  }

  /* ---------- 绘制 ---------- */
  const spinA = new Matrix3(),
    spinB = new Matrix3(),
    m4 = new Matrix4(),
    m5 = new Matrix4(),
    identity = new Matrix3();
  const setDisc = (mesh: Quad, d: Disc) => (u(mesh).uDisc.value as Vector3).set(d.x, d.y, d.r);

  function draw(q: number, dt: number, now: number) {
    const s = stage!;
    let busy = false;
    const ratio = s.renderer.getPixelRatio(),
      pixel = 2 / (h * ratio),
      still = settings.current.reduced;
    const go = (ms: number) => (still ? 1 : 1 - Math.exp(-dt / ms));
    for (const key of ['lens', 'reel'] as const)
      if (lit[key] && ready[key] < 1) {
        ready[key] = clamp(ready[key] + dt / 420);
        busy = true;
      }
    for (const mesh of [s.orb, s.lens, s.wheel, ...s.deck, ...s.sides, ...s.prints])
      u(mesh).uPixel.value = pixel;

    /* 主圆 */
    const dot = q < 2.3 ? spot(stop) : { x: 0, y: 0, r: 0.04 };
    const d = discAt(q, aspect, plan, dot);
    // 排版一章里，圆跟着指针走；离章前交还给滚动。
    const steer = smooth(2.12, 2.3, q) * (1 - smooth(3.0, 3.16, q)) * pointer.on;
    if (steer > 0.001) {
      d.x = mix(d.x, clamp(pointer.x * aspect, -aspect + d.r * 0.5, aspect - d.r * 0.5), steer);
      d.y = mix(d.y, clamp(pointer.y, -0.9, 0.9), steer);
    }

    const showType = smooth(1.96, 2.24, q) * (1 - smooth(3.06, 3.3, q));
    sheetEl.style.visibility = showType > 0.001 ? 'visible' : 'hidden';
    if (showType > 0.001) busy = typeset(d, showType, dt, still) || busy;
    else typed = false;

    /* 光点 */
    const px = pixelsAt(q),
      index = playing(q).index;
    const end = finaleAt(q, aspect, plan, q > WORKS_END ? spot(period) : dot);
    const mine = smooth(6.4, 6.62, q) * (1 - smooth(7.1, 7.28, q));
    // 没动过手的时候，光点自己走到一个偏冷的位置，让人看见它能做什么。
    const goalX = tint.mine ? tint.gx : -0.46,
      goalY = tint.mine ? tint.gy : -0.16;
    tint.x += (goalX - tint.x) * go(90);
    tint.y += (goalY - tint.y) * go(90);
    if (Math.abs(goalX - tint.x) + Math.abs(goalY - tint.y) > 0.002) busy = true;
    const now_: Tint = { x: tint.x * mine, y: tint.y * mine };
    const bead = beadAt(q, d, now_, plan);
    const o = u(s.orb);
    const whole = q < 3.34,
      landing = px.to === WORKS + 2 ? smooth(0.86, 1, px.t) : 0;
    s.orb.visible = q > 0.0015 && (whole || bead.on || landing > 0);
    if (s.orb.visible) {
      const at = whole ? d : bead.on ? bead : end;
      setDisc(s.orb, at);
      const crisp = whole ? smooth(0.1, 0.62, q) : 1;
      o.uCrisp.value = crisp;
      o.uReach.value = whole ? mix(1.3, 2.6, crisp) : at.r < 0.1 ? 5 : 1.6;
      o.uHalo.value = whole ? 1 - smooth(1.9, 2.3, q) * 0.55 : at.r < 0.1 ? 0.7 : 0.45;
      o.uPower.value = landing > 0 && !bead.on ? landing : 1;
      s.orb.renderOrder = landing > 0 ? 80 : 3;
    }
    glow.style.visibility = s.orb.visible || q > 0.5 ? 'hidden' : 'visible';

    /* 镜头 */
    s.lens.visible = q > 3.28 && q < 5.0;
    let open = irisAt(q);
    if (iris.by !== null) {
      iris.hold = 1;
      iris.last += (iris.by - iris.last) * go(110);
      if (Math.abs(iris.by - iris.last) > 0.002) busy = true;
    } else if (iris.hold > 0) {
      iris.hold = still ? 0 : Math.max(0, iris.hold - dt / 420);
      busy = true;
    } else iris.last = open;
    const inLens = smooth(3.92, 4.08, q) * (1 - smooth(4.5, 4.66, q));
    open = mix(open, iris.last, smooth(0, 1, iris.hold) * inLens);
    if (s.lens.visible) {
      const f = u(s.lens);
      setDisc(s.lens, d);
      focus.now += (focus.goal - focus.now) * go(190);
      if (Math.abs(focus.goal - focus.now) > 0.002) busy = true;
      f.uOpen.value = open;
      f.uWhite.value = q < 3.66 ? 1 : 0;
      f.uFocus.value = focus.now;
      f.uBlur.value =
        Math.pow(clamp(open), 1.3) * smooth(3.7, 4.0, q) * (1 - smooth(4.44, 4.68, q));
      f.uReady.value = ready.lens;
      f.uFade.value = lit.reel ? 1 - smooth(4.8, 4.96, q) : 1;
      f.uRim.value = smooth(3.4, 3.7, q) * (1 - smooth(4.6, 4.76, q));
    }
    // 光圈刻度贴着镜头转。
    const ringOn = smooth(3.8, 4.0, q) * (1 - smooth(4.5, 4.7, q));
    scale.style.visibility = ringOn > 0.001 ? 'visible' : 'hidden';
    if (ringOn > 0.001) {
      const c = toPixel(d.x, d.y);
      scale.style.opacity = ringOn.toFixed(3);
      scale.style.setProperty('--size', (d.r * h).toFixed(1) + 'px');
      scale.style.translate = `${c.x.toFixed(1)}px ${c.y.toFixed(1)}px`;
      scale.style.setProperty('--turn', ((clamp(open) - 1) * -150).toFixed(2) + 'deg');
    }

    /* 片盘与调色 */
    s.wheel.visible = q > 4.72 && q < 7.78;
    if (s.wheel.visible) {
      const f = u(s.wheel);
      if (!wheel.grab) {
        if (Math.abs(wheel.speed) > 0.0006) {
          wheel.spin += wheel.speed * dt;
          wheel.speed *= Math.exp(-dt / 420);
          busy = true;
        } else {
          // 停稳后落在整格上。
          wheel.speed = 0;
          const to = Math.round(wheel.spin);
          if (Math.abs(to - wheel.spin) > 0.002) {
            wheel.spin += (to - wheel.spin) * go(90);
            busy = true;
          } else wheel.spin = to;
        }
      }
      // 多转的整圈对画面没有影响，去掉后离章时才不会倒着飞转。
      if (!wheel.grab) wheel.spin -= Math.round(wheel.spin / FRAMES) * FRAMES;
      const at = reelAt(q) + wheel.spin * (1 - ease(5.86, 6.08, q));
      setDisc(s.wheel, d);
      f.uTurn.value = at;
      f.uFrame.value = Math.round(at);
      f.uSpeed.value = still ? 0 : clamp(Math.abs(wheel.speed) * 40);
      f.uRing.value = ease(4.8, 5.06, q) * (1 - ease(6.1, 6.34, q));
      f.uUnroll.value = ease(4.82, 5.2, q) * 1.004;
      f.uBarsOn.value = ease(6.26, 6.52, q) * (1 - ease(7.16, 7.4, q));
      f.uFade.value = smooth(4.78, 4.94, q);
      f.uReady.value = ready.reel;
      (f.uTint.value as Vector2).set(now_.x, now_.y);
      const key = `${now_.x.toFixed(2)},${now_.y.toFixed(2)}`;
      if (swatch && q > 6.2 && key !== tint.drawn) {
        tint.drawn = key;
        spectrum(swatch, now_, s.bars.image.data as unknown as Float32Array<ArrayBuffer>);
        s.bars.needsUpdate = true;
      }
      const shown = ((Math.round(at) % FRAMES) + FRAMES) % FRAMES;
      if (shown !== frameIndex) {
        frameIndex = shown;
        rail.onFrame(shown);
      }
    }

    /* 联想 */
    const total = CARDS.length + 1;
    let deckAt = dreamAt(q, total);
    if (spree.id >= 0) {
      if (now - spree.beat > 95) {
        spree.beat = now;
        spree.extra = Math.floor(spree.extra) + 1;
      }
      spree.at = p;
      busy = true;
    } else if (spree.extra && Math.abs(p - spree.at) > 0.04) {
      // 继续滚动，就从手停下的地方接回原来的顺序。
      spree.extra = 0;
    }
    const looped = q < DREAM.to - 0.05 ? spree.extra : 0;
    const seat = deckAt + 0.5;
    const k0 = Math.floor(seat),
      step = seat - k0;
    const dreaming = q > DREAM.from - 0.24 && q < 10.34;
    const isPlate = (k: number) => k >= total - 1;
    const real = (k: number) => (((k + looped) % CARDS.length) + CARDS.length) % CARDS.length;
    if (q > 5.6 && q < 10.4) stockCards(real(Math.min(k0, CARDS.length - 1)));
    s.deck.forEach((mesh) => (mesh.visible = false));
    if (dreaming) {
      const others = 1 - smooth(DREAM.to + 0.01, DREAM.plate + 0.06, q);
      for (let j = 0; j < DECK; j++) {
        const k = Math.min(k0, total - 1) - j;
        if (k < 0) break;
        const mesh = s.deck[k % DECK],
          f = u(mesh);
        const map = isPlate(k) ? plateMap : cards[real(k)].map;
        if (!map) continue;
        const grow = j
          ? 1
          : k === 0
            ? ease(DREAM.from - 0.2, DREAM.from + 0.06, q)
            : ease(0, 0.46, step);
        if (grow <= 0.001 && k > 0) continue;
        mesh.visible = true;
        mesh.renderOrder = 20 + k;
        setDisc(mesh, d);
        f.uMap.value = map;
        const half = isPlate(k) ? ([1, 1] as const) : HALF[CARDS[real(k)].shape];
        (f.uHalf.value as Vector2).set(half[0], half[1]);
        f.uAngle.value = isPlate(k) ? 0 : Math.sin((real(k) + 1) * 12.9) * 0.05 + (1 - grow) * 0.05;
        f.uGrow.value = still ? 1 : grow;
        f.uRound.value = isPlate(k) ? 1 : 0;
        f.uDim.value = Math.pow(0.62, j ? j - 1 + ease(0, 0.46, step) : 0);
        const tail = j === DECK - 1 ? 1 - ease(0, 0.46, step) : 1;
        f.uFade.value = isPlate(k)
          ? smooth(0, 0.3, step) * (1 - smooth(10.21, 10.27, q))
          : k === 0 && j === 0
            ? smooth(DREAM.from - 0.22, DREAM.from - 0.1, q)
            : others * tail;
      }
    }
    const word = isPlate(k0) ? CARDS.length : real(Math.max(0, k0));
    if (word !== cardIndex) {
      cardIndex = word;
      rail.onCard(word);
    }

    /* 像素与作品 */
    if (q > 9.4 && q < WORKS_END + 0.6) stockWorks(Math.max(0, Math.min(WORKS - 1, px.to - 2)));
    globe.yaw += (globe.gy - globe.yaw) * go(130);
    globe.pitch += (globe.gp - globe.pitch) * go(130);
    if (Math.abs(globe.gy - globe.yaw) + Math.abs(globe.gp - globe.pitch) > 0.002) busy = true;
    const t = still ? (px.t > 0.5 ? 1 : 0) : px.t;
    const placed = (n: number, place: Vector4) => {
      const c = clouds[n]!;
      if (n === 0)
        return (
          place.set(plan.plate.x, plan.plate.y, plan.plate.r, 0.4999),
          (plan.plate.r * 2.05) / Math.sqrt(count)
        );
      if (n === 1)
        return (
          place.set(plan.ball.x, plan.ball.y, plan.ball.r, 1),
          (plan.ball.r * 2.5) / Math.sqrt(count)
        );
      if (n === WORKS + 2)
        return (
          place.set(end.x, end.y, end.r, 0.4999),
          Math.max(0.004, (end.r * 2.6) / Math.sqrt(count))
        );
      const r = printAt(n - 2, aspect, plan);
      return (place.set(r.x, r.y, r.h, c.aspect / 2), (r.w * 2.08) / c.grid);
    };
    const swarm = q > 10.19 && q < WORKS_END + 0.6 && !!clouds[px.from] && !!clouds[px.to];
    // 拨开的像素在指针停下后自己合上，不挡着看画面。
    pointer.stir *= Math.exp(-dt / 520);
    if (swarm && pointer.stir > 0.01) busy = true;
    else pointer.stir = 0;
    const mouse = pointer.on * pointer.stir * (pointer.touch ? 0 : 1);
    const settled = px.from === px.to || t <= 0 || t >= 1;
    const brushing = settled && px.to >= 2 && px.to < WORKS + 2 ? mouse : 0;
    s.cloud.visible =
      swarm && (!settled || px.to === 1 || px.from === 1 || brushing > 0.01) && landing < 1;
    const ptr: [number, number, number] = [pointer.x * aspect, pointer.y, mouse];
    if (s.cloud.visible) {
      const f = u(s.cloud);
      s.cast(clouds[px.from]!, clouds[px.to]!);
      f.uT.value = px.from === px.to ? 1 : t;
      f.uSizeFrom.value = placed(px.from, f.uPlaceFrom.value as Vector4);
      f.uSizeTo.value = placed(px.to, f.uPlaceTo.value as Vector4);
      f.uScreen.value = ((h * ratio) / 2) * EYE;
      const yaw = globe.yaw + (q - 11) * 1.5;
      m4.makeRotationX(0.2 + globe.pitch).multiply(m5.makeRotationY(yaw));
      (f.uSpinFrom.value as Matrix3).copy(px.from === 1 ? spinA.setFromMatrix4(m4) : identity);
      (f.uSpinTo.value as Matrix3).copy(px.to === 1 ? spinB.setFromMatrix4(m4) : identity);
      (f.uPointer.value as Vector3).set(...ptr);
      f.uBrush.value = px.to === 1 && t >= 1 ? 0.8 : settled ? 1 : 0.7;
      f.uFlat.value = px.to === WORKS + 2 ? 0.45 : 1;
      f.uFade.value = 1 - landing;
    }
    s.prints.forEach((mesh, i) => {
      const n = i ? px.to : px.from;
      const sheetOn =
        n >= 2 && n < WORKS + 2 && covers[n - 2] && q > 11.7 && (i || px.from !== px.to);
      const fade = !sheetOn
        ? 0
        : px.from === px.to
          ? 1
          : i
            ? smooth(0.95, 1, t)
            : 1 - smooth(0, 0.05, t);
      mesh.visible = fade > 0;
      if (!mesh.visible) return;
      const f = u(mesh),
        r = printAt(n - 2, aspect, plan);
      f.uMap.value = covers[n - 2];
      (f.uRect.value as Vector4).set(r.x, r.y, r.w, r.h);
      f.uFade.value = fade;
      f.uBrush.value = swarm ? 1 : 0;
      (f.uPointer.value as Vector3).set(...ptr);
    });
    const { local } = playing(q);
    const beside =
      q > WORKS_AT && q < WORKS_END
        ? smooth(0.2, 0.36, local) * (1 - smooth(0.76, 0.86, local))
        : 0;
    const places = sidesAt(index, still ? 0.4 : local, aspect, plan);
    s.sides.forEach((mesh, i) => {
      const maps = details[index].maps,
        a = places[i];
      mesh.visible = beside > 0.002 && !!maps[i];
      if (!mesh.visible) return;
      const f = u(mesh);
      f.uMap.value = maps[i];
      (f.uRect.value as Vector4).set(
        a.x + (still ? 0 : pointer.x * pointer.on * a.z * 0.06),
        a.y - (1 - beside) * 0.12,
        a.h * COVER,
        a.h,
      );
      f.uZ.value = a.z;
      f.uDim.value = a.z < 0 ? 0.5 : 0.94;
      f.uFade.value = beside;
      mesh.renderOrder = a.z > 0 ? 74 : 50;
    });

    s.render();
    return {
      busy,
      light: lampAt(q, aspect, plan, d, Math.max(0, Math.min(WORKS - 1, px.to - 2)), end),
      open,
      disc: d,
    };
  }

  function letters(light: Disc) {
    // 标题的字重由那个圆决定：离它越近，笔画越粗。汉字等宽，字重变化不会推动排版。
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
        const value = Math.round(mix(120, mix(260, 900, near), k) / 10) * 10;
        if (g.dataset.w !== String(value)) {
          g.dataset.w = String(value);
          g.style.fontVariationSettings = `'wght' ${value}`;
        }
      });
    }
  }

  let shape: { disc: Disc; open: number } = { disc: { x: 0, y: 0, r: 1 }, open: 1 };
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
    // 减少动态时，画面停在章节姿态上，靠明暗切换；联想与作品仍跟随滚动。
    let q = p,
      dip = 1;
    if (still) {
      q = rest(p);
      dip = clamp(fromEdge(p) / 0.14);
    }
    canvas.style.opacity = sheetEl.style.opacity = dip < 1 ? dip.toFixed(3) : '';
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
      if (scene !== 'lens') iris.by = null;
      drop();
      win.dispatchEvent(new Event('story-scene'));
    }
    hero.style.setProperty('--hero-base', String(1 - smooth(0.05, 0.3, p)));
    hero.style.setProperty('--hero-copy', String(1 - smooth(0.02, 0.2, p)));
    hero.style.visibility = p > 0.5 ? 'hidden' : 'visible';
    figure.style.opacity = p > 0.0015 ? (1 - smooth(0.04, 0.4, p)).toFixed(3) : '';
    figure.style.transform = p > 0.0015 ? `translate3d(0,${(-p * h * 0.16).toFixed(1)}px,0)` : '';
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
    // 作品的文字和像素同步换：散开时淡出，拼好时淡入。
    const px = pixelsAt(q),
      half = px.t < 0.5 ? px.from : px.to;
    const shown = clamp(half - 2, 0, WORKS - 1);
    if (shown !== workIndex) {
      workIndex = shown;
      rail.onWork(shown);
      works.dataset.index = String(shown);
    }
    const swap =
      px.from === px.to || still
        ? 1
        : px.t < 0.5
          ? 1 - smooth(0.04, 0.32, px.t)
          : smooth(0.62, 0.92, px.t);
    works.style.setProperty('--swap', swap.toFixed(4));

    let busy = false;
    if (stage) {
      canvas.style.visibility = p > 0.0015 && !gone ? 'visible' : 'hidden';
      if (p > 0.0015) {
        const out = draw(q, dt, now);
        busy = out.busy;
        shape = out;
        letters(out.light);
        const f = Math.round(clamp(out.open) * 100) / 100;
        if (scene === 'lens' && f !== irisShown) {
          irisShown = f;
          // 手在滑杆上时，滑杆自己说了算，画面跟过去就行。
          if (iris.by === null) rail.onIris(f);
        }
      } else glow.style.visibility = 'visible';
    } else {
      glow.style.opacity = p > 0.0015 ? (1 - smooth(0.05, 0.4, p)).toFixed(3) : '';
      const on = smooth(1.96, 2.24, q) * (1 - smooth(3.06, 3.3, q));
      sheetEl.style.visibility = on > 0.001 ? 'visible' : 'hidden';
      if (on > 0.001) busy = typeset(discAt(q, aspect, plan, spot(stop)), on, dt, still);
      const card = Math.round(dreamAt(q, CARDS.length + 1));
      if (scene === 'dream' && card !== cardIndex) rail.onCard((cardIndex = card));
      const cell = Math.round(reelAt(q));
      if (scene === 'cut' && cell !== frameIndex) rail.onFrame((frameIndex = cell));
    }
    if (scene === 'pieces') {
      const r = printAt(shown, aspect, plan),
        a = toPixel(r.x - r.w, r.y + r.h),
        b = toPixel(r.x + r.w, r.y - r.h);
      hit.style.transform = `translate3d(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px,0)`;
      hit.style.width = (b.x - a.x).toFixed(1) + 'px';
      hit.style.height = (b.y - a.y).toFixed(1) + 'px';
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
    frame: frameIndex,
    card: cardIndex,
    work: workIndex,
    iris: irisShown,
    focus: focus.goal,
    tint: [tint.gx, tint.gy, tint.mine],
    globe: [globe.gy, globe.gp],
    disc: shape.disc,
    size: em,
    ready: { ...lit, cards: cards.filter((c) => c.state === 'ready').length },
  });
  win.__STORY__ = {
    go,
    getState: state,
    ...(win.__PORTFOLIO_TEST__ && { seek: (v: number) => to(v, true) }),
  };
  Object.assign(rail, {
    to,
    iris: (value: number | null) => {
      iris.by = value;
      demand();
    },
    frame: (value: number) => {
      wheel.speed = 0;
      wheel.spin = value - Math.round(reelAt(p));
      demand();
    },
    tint: (x: number, y: number) => {
      tint.mine = true;
      tint.gx = x;
      tint.gy = y;
      demand();
    },
    rect: () => {
      if (scene !== 'pieces') return null;
      return hit.getBoundingClientRect();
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
    drop();
  };
  const wake = () => {
    measured = false;
    if (visible()) demand();
    else pause();
  };

  /* ---------- 手势 ---------- */
  function drop() {
    if (wheel.grab && performance.now() - wheel.grab.at > 80) wheel.speed = 0;
    wheel.grab = globe.grab = null;
    tint.grab = spree.id = -1;
    delete gate.dataset.grab;
  }
  /** 指针相对主圆的位置，圆周为 1。 */
  const within = () => ({
    x: (pointer.nx * aspect - shape.disc.x) / shape.disc.r,
    y: (pointer.ny - shape.disc.y) / shape.disc.r,
  });
  const point = (e: PointerEvent) => {
    const px = pointer.nx,
      py = pointer.ny;
    pointer.nx = (e.clientX / w) * 2 - 1;
    pointer.ny = 1 - (e.clientY / h) * 2;
    pointer.touch = e.pointerType !== 'mouse';
    if (!pointer.goal && pointer.on < 0.05) {
      pointer.x = pointer.nx;
      pointer.y = pointer.ny;
    }
    pointer.goal = 1;
    pointer.stir = Math.min(1, pointer.stir + 0.34);
    // 右键菜单可能吞掉松手事件，鼠标没有按键时就放开。
    if (!pointer.touch && !e.buttons && gate.dataset.grab) drop();
    const c = within();
    if (scene === 'lens' && !pointer.touch && Math.hypot(c.x, c.y) < 1) aim(c);
    if (wheel.grab?.id === e.pointerId) {
      const angle = Math.atan2(c.x, c.y);
      let turn = angle - wheel.grab.angle;
      if (turn > Math.PI) turn -= TAU;
      if (turn < -Math.PI) turn += TAU;
      const moved = (-turn / TAU) * FRAMES,
        now = performance.now();
      wheel.spin += moved;
      wheel.speed = mix(
        wheel.speed,
        clamp(moved / Math.max(8, now - wheel.grab.at), -0.09, 0.09),
        0.5,
      );
      wheel.grab.angle = angle;
      wheel.grab.at = now;
    }
    if (tint.grab === e.pointerId) push(c);
    if (globe.grab?.id === e.pointerId) {
      globe.gy += (pointer.nx - px) * aspect * 1.5;
      if (!pointer.touch) globe.gp = clamp(globe.gp - (pointer.ny - py) * 1.2, -1, 1);
    }
    if (p > 0.01) demand();
  };
  const aim = (c: { x: number; y: number }) => {
    focus.goal = depthAt(c.x * 0.485 + 0.5, 0.5 - c.y * 0.485);
  };
  const push = (c: { x: number; y: number }) => {
    const k = Math.min(1, 0.94 / Math.max(0.001, Math.hypot(c.x, c.y)));
    rail.tint(c.x * k, c.y * k);
    rail.onTint();
  };
  const leave = () => {
    pointer.goal = 0;
    demand();
  };
  win.addEventListener('pointermove', point, { signal, passive: true });
  gate.addEventListener(
    'pointerdown',
    (e) => {
      point(e);
      if (e.button !== 0 || e.ctrlKey) return;
      if ((e.target as Element).closest('button, a, input, label')) return;
      const c = within(),
        d = Math.hypot(c.x, c.y);
      if (scene === 'lens' && d < 1) aim(c);
      else if (scene === 'cut' && d < 1.8)
        wheel.grab = { id: e.pointerId, angle: Math.atan2(c.x, c.y), at: performance.now() };
      else if (scene === 'grade' && d < 1.12) {
        tint.grab = e.pointerId;
        push(c);
      } else if (scene === 'dream' && p < DREAM.to - 0.05 && d < 2.2) {
        spree.id = e.pointerId;
        spree.beat = 0;
      } else if (scene === 'color') globe.grab = { id: e.pointerId, x: e.clientX, y: e.clientY };
      else return;
      if (scene !== 'lens') gate.dataset.grab = 'true';
      demand();
    },
    { signal, passive: true },
  );
  const release = (e: PointerEvent) => {
    if ([wheel.grab?.id, globe.grab?.id, tint.grab, spree.id].includes(e.pointerId)) drop();
    if (e.pointerType !== 'mouse') leave();
    demand();
  };
  win.addEventListener('pointerup', release, { signal, passive: true });
  win.addEventListener('pointercancel', release, { signal, passive: true });
  win.addEventListener('blur', () => drop(), { signal });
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
  for (const type of [
    'intro-complete',
    'resize',
    'portfolio-space-change',
    'story-refresh',
    'resume-scroll',
  ])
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
    for (const map of [
      plateMap,
      ...covers,
      ...cards.map((c) => c.map),
      ...details.flatMap((v) => v.maps),
    ])
      map?.dispose();
    stage?.destroy();
    delete win.__STORY__;
    hero.inert = false;
    for (const name of ['--hero-base', '--hero-copy', 'visibility'])
      hero.style.removeProperty(name);
    figure.style.transform = figure.style.opacity = '';
    glow.style.visibility = glow.style.opacity = '';
  };
}
