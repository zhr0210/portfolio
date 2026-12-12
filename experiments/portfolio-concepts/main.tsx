import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { projects } from '../../src/data/projects.js';
import { asset } from '../../src/lib/assets.js';
import { applySiteConfig } from '../../src/config/site';
import '../../src/legacy.css';
import '../../src/dual-space.css';
import '../../src/continuum.css';
import './main.css';
import {
  directions,
  variants,
  entries,
  scenes,
  Arrow,
  Mark,
  wrap,
  useReducedMotion,
  num,
  type Scene,
  type Variant,
} from './common';
import { Folio, Take, Orbit } from './Work';
import { Home, Lens } from './Preserved';
import { About, Reader } from './Reading';

const Film = lazy(() =>
  import('./Film').catch(() => ({
    default: ({ back }: { back: () => void }) => (
      <button className="waiting" onClick={back}>
        影像资源暂时无法载入，返回精选作品 ↗
      </button>
    ),
  })),
);
const views = { A: Folio, B: Take, C: Orbit };
const initial = new URLSearchParams(location.search);
const option = initial.get('variant') as Variant;
const start = initial.get('scene') as Scene;
const variantStart = variants.includes(option) ? option : 'A';
const number = Number(initial.get('work')) - 1;
const initialWork = projects[number] ? number : { A: 4, B: 2, C: 3 }[variantStart];
const words = {
  hero: 'Introduction',
  work: 'Selected works',
  panorama: 'Panorama',
  reel: 'Motion studies',
  about: 'Profile',
};

