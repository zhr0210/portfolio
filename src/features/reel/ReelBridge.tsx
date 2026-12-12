import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { aperture, settleTarget } from './transition';
import { siteConfig } from '../../config/site';
import Icon from '../../components/Icon.jsx';
import './bridge.css';

type Phase = 'gallery' | 'crossing' | 'film';
type Reel = InstanceType<(typeof import('./video-reel.js'))['VideoReel']>;

export function useFilmScroll(active: boolean, blocked: boolean, reduced: boolean) {
  const track = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('gallery');
  const amount = useRef(0);
  const intent = useRef<boolean | null>(null);
  const go = useCallback(
    (film: boolean) => {
      const el = track.current;
      if (!el || !active || blocked) return;
      const top = film ? Math.max(0, el.offsetHeight - innerHeight) : 0;
      intent.current = film;
      window.scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' });
    },
    [active, blocked, reduced],
  );
  useLayoutEffect(() => {
    const el = track.current;
    if (!el || !active) {
      for (const key of Object.keys(aperture(0)))
        el?.querySelector<HTMLElement>('.works-stage')?.style.removeProperty('--film-' + key);
      amount.current = 0;
      setPhase('gallery');
      return;
    }
    const stage = el.querySelector<HTMLElement>('.works-stage')!;
    let raf = 0,
      timer = 0,
      last = 0,
      direction = 1,
      destination = 0;
    let state: Phase | undefined;
    const render = (now: number) => {
      raf = 0;
      if (document.hidden) return;
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      const gap = destination - amount.current;
      const value =
        reduced || Math.abs(gap) < 0.001
          ? destination
          : amount.current + gap * (1 - Math.exp(-dt / siteConfig.motion.filmDamping));
      amount.current = value;
      const frame = aperture(value, reduced);
      for (const [k, v] of Object.entries(frame)) stage.style.setProperty('--film-' + k, String(v));
      document.body.style.setProperty('--film-ui', String(Math.max(0, 1 - value * 4)));
      const next: Phase = value === 0 ? 'gallery' : value === 1 ? 'film' : 'crossing';
      if (next !== state) {
        state = next;
        setPhase(next);
        if (next === 'gallery') delete document.body.dataset.film;
        else document.body.dataset.film = next;
      }
      if (value !== destination) raf = requestAnimationFrame(render);
      else last = 0;
    };
    const update = () => {
      const span = el.offsetHeight - innerHeight;
      const next = span > 0 && !blocked ? Math.min(1, Math.max(0, window.scrollY / span)) : 0;
      if (next !== destination) direction = Math.sign(next - destination);
      destination = next;
      if (!raf) raf = requestAnimationFrame(render);
      clearTimeout(timer);
      if (intent.current !== null && next === Number(intent.current)) intent.current = null;
      if (next > 0 && next < 1 && !blocked)
        timer = window.setTimeout(() => {
          if (!document.body.dataset.spaceSwitching && !document.hidden)
            go(intent.current ?? !!settleTarget(destination, direction));
        }, 160);
    };
    const resize = () => {
      if (state === 'film')
        window.scrollTo({ top: el.offsetHeight - innerHeight, behavior: 'instant' });
      update();
    };
    const freeze = () => {
      if (!document.hidden) update();
      else {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
        raf = last = 0;
      }
    };

    const keys = (e: KeyboardEvent) => {
      if (
        blocked ||
        e.defaultPrevented ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        document.body.dataset.spaceSwitching
      )
        return;
      if (state === 'gallery' && e.key === 'PageDown') {
        e.preventDefault();
        go(true);
      }
      if (
        (state === 'crossing' || (state === 'film' && !el.querySelector('.video-reel'))) &&
        e.key === 'Escape'
      ) {
        e.preventDefault();
        go(false);
      }
    };
    const interrupt = () => {
      intent.current = null;
    };
    window.addEventListener('wheel', interrupt, { passive: true });
    window.addEventListener('touchstart', interrupt, { passive: true });
    window.addEventListener('keydown', keys);
    window.addEventListener('scroll', update, { passive: true });

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', freeze);
    update();
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      intent.current = null;
      window.removeEventListener('wheel', interrupt);
      window.removeEventListener('touchstart', interrupt);
      window.removeEventListener('keydown', keys);
      window.removeEventListener('scroll', update);

      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', freeze);
      delete document.body.dataset.film;
      document.body.style.removeProperty('--film-ui');
    };
  }, [active, blocked, reduced, go]);
  return { track, phase, go };
}

