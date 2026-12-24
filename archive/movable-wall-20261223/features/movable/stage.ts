import { siteConfig } from '../../config/site';
import {
  chapterFor,
  clamp,
  cutAt,
  END,
  follow,
  mix,
  passage,
  presence,
  reading,
  sceneAt,
  sceneFor,
  SCENES,
  smooth,
  STOPS,
  weight,
  WORKS_AT,
  WORK_STEP,
  WORKS,
  WORKS_END,
  type SceneId,
} from './score.ts';
import { cover, gridFor, reorder, type Grid } from './grid.ts';
import {
  lightness,
  load,
  paintHero,
  paintPhotos,
  paintWorks,
  PHOTO_RATIO,
  PHOTOS,
  raster,
  type Photos,
} from './paint.ts';
import { eyeOf, HOME, LENS, toScreen, Wall, type Frame, type View } from './wall.ts';

export type Rail = ReturnType<typeof createRail>;
/** 页面组件与方块墙之间唯一的通道。 */
export function createRail() {
  return {
    to: (_position: number, _instant?: boolean) => {},
    preview: (_id: SceneId | null) => {},
    word: (_text: string) => {},
    cut: (_position: number | null) => {},
    order: (_slot: number) => {},
    rect: () => null as DOMRect | null,
    request: () => {},
    onWork: (_index: number) => {},
    onCount: (_count: number) => {},
    onFlat: () => {},
    collect: () => {},
  };
}
type SiteWindow = Window & {
  __STORY__?: unknown;
  __INTRO_ACTIVE__?: boolean;
  __PORTFOLIO_TEST__?: boolean;
};
type Settings = { current: { space: string; reduced: boolean } };
type Vec3 = [number, number, number];

/** 每段过渡的动作：翻面方向、腾空幅度、先后错开的程度。 */
const MOVES: { lag: number; arc: number; flip: boolean; axis: [number, number] }[] = [
  { lag: 0.7, arc: 0, flip: false, axis: [0, 1] },
  { lag: 1.5, arc: 0.02, flip: true, axis: [0, 1] },
  { lag: 1.1, arc: 0.06, flip: true, axis: [1, 0] },
  { lag: 1.2, arc: 0.12, flip: true, axis: [1, 0] },
  { lag: 0.9, arc: 0.85, flip: false, axis: [0, 1] },
  { lag: 0.8, arc: 0.42, flip: true, axis: [0, 1] },
  { lag: 1, arc: 0.34, flip: true, axis: [1, 0] },
];
const ORDER_TONE: Record<number, Vec3> = {
  3: [1, 0.42, 0.1],
  4: [0.62, 0.66, 0.7],
  5: [0.35, 0.72, 0.6],
};