function App() {
  const [variant, setVariant] = useState<Variant>(variantStart);
  const [scene, setScene] = useState<Scene>(entries.includes(start) ? start : 'work');
  const [index, select] = useState(initialWork);
  const [menu, setMenu] = useState(false);
  const [reading, setReading] = useState<{ index: number; offset: number } | null>(null);
  const [clean, setClean] = useState(initial.has('clean'));
  const reduced = useReducedMotion();
  const View = views[variant];
  const blocked = !!reading || menu;
  const open = useCallback((index: number, offset = 0) => setReading({ index, offset }), []);
  const go = useCallback((to: Scene) => {
    setScene(to);
    setMenu(false);
  }, []);
  const switchTo = useCallback((delta: number) => {
    setVariant((v) => variants[wrap(variants.indexOf(v) + delta, variants.length)]);
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    params.set('variant', variant);
    params.set('scene', scene);
    params.set('work', String(index + 1));
    document.title = directions[variant] + ' · ' + scenes[scene] + ' — Kilian Zhou';
    try {
      history.replaceState(null, '', '?' + params);
    } catch {
      /* Sandboxed previews may be read-only. */
    }
  }, [variant, scene, index]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        blocked ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable],canvas')
      )
        return;
      if (scene === 'work' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        switchTo(e.key === 'ArrowLeft' ? -1 : 1);
      } else if (scene === 'work' && e.key.toLowerCase() === 'h') setClean((v) => !v);
      else if (
        e.key === 'Escape' &&
        scene !== 'work' &&
        !document.querySelector('.reel-menu:not([hidden]),.reel-info:not([hidden])')
      )
        go('work');
      else if (scene === 'work' && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        select((i) => wrap(i + (e.key === 'ArrowUp' ? -1 : 1)));
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [blocked, switchTo, scene, go]);
  useEffect(() => {
    if (blocked || !['hero', 'work'].includes(scene)) return;
    let delta = 0,
      last = 0,
      consumed = false;
    function wheel(e: WheelEvent) {
      const list = e.target instanceof Element && e.target.closest('.folio');
      if (e.ctrlKey || (list && list.scrollHeight > list.clientHeight + 1)) return;
      const now = performance.now();
      if (now - last > 160) {
        delta = 0;
        consumed = false;
      }
      last = now;
      if (consumed) return;
      delta += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) < 38) return;
      if (scene === 'hero' && delta > 0) go('work');
      const direction = Math.sign(delta);
      if (scene === 'work') select((i) => wrap(i + direction));
      consumed = true;
    }
    window.addEventListener('wheel', wheel, { passive: true });
    return () => window.removeEventListener('wheel', wheel);
  }, [blocked, scene, go]);

  return (
    <div
      className={
        'concept portfolio-app flow-edition dual-edition continuum-edition' +
        (reduced ? ' reduce-motion' : '')
      }
      data-variant={variant}
      data-scene={scene}
    >
      <div inert={blocked} className="concept-surface">
        <header className="mast">
          <button
            className="wordmark"
            aria-label="Kilian Zhou，返回首页"
            onClick={() => go('hero')}
          >
            <Mark size={28} />
            <span>Kilian Zhou</span>
          </button>
          <nav aria-label="作品浏览">
            {(['work', 'panorama', 'reel'] as const).map((k) => (
              <button key={k} aria-current={scene === k ? 'page' : undefined} onClick={() => go(k)}>
                {scenes[k]}
                {k === 'reel' && <sup aria-label="测试版">β</sup>}
              </button>
            ))}
          </nav>
          <button
            className="menu-key"
            aria-label="菜单"
            aria-haspopup="dialog"
            onClick={() => setMenu(true)}
          >
            <span>MENU</span>
            <i />
          </button>
        </header>
        <main className="stage" key={scene}>
          {scene === 'work' && <View index={index} select={select} open={open} reduced={reduced} />}
          {scene === 'hero' && <Home go={() => go('work')} reduced={reduced} />}
          {scene === 'panorama' && (
            <Lens locked={blocked} open={open} reduced={reduced} back={() => go('work')} />
          )}
          {scene === 'reel' && (
            <Suspense fallback={<div className="waiting">正在准备影像…</div>}>
              <Film active={!blocked} back={() => go('work')} />
            </Suspense>
          )}
          {scene === 'about' && <About open={open} film={() => go('reel')} />}
        </main>
        {scene === 'work' && (
          <div className="sr-only" role="status">
            {projects[index].title}
          </div>
        )}
        {scene === 'work' && (
          <div
            className={'switcher' + (clean ? ' quiet' : '')}
            role="group"
            aria-label="切换设计方案"
          >
            {!clean && (
              <button aria-label="上一版" onClick={() => switchTo(-1)}>
                <Arrow size={16} angle={180} />
              </button>
            )}
            <button
              className="current-direction"
              title="按 H 收起或展开选稿栏"
              aria-label={clean ? '展开选稿栏' : '收起选稿栏'}
              onClick={() => setClean((v) => !v)}
            >
              <b>{variant}</b>
              {!clean && directions[variant]}
            </button>
            {!clean && (
              <button aria-label="下一版" onClick={() => switchTo(1)}>
                <Arrow size={16} />
              </button>
            )}
          </div>
        )}
      </div>
      {menu && <Menu scene={scene} go={go} close={() => setMenu(false)} />}
      {reading && (
        <Reader
          variant={variant}
          key={reading.index}
          {...reading}
          change={open}
          close={() => setReading(null)}
        />
      )}
    </div>
  );
}

function Menu({
  scene,
  go,
  close,
}: {
  scene: Scene;
  go: (next: Scene) => void;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<Scene>(scene);
  const covers = {
    hero: 'optimized/project-2.webp',
    work: 'panorama/05-01.webp',
    panorama: 'panorama/04-02.webp',
    reel: 'about-crops/corridor.webp',
    about: 'optimized/portrait-light.webp',
  };
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className="sheet-menu" aria-label="菜单" onCancel={close}>
      <button className="close-key" onClick={close}>
        关闭 <span>×</span>
      </button>
      <aside>
        <img key={preview} src={asset('/images/' + covers[preview])} alt="" />
        <p className="micro">Kilian Zhou &nbsp; / &nbsp; {words[preview]}</p>
      </aside>
      <nav>
        {entries.map((k, i) => (
          <button
            key={k}
            onClick={() => go(k)}
            onFocus={() => setPreview(k)}
            onPointerEnter={() => setPreview(k)}
            aria-current={scene === k ? 'page' : undefined}
          >
            <span className="micro">{num(i + 1)}</span>
            <b>
              {scenes[k]}
              {k === 'reel' && <sup>β</sup>}
            </b>
            <span className="micro">{words[k]}</span>
            <Arrow angle={-45} />
          </button>
        ))}
      </nav>
    </dialog>
  );
}

applySiteConfig();
createRoot(document.getElementById('root')!).render(<App />);
