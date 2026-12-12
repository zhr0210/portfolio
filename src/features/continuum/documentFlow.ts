import {
  SCENES,
  chapterFor,
  clamp,
  isScene,
  reveal,
  sceneAt,
  smooth,
  type Anchor,
} from './timeline';

type Settings = { space: string; reduced: boolean };
type Inspection = {
  getState: () => Record<string, unknown>;
  go: (id: string) => void;
  seek?: (v: number | string) => void;
};
type Suite = Window & {
  __CONTINUUM__?: Inspection;
  __PORTFOLIO_TEST__?: boolean;
  __INTRO_ACTIVE__?: boolean;
};

export function watchDocument(root: HTMLElement, settings: { current: Settings }) {
  const win = window as Suite;
  const hero = document.getElementById('global-canvas')!;
  let anchors: Anchor[] = [],
    span = 1,
    raf = 0,
    resize = true;
  let previous = '';
  const dock = document.querySelector<HTMLElement>('.space-dock-wrap')!;
  const clearance = Array.from(
    root.querySelectorAll<HTMLElement>(
      '.edit-console,.reverse-cut,.print-title,.toggle-print,.garden-route,.mix-reset,.mix-grip,.stem-grade,.stem-level,.mix-result,.mix-foot,.dissection-bottom,.cloud-range,.edition-name,.edition-pages,.closing-directions,.closing-hint,.passage-voice button',
    ),
  );
  const blocks = Array.from(root.querySelectorAll<HTMLElement>('[data-flow]'));
  let metrics: { node: HTMLElement; top: number; height: number }[] = [];
  const measure = () => {
    if (settings.current.space !== 'about' || !root.offsetHeight) return;
    const top = (el: Element) => scrollY + el.getBoundingClientRect().top;
    anchors = SCENES.map((name) => ({
      name,
      top: name === 'hero' ? 0 : top(document.getElementById('scene-' + name)!),
    }));
    metrics = blocks.map((node) => ({ node, top: top(node), height: node.offsetHeight }));
    span = Math.max(1, root.offsetHeight + top(root) - innerHeight);
    resize = false;
  };
  const state = () => {
    const scene = sceneAt(anchors, scrollY, innerHeight);
    return { scene, chapter: chapterFor(scene), span, progress: clamp(scrollY / span) };
  };
  const draw = () => {
    raf = 0;
    if (document.hidden || settings.current.space !== 'about') return;
    if (resize) measure();
    const reduced = settings.current.reduced;
    const h = innerHeight,
      at = scrollY;
    const foot = h - dock.offsetHeight - parseFloat(getComputedStyle(dock).bottom);
    const half = dock.offsetWidth / 2;
    const clear =
      at > h * 0.55 &&
      clearance.some((control) => {
        const rect = control.getBoundingClientRect();
        return (
          rect.bottom > foot - 5 &&
          rect.top < h - 8 &&
          rect.right > innerWidth / 2 - half - 6 &&
          rect.left < innerWidth / 2 + half + 6
        );
      });
    document.body.toggleAttribute('data-clear-dock', clear);
    const heroProgress = clamp(at / h);
    const fade = reduced ? 0 : smooth(0, 1, heroProgress);
    hero.style.opacity = String(1 - 0.84 * fade);
    hero.style.transform = fade
      ? 'translate3d(0,' + -h * 0.12 * fade + 'px,0) scale(' + (1 - 0.08 * fade) + ')'
      : 'none';
    hero.style.visibility = heroProgress >= 1 ? 'hidden' : 'visible';
    hero.inert = heroProgress >= 0.99;

    const paperAt = (y: number) =>
      metrics.some(
        ({ node, top, height }) => node.hasAttribute('data-paper') && y >= top && y < top + height,
      );
    document.body.toggleAttribute('data-paper-nav', paperAt(at + Math.min(48, h * 0.08)));
    document.body.toggleAttribute('data-paper-dock', paperAt(at + h - 46));
    const { chapter, scene } = state();
    if (scene !== previous) {
      previous = scene;
      document.body.dataset.atHero = String(chapter === 'hero');
      win.dispatchEvent(new Event('continuum-progress'));
    }
    for (const { node, top, height } of metrics) {
      const offset = top - at;
      if (offset > h * 1.55 || offset + height < -0.55 * h) continue;
      const { view, enter, travel } = reveal(offset, height, h);
      node.style.setProperty('--pass', String(reduced ? 0.5 : view));
      node.style.setProperty('--arrive', String(reduced ? 1 : smooth(0.08, 0.95, enter)));
      node.style.setProperty('--travel', String(reduced ? 0.5 : travel));
      if (node.hasAttribute('data-sample')) {
        node.dispatchEvent(new CustomEvent('scroll-sample', { detail: { view, travel, enter } }));
      }
    }
  };
  const request = () => {
    if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
  };
  const refresh = () => {
    resize = true;
    request();
  };
  const scroll = (v: number, instant: boolean) =>
    scrollTo({ top: v, behavior: instant || settings.current.reduced ? 'instant' : 'smooth' });
  const landing = (section: HTMLElement) => {
    const focus = Number(section.dataset.landing);
    const stage = section.firstElementChild;
    // Short screens and reduced-motion mode use a normal section. Start at its heading.
    if (!focus || !stage || getComputedStyle(stage).position !== 'sticky') return 0;
    return Math.max(0, section.clientHeight - stage.clientHeight) * focus;
  };
  const go = (name: string, instant = false) => {
    if (!isScene(name) || win.__INTRO_ACTIVE__) return;
    measure();
    const target = anchors.find((a) => a.name === name);
    if (target) {
      const section = document.getElementById('scene-' + name)!;
      scroll(target.top + landing(section), instant);
    }
  };
  const inspection: Inspection = { getState: state, go };
  if (win.__PORTFOLIO_TEST__)
    inspection.seek = (v) => {
      if (typeof v === 'string') go(v, true);
      else scroll(clamp(v) * span, true);
      draw();
    };
  win.__CONTINUUM__ = inspection;
  const observer = new ResizeObserver(refresh);
  observer.observe(root);
  for (const node of blocks) observer.observe(node);
  const control = new AbortController();
  const signal = control.signal;
  win.addEventListener('scroll', request, { passive: true, signal });
  for (const event of ['resize', 'intro-complete', 'portfolio-space-change', 'continuum-refresh'])
    win.addEventListener(event, refresh, { signal });
  document.addEventListener('visibilitychange', refresh, { signal });
  draw();
  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    control.abort();
    document.body.removeAttribute('data-clear-dock');
    document.body.removeAttribute('data-paper-nav');
    document.body.removeAttribute('data-paper-dock');
    delete win.__CONTINUUM__;
  };
}