export function drive(host: HTMLElement, rail: Rail, settings: Settings) {
  const win = window as SiteWindow,
    body = document.body,
    root = document.documentElement;
  const run = document.getElementById('about-hero-run')!,
    hero = document.getElementById('global-canvas')!,
    canvas = host.querySelector<HTMLCanvasElement>('.wall')!;
  const collect = () =>
    [...host.querySelectorAll<HTMLElement>('[data-beat]')].map((el) => ({
      el,
      id: el.dataset.beat as SceneId,
    }));
  let beats = collect();
  const cutLine = host.querySelector<HTMLElement>('.cut-line')!,
    tower = host.querySelector<HTMLElement>('.tower-hit')!,
    slab = host.querySelector<HTMLElement>('.slab')!,
    evidence = host.querySelector<HTMLElement>('[data-beat="evidence"]')!;
  const bar = document.querySelector<HTMLElement>('.site-nav');
  run.style.setProperty('--take', String(END));

  const control = new AbortController(),
    { signal } = control;
  let wall: Wall | null = null,
    flat = false,
    retries = 0,
    retry = 0,
    lost = 0,
    settle = 0;
  /** 没有可用的 WebGL 2：换成静态照片，文字和入口照常。 */
  const goFlat = (reason: string) => {
    if (flat) return;
    console.warn('Block wall:', reason);
    flat = true;
    wall = null;
    host.dataset.flat = 'true';
    rail.onFlat();
  };
  try {
    wall = new Wall(canvas);
  } catch (error) {
    goFlat((error as Error).message);
  }
  let w = innerWidth,
    h = innerHeight,
    span = 1,
    quality = 1,
    grid: Grid = gridFor(w, h);
  let p = 0,
    progress = 0,
    previewing: number | null = null,
    raf = 0,
    last = 0,
    slow = 0,
    dead = false;
  let scene: SceneId | '' = '',
    workIndex = -1,
    measured = false,
    heroStale = true;
  let auto: { from: number; to: number; birth: number; duration: number } | null = null;
  // 指针先换算到墙面坐标，再做惯性。
  const pointer = { nx: 0, ny: 0, x: 0, y: 0, on: 0, goal: 0 };
  let portrait: HTMLImageElement | null = null,
    photos: Photos | null = null,
    works: Awaited<ReturnType<typeof paintWorks>> | null = null,
    worksReady = 0,
    loading = false;
  let bytes = new Uint8Array(0),
    typed = new Float32Array(0),
    wanted = new Float32Array(0),
    typing = false,
    word = '活字';
  let light: Float32Array[] = [],
    order = { slot: 5, before: new Uint32Array(0), after: new Uint32Array(0), mix: 1 };
  let queued: number | null = null;
  let cutBy: number | null = null,
    cutHold = 0;

  const ready = () =>
    !dead &&
    !document.hidden &&
    settings.current.space === 'about' &&
    (!body.dataset.overlayOpen || previewing !== null);
  const demand = () => {
    if (!raf && ready()) raf = requestAnimationFrame(tick);
  };
  const actual = () => clamp(scrollY / span) * END;

  function rebuild(g: Grid) {
    const fresh = g.count !== grid.count || g.cols !== grid.cols || !typed.length;
    grid = g;
    heroStale = true;
    if (fresh) {
      bytes = new Uint8Array(grid.count * 4);
      typed = new Float32Array(grid.count);
    }
    wall?.setGrid(grid);
    if (fresh) {
      setWord(word, true);
      rail.onCount(grid.count);
    }
    arrange();
    demand();
  }
  function measure() {
    measured = true;
    const nw = host.clientWidth || innerWidth,
      nh = host.clientHeight || innerHeight;
    const next = Math.max(1, run.offsetHeight - nh);
    if (span > 1 && Math.abs(next - span) > 1 && !auto && !win.__INTRO_ACTIVE__)
      scrollTo({ top: progress * next, behavior: 'instant' });
    span = next;
    if (nw !== w || nh !== h || !typed.length) {
      // 手机工具栏收放只改高度：滚动途中方块数保持不变，停稳后再重画。
      const toolbar = nw === w && typed.length > 0 && matchMedia('(pointer: coarse)').matches;
      w = nw;
      h = nh;
      clearTimeout(settle);
      if (toolbar) {
        grid = { ...grid, aspect: Math.max(0.2, w / h) };
        wall?.setGrid(grid);
        settle = window.setTimeout(() => {
          // 分屏或分两步上报的旋转会让格子明显变形，这时才换网格。
          const g = gridFor(w, h);
          const bent = Math.abs(Math.log((g.cols * grid.rows) / (g.rows * grid.cols))) > 0.22;
          rebuild(bent ? g : grid);
          setWord(word, true);
        }, 220);
      } else rebuild(gridFor(w, h));
    }
    if (wall) {
      const limit = w < 768 ? 3_000_000 : 5_600_000;
      wall.resize(w, h, Math.min(devicePixelRatio || 1, 2, Math.sqrt(limit / (w * h))) * quality);
    }
  }
  function setWord(text: string, instant = false) {
    word = text;
    wanted = raster(text, grid);
    if (text.toUpperCase() === 'SONIC')
      for (let i = 0; i < wanted.length; i++) {
        const c = i % grid.cols;
        wanted[i] *= 0.3 + 0.7 * Math.abs(Math.sin(c * 0.31) * Math.sin(c * 0.083 + 0.9));
      }
    if (instant || settings.current.reduced) typed.set(wanted);
    typing = true;
    demand();
  }
  function writeField(dt: number) {
    if (!wall || !typing) return false;
    let far = 0;
    for (let i = 0; i < typed.length; i++) {
      const gap = wanted[i] - typed[i];
      // 每个方块的响应时间略有差别，字立起来时才像一片机械。
      typed[i] += gap * (1 - Math.exp(-dt / (70 + ((i * 37) % 97) * 1.9)));
      far = Math.max(far, Math.abs(gap));
      bytes[i * 4] = Math.round(typed[i] * 255);
    }
    if (far < 0.004) typing = false;
    wall.setField(bytes);
    return typing;
  }
  /** 图片裁切与重排表只在画幅或目标图变化时计算。 */
  function arrange() {
    const fits = PHOTOS.map((photo) => cover(PHOTO_RATIO, grid.aspect, ...photo.focus));
    wall?.setFits(fits);
    if (queued !== null) order.slot = queued;
    queued = null;
    const identity = Uint32Array.from({ length: grid.count }, (_, i) => i);
    if (!photos) {
      order.before = order.after = identity;
    } else {
      light = PHOTOS.map((_, slot) =>
        slot < 2 ? new Float32Array(0) : lightness(photos!, slot, grid, fits[slot]),
      );
      order.after = order.before = reorder(light[2], light[order.slot]);
      order.mix = 1;
    }
    wall?.setOrder(order.before, order.after);
  }
  function setOrder(slot: number) {
    if (!photos) {
      order.slot = slot; // 图片到了再按这个选择排
      return;
    }
    if (!light[slot]) return;
    // 方块还在飞时先记下新的选择，等它们落定再出发。
    if (order.mix < 1) {
      queued = slot === order.slot ? null : slot;
      return;
    }
    queued = null;
    if (slot === order.slot) return;
    order = {
      slot,
      before: order.after,
      after: reorder(light[2], light[slot]),
      mix: settings.current.reduced ? 1 : 0,
    };
    wall?.setOrder(order.before, order.after);
    demand();
  }
  function refreshHero() {
    if (!wall || !portrait || !heroStale || win.__INTRO_ACTIVE__) return;
    if (settings.current.space !== 'about' || !hero.getBoundingClientRect().width) return;
    heroStale = false;
    const made = paintHero(hero, portrait, grid, Math.min(devicePixelRatio || 1, 1.5));
    wall.setImage('hero', made.base);
    wall.setImage('lit', made.lit);
    for (let i = 0; i < grid.count; i++) {
      bytes[i * 4 + 1] = made.mask[i];
      bytes[i * 4 + 2] = made.tone[i];
    }
    typing = true;
  }
  /** 三组贴图分别加载。哪一组失败就只重试哪一组，不拖累其他章节。 */
  async function begin() {
    if (loading || flat || dead) return;
    loading = true;
    let failed = false;
    const phone = w < 768;
    const stage = async (done: boolean, make: () => Promise<void>) => {
      if (done || dead) return;
      try {
        await make();
        demand();
      } catch (error) {
        failed = true;
        console.warn('Block wall images:', (error as Error).message);
      }
    };
    await stage(!!portrait, async () => {
      portrait = await load('/images/optimized/portrait-light.webp');
    });
    await stage(!!photos, async () => {
      const made = await paintPhotos(phone ? 1024 : 1536);
      if (dead) return;
      photos = made;
      wall?.setImage('photos', made.atlas);
      arrange();
    });
    await stage(!!works, async () => {
      const made = await paintWorks(phone ? 384 : (wall?.maxTexture ?? 0) >= 8192 ? 640 : 512);
      if (dead) return;
      works = made;
      wall?.setImage('works', made.atlas);
    });
    loading = false;
    if (failed && !dead && retries < 5)
      retry = window.setTimeout(() => void begin(), 1200 * 2 ** retries++);
  }

  function viewAt(q: number): View {
    const a = grid.aspect,
      phone = a < 0.8;
    const views: View[] = [
      { yaw: 0, pitch: 0, dist: HOME, x: 0, y: 0 },
      phone
        ? { yaw: -0.32, pitch: 0.03, dist: 2.5, x: 0.4 * a, y: 0.02 }
        : { yaw: -0.36, pitch: 0.04, dist: 2.55, x: 0.36 * a, y: -0.05 },
      { yaw: 0, pitch: 0, dist: HOME * 0.94, x: 0, y: 0 },
      phone
        ? { yaw: 0.1, pitch: -0.66, dist: 3.4, x: 0, y: 0.27 }
        : { yaw: 0.14, pitch: -0.86, dist: 2.75, x: 0, y: -0.06 },
      { yaw: 0.2, pitch: 0.03, dist: HOME * 1.0, x: 0.03, y: 0 },
      { yaw: -0.17, pitch: -0.05, dist: HOME * 1.02, x: -0.03, y: 0 },
      { yaw: 0, pitch: 0, dist: HOME * (phone ? 1.16 : 1), x: 0, y: phone ? -0.12 : 0 },
      { yaw: 0, pitch: 0, dist: HOME * 0.98, x: 0, y: 0 },
    ];
    let from: number, to: number, t: number;
    if (q >= WORKS_END) [from, to, t] = [6, 7, clamp((q - WORKS_END) / (END - WORKS_END))];
    else if (q >= WORKS_AT) [from, to, t] = [6, 6, 0];
    else [from, to, t] = [Math.floor(q), Math.floor(q) + 1, q % 1];
    t = t * t * t * (t * (t * 6 - 15) + 10);
    const A = views[from],
      B = views[to];
    const out = {} as View;
    for (const key of ['yaw', 'pitch', 'dist', 'x', 'y'] as const)
      out[key] = mix(A[key], B[key], t);
    if (!settings.current.reduced) {
      const free = smooth(0.15, 0.7, q);
      out.yaw += pointer.x * 0.045 * free * pointer.on;
      out.pitch -= pointer.y * 0.035 * free * pointer.on;
      // 飞行中段拉远一点，方块散开时不会顶到镜头。
      out.dist += Math.sin(t * Math.PI) * (from >= 4 ? 0.55 : 0.12);
    }
    return out;
  }
  function onWallPlane(view: View): [number, number] {
    const [ex, ey, ez] = eyeOf(view);
    const f = [view.x - ex, view.y - ey, -ez].map((n) => n / view.dist);
    const len = Math.hypot(f[0], f[2]) || 1;
    const r = [-f[2] / len, 0, f[0] / len];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const kx = pointer.x * LENS * grid.aspect,
      ky = pointer.y * LENS;
    const d = [0, 1, 2].map((i) => f[i] + r[i] * kx + u[i] * ky);
    const t = d[2] < -0.01 ? -ez / d[2] : 3;
    return [ex + d[0] * t, ey + d[1] * t];
  }
  function atmosphere(q: number) {
    const warm: Vec3[] = [
      [0.5, 0.5, 0.5],
      [0.62, 0.63, 0.66],
      [0.55, 0.6, 0.68],
      [0.7, 0.68, 0.62],
      [1, 0.74, 0.44],
      ORDER_TONE[order.slot],
      [0.5, 0.5, 0.5],
      [0.9, 0.88, 0.82],
    ];
    const a = grid.aspect;
    const glows: [number, number, number, number][] = [
      [0.6, 0, 1, 0],
      [0.55, 0.1, 1.2, 0],
      [0, 0.2, 1.4, 0.05],
      [0, 0.75, 1.1, 0.12],
      [0, 0, 1.5, 0.13],
      [0, 0, 1.4, 0.16],
      [a < 0.8 ? 0 : 0.28, 0, a < 0.8 ? 0.9 : 1.25, 0.2],
      [0.4, 0, 0.9, 0.05],
    ];
    const step = passage(q),
      t = smooth(0, 1, step.t);
    const read = reading(q);
    if (works) {
      const i = Math.floor(read.focus),
        k = read.focus - i,
        A = works.tones[i],
        B = works.tones[Math.min(6, i + 1)];
      warm[6] = [0, 1, 2].map((n) => mix(A[n], B[n], k)) as Vec3;
    }
    const tone = [0, 1, 2].map((n) => mix(warm[step.from][n], warm[step.to][n], t)) as Vec3;
    const glow = [0, 1, 2, 3].map((n) =>
      mix(glows[step.from][n], glows[step.to][n], t),
    ) as Frame['glow'];
    return { tone, glow };
  }

  function hole(): Frame['hole'] {
    const a = grid.aspect,
      phone = a < 0.8;
    const cw = (2 * a) / grid.cols,
      ch = 2 / grid.rows;
    const half: [number, number] = phone ? [0.76 * a, 0.17] : [0.44, 0.27];
    const nx = Math.round(half[0] / cw),
      ny = Math.round(half[1] / ch);
    const cx = Math.round((phone ? 0 : a * 0.5) / cw) * cw + (grid.cols % 2 ? cw / 2 : 0),
      cy = Math.round((phone ? -0.1 : 0.02) / ch) * ch;
    return [cx, cy, (nx - 0.02) * cw, (ny - 0.02) * ch];
  }
  const place = (el: HTMLElement, x: number, y: number, width?: number, height?: number) => {
    el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
    if (width !== undefined) el.style.width = Math.max(0, width).toFixed(1) + 'px';
    if (height !== undefined) el.style.height = Math.max(0, height).toFixed(1) + 'px';
  };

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
    // 减少动态时，墙只停在章节姿态上，靠明暗切换。
    let q = p,
      dip = 1;
    if (still && (p < WORKS_AT || p > WORKS_END)) {
      const stop = p > WORKS_END ? (p > (WORKS_END + END) / 2 ? END : WORKS_END) : Math.round(p);
      const swap = p > WORKS_END ? (WORKS_END + END) / 2 : Math.floor(p) + 0.5;
      dip = clamp(Math.abs(p - swap) / 0.16);
      q = stop;
    }
    const pull = still ? 1 : 1 - Math.exp(-dt / 110);
    pointer.x += (pointer.nx - pointer.x) * pull;
    pointer.y += (pointer.ny - pointer.y) * pull;
    pointer.on += (pointer.goal - pointer.on) * pull;
    const moving =
      Math.abs(pointer.nx - pointer.x) +
        Math.abs(pointer.ny - pointer.y) +
        Math.abs(pointer.goal - pointer.on) >
      0.003;
    if (order.mix < 1) {
      order.mix = clamp(order.mix + dt / (queued === null ? 1500 : 500));
      if (order.mix === 1 && queued !== null) setOrder(queued);
    }
    if (works && worksReady < 1) worksReady = clamp(worksReady + dt / 500);

    const now0 = sceneAt(p);
    if (now0 !== scene) {
      scene = now0;
      host.dataset.scene = scene;
      hero.inert = scene !== 'hero';
      body.dataset.atHero = String(scene === 'hero');
      for (const beat of beats) {
        const on = beat.id === scene;
        beat.el.inert = !on;
        beat.el.setAttribute('aria-hidden', String(!on));
      }
      win.dispatchEvent(new Event('story-scene'));
    }
    hero.style.setProperty(
      '--hero-base',
      String(wall ? 1 - smooth(0.008, 0.05, p) : 1 - smooth(0.1, 0.6, p)),
    );
    hero.style.setProperty('--hero-copy', String(1 - smooth(0.05, 0.3, p)));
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
    const read = reading(p);
    // 文字比碑先一步换好，停在任何一件作品上时标题都已到位。
    const along = Math.max(0, (p - WORKS_AT) / WORK_STEP + 0.14),
      shown = Math.min(WORKS - 1, Math.floor(along)),
      local = clamp(along - shown),
      first = shown === 0,
      final = shown === WORKS - 1;
    if (shown !== workIndex) {
      workIndex = shown;
      rail.onWork(workIndex);
    }
    evidence.style.setProperty(
      '--swap',
      ((first ? 1 : smooth(0, 0.12, local)) * (final ? 1 : 1 - smooth(0.8, 0.98, local))).toFixed(
        4,
      ),
    );
    evidence.style.setProperty('--read', read.read.toFixed(4));

    let busy = false;
    if (wall) {
      const visible = p > 0.0015;
      canvas.style.visibility = visible ? 'visible' : 'hidden';
      if (visible) refreshHero();
      busy = writeField(dt);
      const step = passage(q),
        move = MOVES[Math.min(step.from, 6)],
        view = viewAt(q),
        at = onWallPlane(view),
        a = grid.aspect,
        phone = a < 0.8,
        void_ = hole(),
        towerX = phone ? 0 : 0.28 * a;
      const nearCut = weight(presence(p, 'method'));
      if (cutBy === null) cutHold = Math.max(0, cutHold - dt / 500);
      else cutHold = 1;
      if (cutBy !== null) cutLast = cutBy;
      const cut = mix(cutAt(q), cutLast, cutHold * smooth(0, 0.4, nearCut));
      const sweep = smooth(0.4, 1.6, p),
        lit = weight(presence(p, 'profile'));
      const resting: Vec3 = [
        mix(mix(-0.25, 1.5, sweep) * a * 0.6, -0.4 * a, 1 - lit),
        mix(0.55, 0.9, 1 - lit),
        mix(0.8, 1.7, 1 - lit),
      ];
      const reach = pointer.on * smooth(0.2, 0.7, p);
      const { tone, glow } = atmosphere(q);
      const vp = wall.render({
        view,
        from: step.from,
        to: step.to,
        t: step.t,
        ...move,
        cut,
        focus: read.focus,
        read: read.read,
        index: read.index,
        towerX,
        sortMix: smooth(0, 1, order.mix),
        pointer: [at[0], at[1], still ? 0 : pointer.on * smooth(0.25, 0.7, p)],
        hole: void_,
        light: [
          mix(resting[0], at[0], reach),
          mix(resting[1], at[1], reach),
          mix(resting[2], 0.72, reach),
        ],
        tone,
        glow,
        relight: smooth(0.12, 0.62, q),
        rim: smooth(0.01, 0.3, q),
        worksReady,
        fade: dip,
      });
      host.style.setProperty(
        '--tone',
        tone.map((v) => Math.round(clamp(0.25 + v * 0.75) * 255)).join(' '),
      );
      if (nearCut > 0.001) {
        const bend = cut * a * 0.42;
        const s = toScreen([Math.sin(bend) / 0.42, 0, (1 - Math.cos(bend)) / 0.42], vp, w, h);
        place(cutLine, s.x, 0);
        cutLine.style.setProperty('--at', (clamp(cut * 0.5 + 0.5) * 100).toFixed(1));
      }
      if (scene === 'evidence') {
        const top = toScreen([towerX - 0.43, 1.4, 0], vp, w, h),
          low = toScreen([towerX + 0.43, -1.4, 0], vp, w, h);
        place(tower, top.x, 0, low.x - top.x, h);
      }
      if (p > WORKS_END) {
        const one = toScreen([void_[0] - void_[2], void_[1] + void_[3], 0], vp, w, h),
          two = toScreen([void_[0] + void_[2], void_[1] - void_[3], 0], vp, w, h);
        place(slab, one.x, one.y, two.x - one.x, two.y - one.y);
      }
      if (visible && works && worksReady < 1) busy = true;
      if (order.mix < 1 || (cutBy === null && cutHold > 0)) busy = true;
    }
    const settling = !still && Math.abs(p - (previewing ?? actual())) > 0.0001;
    if (auto || busy || moving || settling || !measured) demand();
    else last = 0;
  }
  let cutLast = 0;
  function tick(now: number) {
    raf = 0;
    if (ready()) paint(now);
  }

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
      duration: clamp(700 + Math.sqrt(far) * 720, 700, 3000),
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
    scroll: clamp(scrollY / span), // 真实滚动位置，不受菜单预览影响
    blocks: grid.count,
    word,
    order: order.slot,
    running: !!raf,
    ready: { portrait: !!portrait, photos: !!photos, works: !!works },
  });
  win.__STORY__ = {
    go,
    getState: state,
    ...(win.__PORTFOLIO_TEST__ && { seek: (v: number) => to(v, true) }),
  };
  Object.assign(rail, {
    to,
    preview: (id: SceneId | null) => {
      previewing = id === null ? null : STOPS[id];
      auto = null;
      demand();
    },
    collect: () => {
      beats = collect();
      demand();
    },
    word: (text: string) => setWord(text),
    cut: (at: number | null) => {
      cutBy = at;
      demand();
    },
    order: setOrder,
    rect: () => {
      if (scene !== 'evidence') return null;
      const r = tower.getBoundingClientRect();
      return new DOMRect(r.x, h * 0.1, r.width, h * 0.9);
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
    if (ready()) demand();
    else pause();
  };
  const point = (e: PointerEvent) => {
    pointer.nx = (e.clientX / w) * 2 - 1;
    pointer.ny = 1 - (e.clientY / h) * 2;
    if (!pointer.goal && pointer.on < 0.05) {
      pointer.x = pointer.nx;
      pointer.y = pointer.ny;
    }
    pointer.goal = 1;
    if (p > 0.01) demand();
  };
  const leave = () => {
    pointer.goal = 0;
    demand();
  };
  win.addEventListener('pointermove', point, { signal, passive: true });
  win.addEventListener('pointerdown', point, { signal, passive: true });
  win.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerType !== 'mouse') leave();
    },
    { signal, passive: true },
  );
  win.addEventListener('pointercancel', leave, { signal, passive: true });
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
  // 菜单与顶部标尺在故事之外，通过事件驱动同一条轨道。
  const heard = (name: string, fn: (detail: unknown) => void) =>
    win.addEventListener(name, (e) => fn((e as CustomEvent).detail), { signal });
  heard('story-seek', (ratio) => {
    if (win.__INTRO_ACTIVE__ || settings.current.space !== 'about') return;
    auto = null;
    scrollTo({ top: clamp(Number(ratio)) * span, behavior: 'instant' });
    demand();
  });
  heard('story-preview', (id) => rail.preview(sceneFor(id)));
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
      heroStale = true;
      wake();
      void begin();
    },
    { signal },
  );
  for (const type of ['resize', 'portfolio-space-change', 'story-refresh', 'resume-scroll'])
    win.addEventListener(type, wake, { signal });
  document.addEventListener('visibilitychange', wake, { signal });
  document.fonts.ready.then(() => {
    if (dead) return;
    heroStale = true;
    setWord(word, scene !== 'archive');
  });
  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      pause();
      wall = null;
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
      if (dead || flat) return;
      try {
        wall = new Wall(canvas);
      } catch (error) {
        goFlat((error as Error).message);
        return wake();
      }
      wall.setGrid(grid);
      if (photos) wall.setImage('photos', photos.atlas);
      if (works) wall.setImage('works', works.atlas);
      arrange();
      heroStale = typing = true;
      wake();
      void begin();
    },
    { signal },
  );
  const sizes = new ResizeObserver(wake);
  sizes.observe(run);
  sizes.observe(host);
  measure();
  paint(performance.now(), true);
  if (!win.__INTRO_ACTIVE__ && !body.dataset.introActive) void begin();
  return () => {
    dead = true;
    pause();
    for (const id of [retry, lost, settle]) clearTimeout(id);
    sizes.disconnect();
    control.abort();
    wall?.destroy();
    delete win.__STORY__;
    Object.assign(rail, createRail());
    hero.inert = false;
    for (const name of ['--hero-base', '--hero-copy', 'visibility'])
      hero.style.removeProperty(name);
  };
}
