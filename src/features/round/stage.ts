import { Matrix3, Matrix4, type Texture, type Vector2, type Vector3, type Vector4 } from 'three';
import { siteConfig } from '../../config/site';
import { asset } from '../../lib/assets.js';
import {
  BREAK,
  chapterFor,
  clamp,
  DREAM,
  dreamAt,
  ease,
  END,
  follow,
  FORM,
  fromEdge,
  LATER,
  LATER_END,
  matterAt,
  MATTER_STOPS,
  mix,
  pixelsAt,
  presence,
  rest,
  sceneAt,
  sceneFor,
  smooth,
  STOPS,
  turnAt,
  WALL,
  weight,
  type SceneId,
} from './score';
import {
  COVER,
  discAt,
  finaleAt,
  isWide,
  lampAt,
  layout,
  printAt,
  type Disc,
  type Layout,
} from './pose';
import { DECK, DENTS, EYE, pack, spell, Stage, texture, u, type Packed, type Quad } from './gl';
import { ball, hsl, luma, noise, palette, sheet, spark } from './pixels';
import { bridge, distance, GRID, SPAN } from './glyph';
import { gallery } from './gallery';
import { CARDS, HALF, LATER_LIST, PRISM } from './assets';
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
function read(img: HTMLImageElement, w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}
/** 把一个字写到最大，变成雕塑的底稿。 */
function carve(text: string, face: string) {
  const c = document.createElement('canvas');
  c.width = c.height = GRID;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.font = `900 100px ${face}`;
  const m = x.measureText(text),
    w = Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight),
    h = Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    full = GRID / SPAN;
  // 尽量撑满，横竖最多差两成，字才不变形。
  const k = Math.min(full / w, full / h),
    sx = Math.min(full / w, k * 1.2),
    sy = Math.min(full / h, k * 1.2);
  x.setTransform(sx, 0, 0, sy, GRID / 2, GRID / 2);
  x.fillText(text, m.actualBoundingBoxLeft - w / 2, m.actualBoundingBoxAscent - h / 2);
  const data = x.getImageData(0, 0, GRID, GRID).data;
  return distance(
    bridge(Float32Array.from({ length: GRID * GRID }, (_, i) => data[i * 4 + 3] / 255)),
  );
}
/** 让出主线程，免得一口气排完九张画面的像素。 */
const breathe = () => new Promise<void>((done) => setTimeout(done, 0));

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
    future = host.querySelector<HTMLElement>('[data-beat="later"]')!,
    sheetEl = host.querySelector<HTMLCanvasElement>('.passage')!,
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
  // 每张画面的像素数。横图把行列对调，数目不变。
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
    laterIndex = -1,
    cardIndex = -1,
    matterIndex = -1;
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

  /* ---------- 各章的手动状态 ---------- */
  const sculpt = {
    yaw: 0,
    pitch: 0,
    gy: 0,
    gp: 0,
    at: 0,
    grab: -1,
    pair: ['设', '计'],
    morph: 0,
    next: null as Texture | null,
  };
  type Dent = { n: [number, number, number]; w: number; v: number; goal: number };
  const touchy = {
    grab: -1,
    energy: 0,
    flow: 0,
    q: 0,
    hand: { x: 0, y: 0, z: 1, w: 0 },
    jelly: [] as Dent[],
    clay: [] as Dent[],
  };
  const spree = { id: -1, extra: 0, beat: 0, at: 0 };
  const globe = { yaw: 0, pitch: 0, gy: 0, gp: 0, grab: -1 };
  /** 按住就散开：wide 是散开了多少。 */
  const blast = { id: -1, wide: 0, until: 0, x: 0, y: 0 };

  const visible = () =>
    !dead &&
    !document.hidden &&
    settings.current.space === 'about' &&
    (!body.dataset.overlayOpen || previewing !== null);
  const demand = () => {
    if (!raf && visible()) raf = requestAnimationFrame(tick);
  };
  /** 画面实际停在哪里：减少动态时，每章只停在一个姿态上。 */
  const drawn = () => (settings.current.reduced ? rest(p) : p);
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
    const title = host.querySelector('[data-beat="poster"] h2')!.getBoundingClientRect().top;
    show.resize(
      w,
      h,
      plan,
      Math.min(2, devicePixelRatio || 1),
      title - gate.getBoundingClientRect().top,
    );
  }

  const show = gallery(sheetEl, rail);

  /* ---------- 素材 ---------- */
  const lit = { form: false, ball: false, later: 0 };
  const cards = CARDS.map(() => ({
    state: 'idle' as 'idle' | 'loading' | 'ready',
    map: null as Texture | null,
    until: 0,
    tries: 0,
  }));
  let blankMap: Texture | null = null;
  const covers: (Texture | null)[] = Array.from({ length: LATER }, () => null);
  /** 0 白光，1 色球，2–8 七张画面，9 收成一点。 */
  const clouds: (Packed | null)[] = Array.from({ length: LATER + 3 }, () => null);
  let loading = false;
  let refill = 0;

  const letterface = () => getComputedStyle(period).fontFamily;
  const model = (pair: string[]) => {
    const face = letterface();
    return spell(carve(pair[0], face), carve(pair[1] ?? pair[0], face));
  };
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
      () => lit.form,
      async (s) => {
        // 字体到了再刻，否则刻出来的是系统字。
        await document.fonts.load(`900 40px ${letterface()}`, sculpt.pair.join(''));
        if (dead || lit.form) return;
        u(s.form).uSpell.value = model(sculpt.pair);
        lit.form = true;
      },
    );
    await part(
      () => lit.ball,
      async () => {
        // 按色相分成十八格，每格取一样多，球上才什么颜色都有。
        const bins: number[][] = Array.from({ length: 18 }, () => []);
        const images = await Promise.all(PRISM.map((id) => load(`/images/round/m/${id}.webp`)));
        if (dead) return;
        const white = document.createElement('canvas');
        white.width = white.height = 4;
        const x = white.getContext('2d')!;
        x.fillStyle = '#fbfbf8';
        x.fillRect(0, 0, 4, 4);
        blankMap = texture(white, { mips: false });
        clouds[0] = clouds[LATER + 2] = pack(spark(count));
        for (const img of images) {
          const data = read(img, 72, 72);
          for (let i = 0; i < data.length; i += 4) {
            const rgb = [data[i], data[i + 1], data[i + 2]] as const,
              [hue, sat] = hsl(...rgb);
            // 太暗的和发灰的只留一点，球才有颜色。
            if (luma(...rgb) > 38 && (sat > 0.42 || noise(i) < 0.12))
              bins[Math.min(17, Math.floor(hue * 18))].push(...rgb);
          }
          await breathe();
        }
        const full = bins.filter((bin) => bin.length > 240),
          color = new Uint8Array(full.length * 4000 * 3);
        full.forEach((bin, b) => {
          for (let i = 0; i < 4000; i++) {
            const at = Math.floor(noise(b * 4000 + i) * (bin.length / 3)) * 3;
            color.set(bin.slice(at, at + 3), (b * 4000 + i) * 3);
          }
        });
        const source = {
          place: new Float32Array(),
          color,
          aspect: 1,
          grid: 0,
        };
        clouds[1] = pack(ball([source], count));
        lit.ball = true;
      },
    );
    await part(
      () => lit.later === LATER,
      async (s) => {
        for (let i = 0; i < LATER; i++) {
          if (covers[i]) continue;
          const img = await load(`/images/later/${phone ? 'm/' : ''}${LATER_LIST[i].id}.webp`);
          if (dead) return;
          const [x, y] = isWide(i) ? [rows, cols] : [cols, rows];
          clouds[i + 2] = pack(sheet(read(img, x, y), x, y));
          covers[i] = texture(img, { anisotropy: s.anisotropy });
          rail.onPalette(i, palette(read(img, 64, 64)));
          lit.later = i + 1;
          await breathe();
        }
      },
    );
    loading = false;
    if (failed && !dead)
      retry = window.setTimeout(() => void begin(), Math.min(30_000, 1200 * 2 ** retries++));
  }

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
    for (const mesh of [s.orb, s.form, s.matter, ...s.deck, ...s.prints])
      u(mesh).uPixel.value = pixel;

    /* 主圆 */
    const dot = q < 2.6 ? spot(stop) : { x: 0, y: 0, r: 0.04 };
    const turn = turnAt(q);
    const d = discAt(q, aspect, plan, dot, turn);
    const px = pixelsAt(q);
    const end = finaleAt(q, aspect, plan, q > LATER_END ? spot(period) : dot);

    /* 雕塑 */
    if (Math.abs(p - sculpt.at) > 0.03 && sculpt.grab < 0) sculpt.gy = sculpt.gp = 0;
    sculpt.yaw += (sculpt.gy - sculpt.yaw) * go(sculpt.grab < 0 ? 210 : 70);
    sculpt.pitch += (sculpt.gp - sculpt.pitch) * go(sculpt.grab < 0 ? 210 : 70);
    if (Math.abs(sculpt.gy - sculpt.yaw) + Math.abs(sculpt.gp - sculpt.pitch) > 0.002) busy = true;
    s.form.visible = lit.form && q > FORM.from && q < FORM.to + 0.1;
    if (s.form.visible) {
      const f = u(s.form),
        az = (turn * Math.PI) / 2 + sculpt.yaw,
        corner = Math.pow(Math.sin(az * 2), 2),
        grow = ease(FORM.from + 0.06, FORM.born + 0.2, q);
      if (sculpt.next) {
        f.uNext.value = sculpt.next;
        sculpt.morph = still ? 1 : clamp(sculpt.morph + dt / 620);
        f.uMorph.value = smooth(0, 1, sculpt.morph);
        if (sculpt.morph >= 1) {
          (f.uSpell.value as Texture).dispose();
          f.uSpell.value = sculpt.next;
          f.uMorph.value = 0;
          sculpt.next = null;
        }
        busy = true;
      }
      const place = {
          x: plan.form.x,
          y: plan.form.y,
          r: mix(plan.form.r, plan.form.corner, corner),
        },
        el = 0.3 * corner + sculpt.pitch;
      setDisc(s.form, place);
      (f.uView.value as Vector2).set(az, el);
      f.uGrow.value = grow;
      f.uFade.value =
        smooth(FORM.from, FORM.from + 0.2, q) * (1 - smooth(FORM.to - 0.2, FORM.to + 0.04, q));
      // 灯跟着指针走，离章前交还给滚动。
      const steer = smooth(FORM.born, 2.6, q) * (1 - smooth(3.76, 3.94, q)) * pointer.on;
      if (steer > 0.001) {
        // 只在画面这一侧活动，不压到文字和按钮上。
        d.x = mix(
          d.x,
          clamp(pointer.x * aspect, plan.phone ? -aspect : -0.12 * aspect, aspect),
          steer,
        );
        d.y = mix(d.y, clamp(pointer.y, plan.phone ? -0.1 : -0.95, 0.95), steer);
      }
      // 屏幕上的灯换算到雕塑自己的坐标里，离人近一点，正面才照得亮。
      const lx = (d.x - place.x) / place.r,
        ly = (d.y - place.y) / place.r,
        lz = 1.9;
      const cy = Math.cos(az),
        sy = Math.sin(az),
        cx = Math.cos(el),
        sx = Math.sin(el);
      (f.uLamp.value as Vector3).set(
        lx * cy - ly * sx * sy + lz * sy * cx,
        ly * cx + lz * sx,
        -lx * sy - ly * sx * cy + lz * cy * cx,
      );
    }

    const o = u(s.orb);
    const whole = q < WALL.flood,
      landing = px.to === LATER + 2 ? smooth(0.86, 1, px.t) : 0;
    s.orb.visible = q > 0.0015 && (whole || landing > 0);
    if (s.orb.visible) {
      const at = whole ? d : end;
      setDisc(s.orb, at);
      const crisp = whole ? smooth(0.1, 0.62, q) : 1;
      o.uCrisp.value = crisp;
      o.uReach.value = whole ? mix(1.3, at.r < 0.1 ? 5 : 2.6, crisp) : at.r < 0.1 ? 5 : 1.6;
      o.uHalo.value = whole ? 1 - smooth(4.06, WALL.flood - 0.02, q) : 0.7;
      o.uPower.value = landing > 0 ? landing : 1;
      s.orb.renderOrder = landing > 0 ? 80 : 3;
    }
    glow.style.visibility = s.orb.visible || q > 0.5 ? 'hidden' : 'visible';

    /* 脾气 */
    s.matter.visible = q >= WALL.to && q < DREAM.from + 0.06;
    if (s.matter.visible) busy = feel(s.matter, d, q, dt, still) || busy;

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
    const dreaming = q > DREAM.from - 0.24 && q < BREAK.from + 0.06;
    const isBlank = (k: number) => k >= total - 1;
    const real = (k: number) => (((k + looped) % CARDS.length) + CARDS.length) % CARDS.length;
    if (q > 6.2 && q < BREAK.from) stockCards(real(Math.min(k0, CARDS.length - 1)));
    s.deck.forEach((mesh) => (mesh.visible = false));
    if (dreaming) {
      const others = 1 - smooth(DREAM.to + 0.01, DREAM.blank + 0.06, q);
      for (let j = 0; j < DECK; j++) {
        const k = Math.min(k0, total - 1) - j;
        if (k < 0) break;
        const mesh = s.deck[k % DECK],
          f = u(mesh);
        const map = isBlank(k) ? blankMap : cards[real(k)].map;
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
        const half = isBlank(k) ? ([1, 1] as const) : HALF[CARDS[real(k)].shape];
        (f.uHalf.value as Vector2).set(half[0], half[1]);
        f.uAngle.value = isBlank(k) ? 0 : Math.sin((real(k) + 1) * 12.9) * 0.05 + (1 - grow) * 0.05;
        f.uGrow.value = still ? 1 : grow;
        f.uRound.value = isBlank(k) ? 1 : 0;
        f.uDim.value = Math.pow(0.62, j ? j - 1 + ease(0, 0.46, step) : 0);
        const tail = j === DECK - 1 ? 1 - ease(0, 0.46, step) : 1;
        f.uFade.value = isBlank(k)
          ? smooth(0, 0.3, step) * (1 - smooth(BREAK.from, BREAK.from + 0.05, q))
          : k === 0 && j === 0
            ? smooth(DREAM.from - 0.22, DREAM.from - 0.1, q)
            : others * tail;
      }
    }
    const word = isBlank(k0) ? CARDS.length : real(Math.max(0, k0));
    if (word !== cardIndex) {
      cardIndex = word;
      rail.onCard(word);
    }

    /* 像素 */
    globe.yaw += (globe.gy - globe.yaw) * go(130);
    globe.pitch += (globe.gp - globe.pitch) * go(130);
    if (Math.abs(globe.gy - globe.yaw) + Math.abs(globe.gp - globe.pitch) > 0.002) busy = true;
    const t = still ? (px.t > 0.5 ? 1 : 0) : px.t;
    const placed = (n: number, place: Vector4) => {
      const c = clouds[n]!;
      if (n === 0)
        return (
          place.set(plan.blank.x, plan.blank.y, plan.blank.r, 1),
          (plan.blank.r * 2.6) / Math.sqrt(count)
        );
      if (n === 1)
        return (
          place.set(plan.ball.x, plan.ball.y, plan.ball.r, 9),
          (plan.ball.r * 3.3) / Math.sqrt(count)
        );
      if (n === LATER + 2)
        return (
          place.set(end.x, end.y, end.r, 1),
          Math.max(0.004, (end.r * 2.6) / Math.sqrt(count))
        );
      const r = printAt(n - 2, aspect, plan);
      return (place.set(r.x, r.y, r.h, c.aspect), (r.w * 2.08) / c.grid);
    };
    const swarm =
      q > BREAK.from - 0.02 && q < LATER_END + 0.6 && !!clouds[px.from] && !!clouds[px.to];
    // 拨开的像素在指针停下后自己合上，不挡着看画面。
    pointer.stir *= Math.exp(-dt / 520);
    if (swarm && pointer.stir > 0.01) busy = true;
    else pointer.stir = 0;
    const mouse = pointer.on * pointer.stir * (pointer.touch ? 0 : 1);
    const settled = px.from === px.to || t <= 0 || t >= 1;
    // 按住画面就炸开，松手拼回去。
    const holding = settled && scene === 'later' && (blast.id >= 0 || now < blast.until);
    blast.wide += ((holding ? 1 : 0) - blast.wide) * go(holding ? 240 : 330);
    if (Math.abs((holding ? 1 : 0) - blast.wide) > 0.003 || now < blast.until) busy = true;
    else blast.wide = holding ? 1 : 0;
    const brushing = settled && px.to >= 2 && px.to < LATER + 2 ? mouse : 0;
    s.cloud.visible =
      swarm &&
      (!settled || px.to === 1 || px.from === 1 || brushing > 0.01 || blast.wide > 0) &&
      landing < 1;
    const ptr: [number, number, number] =
      blast.wide > 0.02 ? [blast.x, blast.y, mouse] : [pointer.x * aspect, pointer.y, mouse];
    if (s.cloud.visible) {
      const f = u(s.cloud);
      s.cast(clouds[px.from]!, clouds[px.to]!);
      f.uWide.value = blast.wide;
      f.uT.value = px.from === px.to ? 1 : t;
      f.uSizeFrom.value = placed(px.from, f.uPlaceFrom.value as Vector4);
      f.uSizeTo.value = placed(px.to, f.uPlaceTo.value as Vector4);
      f.uScreen.value = ((h * ratio) / 2) * EYE;
      const yaw = globe.yaw + (q - 11.7) * 1.5;
      m4.makeRotationX(0.2 + globe.pitch).multiply(m5.makeRotationY(yaw));
      (f.uSpinFrom.value as Matrix3).copy(px.from === 1 ? spinA.setFromMatrix4(m4) : identity);
      (f.uSpinTo.value as Matrix3).copy(px.to === 1 ? spinB.setFromMatrix4(m4) : identity);
      (f.uPointer.value as Vector3).set(...ptr);
      f.uBrush.value = px.to === 1 && t >= 1 ? 0.8 : settled ? 1 : 0.7;
      f.uFlat.value = px.to === LATER + 2 ? 0.45 : 1;
      f.uFade.value = 1 - landing;
    }
    s.prints.forEach((mesh, i) => {
      const n = i ? px.to : px.from;
      const sheetOn = n >= 2 && n < LATER + 2 && covers[n - 2] && (i || px.from !== px.to);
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
      f.uWide.value = blast.wide;
      (f.uPointer.value as Vector3).set(...ptr);
    });
    s.render();
    return {
      busy,
      light: lampAt(
        q,
        aspect,
        plan,
        d,
        Math.max(0, Math.min(LATER - 1, (px.t < 0.5 ? px.from : px.to) - 2)),
        end,
      ),
      disc: d,
    };
  }

  /** 手碰到不同的材质，各有各的反应。返回是否还在动。 */
  function feel(mesh: Quad, d: Disc, q: number, dt: number, still: boolean) {
    const f = u(mesh),
      kind = matterAt(q),
      near = Math.round(kind),
      t = touchy;
    setDisc(mesh, d);
    f.uKind.value = kind;
    f.uBorn.value = still ? 1 : smooth(WALL.to + 0.02, WALL.to + 0.3, q);
    f.uFade.value = 1 - smooth(DREAM.from - 0.1, DREAM.from + 0.02, q);
    const c = { x: (pointer.x * aspect - d.x) / d.r, y: (pointer.y - d.y) / d.r },
      far = Math.hypot(c.x, c.y),
      k = far > 0.97 ? 0.97 / far : 1,
      n = { x: c.x * k, y: c.y * k, z: 0 };
    n.z = Math.sqrt(Math.max(0, 1 - n.x * n.x - n.y * n.y));
    const on = pointer.on * (1 - smooth(1.05, 1.5, far)),
      ease_ = still ? 1 : 1 - Math.exp(-dt / 120);
    let busy = Math.abs(on - t.hand.w) > 0.003;
    t.hand.x += (n.x - t.hand.x) * ease_;
    t.hand.y += (n.y - t.hand.y) * ease_;
    t.hand.z += (n.z - t.hand.z) * ease_;
    t.hand.w += (on - t.hand.w) * ease_;
    (f.uHand.value as Vector4).set(t.hand.x, t.hand.y, t.hand.z, t.hand.w);
    // 滚动也算碰了一下。
    t.energy = Math.min(0.05, t.energy + Math.min(0.02, Math.abs(q - t.q) * 0.12));
    t.q = q;
    if (still) t.energy = 0;
    t.flow += (dt / 1000) * 5.4 * clamp(t.energy * 60);
    t.energy *= Math.exp(-dt / 620);
    if (t.energy > 0.0012) busy = true;
    else t.energy = 0;
    f.uWave.value = t.energy;
    f.uFlow.value = q * 1.6 + t.flow;
    const pool = near < 2 ? t.jelly : t.clay;
    for (const dent of pool) {
      if (pool === t.clay) {
        dent.w += (dent.goal - dent.w) * ease_;
        if (Math.abs(dent.goal - dent.w) > 0.002) busy = true;
        continue;
      }
      // 果冻是一根欠阻尼的弹簧，分小步算才稳。
      if (still) dent.w = dent.v = 0;
      else
        for (let left = dt / 1000; left > 0; left -= 0.008) {
          const step = Math.min(left, 0.008);
          dent.v += ((dent.goal - dent.w) * 330 - dent.v * 3.1) * step;
          dent.w += dent.v * step;
        }
      if (Math.abs(dent.w - dent.goal) + Math.abs(dent.v) * 0.03 > 0.002) busy = true;
      else dent.w = dent.goal;
    }
    (f.uDent.value as Vector4[]).forEach((v, i) => {
      const dent = pool[i];
      if (dent) v.set(...dent.n, dent.w);
      else v.set(0, 0, 1, 0);
    });
    if (near !== matterIndex) rail.onMatter((matterIndex = near));
    return busy;
  }
  /** 按下去：果冻弹回来，陶土留个坑。 */
  function poke(first: boolean) {
    const c = within(),
      far = Math.hypot(c.x, c.y);
    if (far > 1.02) return;
    const k = far > 0.94 ? 0.94 / far : 1,
      n: Dent['n'] = [c.x * k, c.y * k, 0];
    n[2] = Math.sqrt(1 - n[0] * n[0] - n[1] * n[1]);
    const kind = Math.round(matterAt(p));
    const pool = kind === 0 ? touchy.jelly : kind === 3 ? touchy.clay : null;
    if (kind < 3) touchy.energy = Math.min(0.05, touchy.energy + 0.02);
    if (!pool) return;
    const last = pool.at(-1);
    if (!first && last) {
      const apart = Math.hypot(n[0] - last.n[0], n[1] - last.n[1], n[2] - last.n[2]);
      if (kind === 0) last.n = n;
      if (kind === 0 || apart < 0.2) return;
    }
    pool.push({ n, w: 0, v: 0, goal: kind === 0 ? 0.3 : first ? 0.22 : 0.14 });
    if (pool.length > DENTS) pool.shift();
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

  let shape: { disc: Disc } = { disc: { x: 0, y: 0, r: 1 } };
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
    // 文字和像素同步换：散开时淡出，拼好时淡入。
    const px = pixelsAt(q),
      half = px.t < 0.5 ? px.from : px.to;
    const shown = clamp(half - 2, 0, LATER - 1);
    if (shown !== laterIndex) rail.onLater((laterIndex = shown));
    const swap =
      px.from === px.to || still
        ? 1
        : px.t < 0.5
          ? 1 - smooth(0.04, 0.32, px.t)
          : smooth(0.62, 0.92, px.t);
    future.style.setProperty('--swap', swap.toFixed(4));

    let busy = show.paint(q, dt, still, pointer);
    if (stage) {
      canvas.style.visibility = p > 0.0015 && !gone ? 'visible' : 'hidden';
      if (p > 0.0015) {
        const out = draw(q, dt, now);
        busy = out.busy || busy;
        shape = out;
        letters(out.light);
      } else glow.style.visibility = 'visible';
    } else {
      glow.style.opacity = p > 0.0015 ? (1 - smooth(0.05, 0.4, p)).toFixed(3) : '';
      const card = Math.round(dreamAt(q, CARDS.length + 1));
      if (scene === 'dream' && card !== cardIndex) rail.onCard((cardIndex = card));
      const kind = Math.round(matterAt(q));
      if (scene === 'matter' && kind !== matterIndex) rail.onMatter((matterIndex = kind));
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
    card: cardIndex,
    later: laterIndex,
    matter: matterIndex,
    pair: sculpt.pair,
    yaw: sculpt.gy,
    dents: touchy.clay.length,
    poster: show.state(),
    globe: [globe.gy, globe.gp],
    wide: blast.wide,
    disc: shape.disc,
    ready: { ...lit, cards: cards.filter((c) => c.state === 'ready').length },
  });
  win.__STORY__ = {
    go,
    getState: state,
    ...(win.__PORTFOLIO_TEST__ && { seek: (v: number) => to(v, true) }),
  };
  Object.assign(rail, {
    to,
    spell: (pair: string[]) => {
      const next = pair.length === 1 ? [pair[0], pair[0]] : pair;
      if (!next.length || !stage || next.join() === sculpt.pair.join()) return;
      sculpt.pair = next;
      // 字体还没到时先记下，begin() 会刻最新的这一对。
      if (!lit.form) return;
      sculpt.next?.dispose();
      sculpt.next = model(next);
      sculpt.morph = 0;
      demand();
    },
    turn: (side: number) => {
      sculpt.at = p;
      sculpt.gy = ((side - turnAt(drawn())) * Math.PI) / 2;
      sculpt.gp = 0;
      demand();
    },
    reprint: () => {
      show.reprint();
      demand();
    },
    pick: (id?: number) => {
      show.pick(id, drawn());
      demand();
    },
    save: show.save,
    matter: (kind: number) => to(MATTER_STOPS[kind]),
    burst: () => {
      const r = printAt(Math.max(0, laterIndex), aspect, plan);
      blast.x = r.x;
      blast.y = r.y;
      blast.until = performance.now() + 900;
      demand();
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
    sculpt.grab = touchy.grab = spree.id = globe.grab = blast.id = -1;
    for (const dent of touchy.jelly) dent.goal = 0;
    delete gate.dataset.grab;
  }
  /** 指针相对主圆的位置，圆周为 1。 */
  const within = () => ({
    x: (pointer.nx * aspect - shape.disc.x) / shape.disc.r,
    y: (pointer.ny - shape.disc.y) / shape.disc.r,
  });
  const inPrint = () => {
    const r = printAt(Math.max(0, laterIndex), aspect, plan);
    return Math.abs(pointer.nx * aspect - r.x) < r.w && Math.abs(pointer.ny - r.y) < r.h;
  };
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
    if (sculpt.grab === e.pointerId) {
      sculpt.at = p;
      sculpt.gy -= (pointer.nx - px) * aspect * 2.1;
      if (!pointer.touch) sculpt.gp = clamp(sculpt.gp - (pointer.ny - py) * 1.1, -0.5, 0.7);
    }
    if (scene === 'matter') {
      if (touchy.grab === e.pointerId) poke(false);
      else if (Math.hypot(within().x, within().y) < 1)
        touchy.energy = Math.min(
          0.03,
          touchy.energy + Math.hypot(pointer.nx - px, pointer.ny - py) * 0.03,
        );
    }
    if (blast.id === e.pointerId) {
      blast.x = pointer.nx * aspect;
      blast.y = pointer.ny;
    }
    if (globe.grab === e.pointerId) {
      globe.gy += (pointer.nx - px) * aspect * 1.5;
      if (!pointer.touch) globe.gp = clamp(globe.gp - (pointer.ny - py) * 1.2, -1, 1);
    }
    if (p > 0.01) demand();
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
      if (scene === 'form') sculpt.grab = e.pointerId;
      else if (scene === 'matter' && d < 1.1) {
        touchy.grab = e.pointerId;
        poke(true);
      } else if (scene === 'dream' && p < DREAM.to - 0.05 && d < 2.2) {
        spree.id = e.pointerId;
        spree.beat = 0;
      } else if (scene === 'light') globe.grab = e.pointerId;
      else if (scene === 'later' && inPrint()) {
        blast.id = e.pointerId;
        blast.x = pointer.nx * aspect;
        blast.y = pointer.ny;
        blast.until = performance.now() + 420;
      } else return;
      gate.dataset.grab = 'true';
      demand();
    },
    { signal, passive: true },
  );
  // 点海报：点一张就放大，点别处放回去。
  gate.addEventListener(
    'click',
    (e) => {
      if (scene !== 'poster' || (e.target as Element).closest('button, a, input, label')) return;
      show.click(e.clientX, e.clientY, drawn());
      demand();
    },
    { signal },
  );
  const release = (e: PointerEvent) => {
    if ([sculpt.grab, touchy.grab, spree.id, globe.grab, blast.id].includes(e.pointerId)) drop();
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
    for (const map of [blankMap, sculpt.next, ...covers, ...cards.map((c) => c.map)])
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