export function ReelBridge({
  phase,
  go,
  origin,
}: {
  phase: Phase;
  go: (film: boolean) => void;
  origin: RefObject<HTMLCanvasElement | null>;
}) {
  const host = useRef<HTMLDivElement>(null);
  const reel = useRef<Reel | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const entering = phase !== 'gallery';
  const active = phase === 'film';
  const back = useCallback(() => go(false), [go]);
  useEffect(() => {
    if (!entering) return;
    let cancelled = false;
    const el = host.current!;
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([import('./video-reel.js'), import('./video-reel.css')])
      .then(([{ VideoReel }]) => {
        if (cancelled) return;
        const instance = new VideoReel(el, { standalone: false, returnUrl: '#works' });
        reel.current = instance;
        const root: HTMLElement = instance.root;
        const menuReturn = root.querySelector<HTMLAnchorElement>('.reel-return')!;
        menuReturn.textContent = '返回作品全景 ↑';
        menuReturn.addEventListener(
          'click',
          (e) => {
            e.preventDefault();
            back();
          },
          { signal },
        );
        const atStart = () =>
          instance.position < 0.004 && instance.target < 0.004 && !instance.snap;
        // Embedded wheel events bubble to the native scroll track at frame zero.
        // Touch here is captured by the film player, so a downward pull needs an explicit exit.
        let y: number | null = null;
        root.addEventListener(
          'pointerdown',
          (e: PointerEvent) => {
            y =
              atStart() && !(e.target as Element).closest('.reel-header,.reel-info')
                ? e.clientY
                : null;
          },
          { signal },
        );
        root.addEventListener(
          'pointermove',
          (e: PointerEvent) => {
            if (y !== null && e.clientY - y > 54 && atStart()) {
              y = null;
              back();
            }
          },
          { signal },
        );
        const end = () => {
          y = null;
        };
        root.addEventListener('pointerup', end, { signal });
        root.addEventListener('pointercancel', end, { signal });
        window.addEventListener(
          'keydown',
          (e) => {
            if (
              !instance.active ||
              !instance.menu.hidden ||
              !root.querySelector<HTMLElement>('.reel-info')!.hidden
            )
              return;
            if (
              e.key === 'Escape' ||
              (atStart() && ['Home', 'ArrowUp', 'PageUp'].includes(e.key))
            ) {
              e.preventDefault();
              e.stopPropagation();
              back();
            }
          },
          { capture: true, signal },
        );
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
      controller.abort();
      if (origin.current?.closest('[inert]') === null)
        origin.current?.focus({ preventScroll: true });
      reel.current?.destroy();
      reel.current = null;
      setReady(false);
      setError(false);
    };
  }, [entering, back, origin]);
  useEffect(() => {
    if (!ready || !reel.current) return;
    const player = reel.current;
    player.setActive(active);
    if (active) player.root.focus({ preventScroll: true });
  }, [active, ready]);
  return (
    <>
      <button
        className="film-entry"
        inert={entering}
        onClick={() => go(true)}
        aria-label="向下滚动，进入滚动影像测试版"
      >
        <span>
          滚动影像 <sup>β</sup>
        </span>
        <Icon name="down" size={16} />
      </button>
      {entering && (
        <div className="film-aperture" inert={!active}>
          <div className="film-zoom">
            {!ready && (
              <div className="film-load" role="status">
                {error ? '暂时无法载入影像，请返回全景后重试' : '正在准备影像…'}
              </div>
            )}
            <div className="film-host" ref={host} />
            <button className="film-exit" onClick={back}>
              <Icon name="arrow" size={17} />
              <span>作品全景</span>
              <small>滚动影像 β</small>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
