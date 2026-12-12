import { useLayoutEffect, useRef } from 'react';
import { siteConfig } from '../../config/site';
import {
  approach,
  chapterFor,
  clamp,
  END,
  follow,
  isScene,
  mix,
  sceneAt,
  sectionWeight,
  smooth,
  STOPS,
  type SceneId,
} from './timeline';

export type Shot = {
  p: number;
  goal: number;
  velocity: number;
  time: number;
  dt: number;
  w: number;
  h: number;
  x: number;
  y: number;
  still: boolean;
  scene: SceneId;
};
type Paint = (shot: Shot) => boolean | void;
type Screen = { space: string; reduced: boolean };
type Debug = {
  getState: () => Record<string, unknown>;
  go: (id: string, instant?: boolean) => void;
  seek?: (v: number | string) => void;
};
type SiteWindow = Window & {
  __CONTINUUM__?: Debug;
  __INTRO_ACTIVE__?: boolean;
  __PORTFOLIO_TEST__?: boolean;
};

export function transport() {
  const painters = new Set<Paint>();
  return {
    painters,
    request: () => {},
    to: (_v: number, _instant = false) => {},
    current: 0,
  };
}
export type Transport = ReturnType<typeof transport>;
export function useFrame(rail: Transport, paint: Paint) {
  const saved = useRef(paint);
  saved.current = paint;
  useLayoutEffect(() => {
    const tick: Paint = (s) => saved.current(s);
    rail.painters.add(tick);
    rail.request();
    return () => {
      rail.painters.delete(tick);
    };
  }, [rail]);
}

/** Native document scroll is the source of truth. All objects sample the same pose
 * in one animation frame, including when the visitor turns the wheel backwards. */
