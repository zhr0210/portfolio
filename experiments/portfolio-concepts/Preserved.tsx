import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Opening from '../../src/components/Opening.jsx';
import Hero from '../../src/components/Hero.jsx';
import { useGallery } from '../../src/hooks/useGallery';
import { categories, projects, frames } from '../../src/data/projects.js';
import { Arrow, num, type WorkProps } from './common';

export function Home({ go, reduced }: { go: () => void; reduced: boolean }) {
  const start = useRef(0);
  const [replaying, replay] = useState(false);
  useLayoutEffect(() => {
    if (!replaying) return;
    // The original opening clears its lighting on completion. A replay can also be interrupted.
    return () => {
      for (const key of [
        'bio',
        'portrait',
        'light',
        'nav',
        'marquee',
        'world-top',
        'world-bottom',
      ]) {
        document.body.style.removeProperty('--intro-' + key);
      }
      document
        .querySelectorAll<HTMLElement>('.world-line')
        .forEach((line) => line.style.removeProperty('filter'));
    };
  }, [replaying]);
  useEffect(() => {
    const enter = () => go();
    const done = () => replay(false);
    window.addEventListener('intro-complete', done);
    window.addEventListener('sequence-navigate', enter);
    return () => {
      window.removeEventListener('sequence-navigate', enter);
      window.removeEventListener('intro-complete', done);
    };
  }, [go]);
  return (
    <div
      id="global-canvas"
      className="global-canvas about-hero-stage"
      onTouchStart={(e) => {
        start.current = e.touches[0].clientY;
      }}
      onTouchEnd={(e) => {
        if (start.current - e.changedTouches[0].clientY > 58) go();
      }}
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== 'mouse') return;
        e.currentTarget.style.setProperty('--key-x', (e.clientX / innerWidth - 0.5) * 8 + 'vw');
        e.currentTarget.style.setProperty('--key-y', (e.clientY / innerHeight - 0.5) * 7 + 'dvh');
      }}
    >
      <div className="world-typography" aria-hidden>
        <div className="world-line world-line-top">
          <span>EDITORIAL VANGUARD · VISUAL DESIGN · EDITORIAL VANGUARD · VISUAL DESIGN · </span>
        </div>
        <div className="world-line world-line-bottom">
          <span>DIGITAL ARCHIVE · PHOTOGRAPHY · DIGITAL ARCHIVE · PHOTOGRAPHY · </span>
        </div>
      </div>
      <div id="hero-light-orb" aria-hidden />
      <Hero />
      {replaying && <Opening reduced={reduced} />}
      <button className="replay-key" onClick={() => replay((v) => !v)}>
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M3 11a9 9 0 1 1 1.8 6M3 5v6h6" />
        </svg>
        {replaying ? '结束开场' : '重播开场'}
      </button>
    </div>
  );
}

export function Lens({
  open,
  locked,
  reduced,
  back,
}: Pick<WorkProps, 'open' | 'reduced'> & { locked: boolean; back: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [filter, choose] = useState(categories[0]);
  const frameIds = useMemo(
    () =>
      frames
        .filter((f) => filter === categories[0] || projects[f.projectId - 1].category === filter)
        .map((f) => f.id),
    [filter],
  );
  const engine = useGallery(canvas, {
    enabled: !locked && !error,
    locked,
    frameIds,
    onReady: () => setReady(true),
    onError: () => setError(true),
    onOpen: ({ project, frame }) => open(project.id - 1, frame.offset),
  });
  useEffect(() => {
    if (!ready || error) return;
    const start = performance.now();
    let raf = 0;
    function reveal(now: number) {
      const gallery = engine.current;
      if (!gallery || document.hidden) return;
      const p = reduced ? 1 : Math.min(1, (now - start) / 825);
      gallery.state = {
        ...gallery.state,
        boot: p,
        grid: p,
        stars: 0,
        visible: true,
        interactive: p > 0.82,
        reduced,
      };
      gallery.dirty = true;
      gallery.request();
      if (p < 1) raf = requestAnimationFrame(reveal);
    }
    const wake = () => {
      cancelAnimationFrame(raf);
      reveal(performance.now());
    };
    wake();
    document.addEventListener('visibilitychange', wake);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [engine, ready, error, reduced]);
  return (
    <section id="scene-works" className="panorama-scene" aria-label="全景预览">
      <canvas
        ref={canvas}
        className="panorama-canvas"
        tabIndex={0}
        role="img"
        aria-label="拖动浏览，点击切片看原作。方向键移动，回车进入。"
      />
      <div className="panorama-vignette" aria-hidden />
      {error ? (
        <button className="waiting" onClick={back}>
          暂时无法载入全景，返回作品选集 ↗
        </button>
      ) : (
        !ready && (
          <div className="waiting" role="status">
            正在准备全景…
          </div>
        )
      )}
      {!error && (
        <div className="lens-bar">
          <button className="back-work" onClick={back}>
            <Arrow angle={180} /> 选集
          </button>
          <div className="filters" aria-label="按分类筛选">
            {categories.map((c, i) => (
              <button key={c} aria-pressed={filter === c} onClick={() => choose(c)}>
                {i === 0 ? '全部' : c}
                <sup>
                  {num(i === 0 ? projects.length : projects.filter((p) => p.category === c).length)}
                </sup>
              </button>
            ))}
          </div>
          <span>拖动浏览 · 点开原作</span>
        </div>
      )}
    </section>
  );
}
