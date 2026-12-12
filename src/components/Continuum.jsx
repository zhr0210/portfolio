import React from 'react';
import { CLOCK, chapterAt, sceneFrame, clamp, pageStyle } from '../features/continuum/timeline';
import { Story } from '../features/continuum/Story';
function Continuum({ space, reduced, onContact, onResume }) {
  const [p, setP] = React.useState(0);
  const refs = React.useRef({
    space,
    reduced,
  });
  refs.current = {
    space,
    reduced,
  };
  React.useLayoutEffect(() => {
    const run = document.getElementById('about-hero-run'),
      hero = document.getElementById('global-canvas');
    let alive = true,
      raf = 0,
      last = 0,
      value = 0,
      target = 0;
    const span = () => Math.max(1, run.offsetHeight - innerHeight);
    function apply(v) {
      const { opacity, current, shift } = sceneFrame('hero', v, refs.current.reduced);
      setP(v);
      // Original hero geometry and persistent SVG remain unchanged; only the whole camera layer exits.
      Object.assign(hero.style, pageStyle(shift));
      hero.style.visibility = opacity > 0.0001 ? 'visible' : 'hidden';
      hero.inert = !current;
      document.body.dataset.atHero = String(current);
      run.dataset.playhead = v.toFixed(6);
      window.dispatchEvent(
        new CustomEvent('continuum-progress', {
          detail: {
            progress: v,
          },
        }),
      );
    }
    function frame(now) {
      raf = 0;
      if (!alive || document.hidden || refs.current.space !== 'about') return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      target = window.__INTRO_ACTIVE__ ? 0 : clamp(scrollY / span());
      const gap = target - value;
      value = refs.current.reduced
        ? target
        : Math.abs(gap) < 0.000015
          ? target
          : value + gap * (1 - Math.exp(-dt / 0.085));
      apply(value);
      if (Math.abs(target - value) > 0.000015) request();
    }
    function request() {
      if (!raf && alive) raf = requestAnimationFrame(frame);
    }
    function resize() {
      request();
    }
    const visibility = () => {
      last = performance.now();
      if (!document.hidden) request();
    };
    window.addEventListener('scroll', request, {
      passive: true,
    });
    window.addEventListener('resize', resize);
    window.addEventListener('continuum-refresh', request);
    window.addEventListener('portfolio-space-change', request);
    window.addEventListener('intro-complete', request);
    document.addEventListener('visibilitychange', visibility);
    const observer = new ResizeObserver(request);
    observer.observe(run);
    apply(0);
    request();
    const inspection = {
      getState: () => ({
        progress: value,
        target,
        span: span(),
        chapter: chapterAt(value),
      }),
      go: (id) => {
        const v = CLOCK[id];
        if (Object.hasOwn(CLOCK, id) && v !== undefined && !window.__INTRO_ACTIVE__)
          scrollTo({
            top: v * span(),
            behavior: refs.current.reduced ? 'instant' : 'smooth',
          });
      },
    };
    if (window.__PORTFOLIO_TEST__)
      inspection.seek = (v) => {
        value = target = clamp(v);
        scrollTo({
          top: value * span(),
          behavior: 'instant',
        });
        apply(value);
      };
    window.__CONTINUUM__ = inspection;
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', resize);
      window.removeEventListener('continuum-refresh', request);
      window.removeEventListener('portfolio-space-change', request);
      window.removeEventListener('intro-complete', request);
      document.removeEventListener('visibilitychange', visibility);
      delete window.__CONTINUUM__;
    };
  }, []);
  React.useEffect(() => {
    if (space === 'about') window.dispatchEvent(new Event('continuum-refresh'));
  }, [space, reduced]);
  const work = (id) =>
    window.dispatchEvent(
      new CustomEvent('show-work-category', {
        detail: {
          projectId: id,
        },
      }),
    );
  return (
    <div className={'ct-host'}>
      <Story
        progress={p}
        reduced={reduced}
        active={space === 'about'}
        onWork={work}
        onContact={onContact}
        onResume={onResume}
      />
    </div>
  );
}
export default Continuum;