export function drive(host: HTMLElement, rail: Transport, screen: { current: Screen }) {
  const win = window as SiteWindow,
    body = document.body;
  const run = document.getElementById('about-hero-run')!;
  const hero = document.getElementById('global-canvas')!;
  const film = host.querySelector<HTMLElement>('.film-surface')!;
  const labels = Array.from(host.querySelectorAll<HTMLElement>('[data-caption]'));
  const faces = Array.from(host.querySelectorAll<HTMLElement>('[data-control]'));
  const clock = host.querySelector<HTMLElement>('.camera-track')!;
  const count = host.querySelector<HTMLElement>('.track-count')!;
  run.style.setProperty('--take-length', String(END));
  let w = innerWidth,
    h = innerHeight,
    span = 1,
    progress = 0;
  let p = 0,
    x = 0,
    y = 0,
    mx = 0,
    my = 0,
    raf = 0,
    previous = 0,
    elapsed = 0,
    report = '',
    resizing = true,
    stopped = false;
  let episode: SceneId = 'hero';
  let auto: { from: number; to: number; birth: number; duration: number } | null = null;
  const measure = () => {
    w = host.clientWidth || innerWidth;
    h = host.clientHeight || innerHeight;
    const newSpan = Math.max(1, run.offsetHeight - h);
    if (
      span > 1 &&
      Math.abs(newSpan - span) > 1 &&
      !auto &&
      screen.current.space === 'about' &&
      !win.__INTRO_ACTIVE__
    ) {
      scrollTo({ top: progress * newSpan, behavior: 'instant' });
    }
    span = newSpan;
    resizing = false;
  };
  const actual = () => clamp(scrollY / span) * END;
  const state = () => ({
    scene: episode,
    chapter: chapterFor(episode),
    progress: p / END,
    position: p,
    span,
    target: actual(),
  });
  const ready = () =>
    !stopped && !document.hidden && screen.current.space === 'about' && !body.dataset.overlayOpen;
  const demand = () => {
    if (!raf && ready()) raf = requestAnimationFrame(tick);
  };
  const dispatch = (now: number, instant = false) => {
    if (resizing) measure();
    const still = screen.current.reduced;
    const dt = clamp(previous ? now - previous : 16.67, 0, 50);
    previous = now;
    const before = p;
    if (auto) {
      const ratio = clamp((now - auto.birth) / auto.duration);
      p = mix(auto.from, auto.to, smooth(0, 1, ratio));
      scrollTo({ top: (span * p) / END, behavior: 'instant' });
      if (ratio >= 1) auto = null;
    } else {
      p = instant || still ? actual() : follow(p, actual(), dt, siteConfig.motion.cameraDamping);
    }
    rail.current = p;
    progress = clamp(scrollY / span);
    x = still ? 0 : approach(x, mx, dt, 126);
    y = still ? 0 : approach(y, my, dt, 126);
    if (!still) elapsed += dt * 0.001;
    episode = sceneAt(p);
    if (report !== episode) {
      report = episode;
      host.dataset.scene = episode;
      hero.inert = episode !== 'hero';
      for (const face of faces) {
        const active = face.dataset.control!.split(' ').includes(episode);
        face.inert = !active;
        face.setAttribute('aria-hidden', String(!active));
      }
      body.dataset.atHero = String(episode === 'hero');
      win.dispatchEvent(new Event('continuum-progress'));
    }
    const intro = still ? 0 : smooth(0, 0.85, p);
    hero.style.visibility = p >= 0.98 ? 'hidden' : 'visible';
    hero.style.transform = intro
      ? 'scale(' + (1 + 0.24 * intro) + ') translate3d(' + -12 * intro + '%,0,0)'
      : 'none';
    hero.style.opacity = String(still ? 1 - smooth(0.2, 0.55, p) : 1 - smooth(0.27, 0.885, p));
    film.style.visibility = p <= 0.001 ? 'hidden' : 'visible';
    film.style.opacity = String(still ? smooth(0.18, 0.56, p) : smooth(0.008, 0.32, p));
    host.style.setProperty('--head', String(clamp(p / END)));
    host.style.setProperty('--mx', String(x));
    host.style.setProperty('--my', String(y));
    clock.style.opacity = String(smooth(0.15, 0.72, p));
    clock.inert = p < 0.4;
    const percent = String(Math.round((100 * p) / END));
    if (clock.getAttribute('aria-valuenow') !== percent) {
      clock.setAttribute('aria-valuenow', percent);
      count.textContent = percent.padStart(2, '0');
    }
    for (const el of labels) {
      const id = el.dataset.caption as SceneId;
      const weight = sectionWeight(p, id);
      el.style.visibility = weight > 0 ? 'visible' : 'hidden';
      el.style.opacity = String(weight);
      if (weight > 0)
        el.style.transform =
          'translateY(' + (still ? 0 : (1 - weight) * (p > STOPS[id] ? -1 : 1) * 24) + 'px)';
    }
    const s: Shot = {
      p,
      w,
      h,
      goal: actual(),
      velocity: instant ? 0 : (p - before) / Math.max(dt, 1),
      time: elapsed,
      x,
      y,
      dt,
      still,
      scene: episode,
    };
    let busy = false;
    for (const paint of rail.painters) if (paint(s)) busy = true;
    const settle = !still && (Math.abs(p - s.goal) > 0.0001 || x !== mx || y !== my);
    if (!!auto || busy || settle) demand();
    else previous = 0;
  };
  function tick(now: number) {
    raf = 0;
    if (ready()) dispatch(now);
  }
  const refresh = () => {
    resizing = true;
    demand();
  };
  const onScroll = () => {
    if (!win.__INTRO_ACTIVE__) demand();
  };
  const cancel = () => {
    auto = null;
  };
  const to = (value: number, instant = false) => {
    if (win.__INTRO_ACTIVE__ || !Number.isFinite(value) || screen.current.space !== 'about') return;
    measure();
    const v = clamp(value, 0, END);
    auto = null;
    if (instant || screen.current.reduced || Math.abs(v - p) < 0.04) {
      scrollTo({ top: (v * span) / END, behavior: 'instant' });
      dispatch(performance.now(), true);
      return;
    }
    auto = {
      from: p,
      to: v,
      birth: performance.now(),
      duration: clamp(645 + Math.sqrt(Math.abs(v - p)) * 308, 500, 1700),
    };
    demand();
  };
  const go = (name: string, instant = false) => {
    if (isScene(name)) to(STOPS[name], instant);
  };
  const inspection: Debug = { go, getState: state };
  if (win.__PORTFOLIO_TEST__)
    inspection.seek = (v) => (typeof v === 'string' ? go(v, true) : to(clamp(v) * END, true));
  win.__CONTINUUM__ = inspection;
  rail.request = demand;
  rail.to = to;
  const ctrl = new AbortController(),
    signal = ctrl.signal;
  const point = (e: PointerEvent) => {
    const touch = e.pointerType === 'touch';
    if (touch && (e.type !== 'pointerdown' || !(e.target as Element)?.closest?.('.focus-plane')))
      return;
    if (screen.current.reduced || p < 0.03 || !ready()) return;
    mx = clamp(e.clientX / w) * 2 - 1;
    my = clamp(e.clientY / h) * 2 - 1;
    demand();
  };
  const pause = () => {
    cancel();
    cancelAnimationFrame(raf);
    raf = 0;
    previous = 0;
  };
  const visibility = () => {
    if (!ready()) pause();
    else refresh();
  };
  win.addEventListener('pointerdown', point, { signal, passive: true });
  win.addEventListener('pointermove', point, { signal, passive: true });
  document.documentElement.addEventListener(
    'pointerleave',
    () => {
      mx = my = 0;
      demand();
    },
    { signal },
  );
  win.addEventListener('scroll', onScroll, { signal, passive: true });
  for (const event of ['wheel', 'touchstart', 'pointerdown'])
    win.addEventListener(event, cancel, { signal, passive: true, capture: true });
  win.addEventListener(
    'keydown',
    (e) => {
      if (['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageUp', 'PageDown', ' '].includes(e.key))
        cancel();
    },
    { signal, capture: true },
  );
  win.addEventListener('pause-scroll', pause, { signal });
  for (const event of [
    'resize',
    'intro-complete',
    'portfolio-space-change',
    'continuum-refresh',
    'resume-scroll',
  ])
    win.addEventListener(event, visibility, { signal });
  document.addEventListener('visibilitychange', visibility, { signal });
  const resize = new ResizeObserver(refresh);
  resize.observe(run);
  resize.observe(host);
  dispatch(performance.now(), true);
  return () => {
    stopped = true;
    pause();
    resize.disconnect();
    ctrl.abort();
    delete win.__CONTINUUM__;
    rail.request = () => {};
    rail.to = () => {};
    hero.inert = false;
    hero.style.removeProperty('opacity');
    hero.style.removeProperty('visibility');
    hero.style.removeProperty('transform');
  };
}
