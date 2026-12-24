import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import { siteConfig } from '../../config/site';
import { asset } from '../../lib/assets.js';
import { useModal } from '../../lib/useModal';
import Icon from '../../components/Icon.jsx';
import type { projects } from '../../data/projects.js';
import { dialRatio, frameWindow, splitTitle } from './map';
import './reader.css';

type Work = (typeof projects)[number];
type Props = {
  work: Work;
  works: Work[];
  offset?: number;
  from?: DOMRect | null;
  reduced: boolean;
  onWork: (work: Work) => void;
  onClose: () => void;
};

const R = 60;
/** 长图阅读器。右侧是这卷长图剩下的部分：读得越多，卷得越小；沿外圈拖动可以快进。 */
export default function WorkReader({
  work,
  works,
  offset = 0,
  from,
  reduced,
  onWork,
  onClose,
}: Props) {
  const { ref, close, leaving } = useModal(onClose, 380, reduced);
  const figure = useRef<HTMLElement>(null);
  const roll = useRef<HTMLDivElement>(null);
  const at = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const opened = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const start = useRef(offset);
  const origin = useRef(from);
  const index = Math.max(
    0,
    works.findIndex((w) => w.id === work.id),
  );
  const next = works[(index + 1) % works.length],
    previous = works[(index - 1 + works.length) % works.length];

  const sync = useCallback(() => {
    const box = ref.current,
      pic = figure.current,
      dial = roll.current;
    if (!box || !pic || !dial) return;
    const v = frameWindow(box.scrollTop, box.clientHeight, pic.offsetTop, pic.offsetHeight);
    // 进度按「能滚到的范围」算，读到最后一屏时正好走满一圈。
    const span = Math.max(1, pic.offsetHeight - box.clientHeight),
      done = Math.min(1, Math.max(0, (box.scrollTop - pic.offsetTop) / span));
    at.current = done;
    dial.style.setProperty('--at', done.toFixed(4));
    dial.setAttribute('aria-valuenow', String(Math.round(done * 100)));
    box.style.setProperty('--end', v.end.toFixed(3));
  }, [ref]);
  const seek = useCallback(
    (ratio: number) => {
      const box = ref.current!,
        pic = figure.current!;
      box.scrollTo({
        top: pic.offsetTop + ratio * Math.max(0, pic.offsetHeight - box.clientHeight),
        behavior: 'instant',
      });
    },
    [ref],
  );

  const calm = useRef(reduced);
  calm.current = reduced;
  // 从墙上或全景里的位置长成正文；换作品时把焦点交给新标题。
  useLayoutEffect(() => {
    const el = figure.current!,
      box = ref.current!;
    setLoaded(false);
    setFailed(false);
    setPlaying(false);
    if (opened.current) heading.current!.focus({ preventScroll: true });
    opened.current = true;
    box.scrollTop = start.current ? el.offsetTop + start.current * el.offsetHeight : 0;
    start.current = 0;
    sync();
    const at = origin.current;
    origin.current = null;
    if (calm.current) return;
    const r = el.getBoundingClientRect();
    const key = at
      ? {
          transform: `translate(${at.x - r.x}px,${at.y - Math.max(r.y, 0)}px) scale(${at.width / r.width})`,
        }
      : { transform: 'translateY(14vh)', opacity: 0 };
    const grow = el.animate(
      [
        { transformOrigin: '0 0', ...key },
        { transformOrigin: '0 0', transform: 'none' },
      ],
      {
        duration: 760,
        easing: 'cubic-bezier(.16,.84,.24,1)',
      },
    );
    return () => grow.cancel();
  }, [work.id, ref, sync]);

  useEffect(() => {
    const box = ref.current!;
    box.addEventListener('scroll', sync, { passive: true });
    const size = new ResizeObserver(sync);
    size.observe(box);
    size.observe(figure.current!);
    return () => {
      box.removeEventListener('scroll', sync);
      size.disconnect();
    };
  }, [ref, sync]);
  useEffect(() => {
    if (!playing) return;
    const box = ref.current!;
    let raf = 0,
      last = 0,
      at = box.scrollTop;
    const stop = () => setPlaying(false);
    // 点按钮本身由按钮切换，不算接手。
    const takeover = (e: Event) => {
      if (!(e.target as Element).closest('.reader-play')) stop();
    };
    const keys = (e: KeyboardEvent) => {
      if (
        /^(Arrow(Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key) ||
        (e.key === ' ' && !(e.target as Element).closest('button'))
      )
        stop();
    };
    const step = (now: number) => {
      // 位置被别的操作改动过，说明读者接手了。
      if (Math.abs(box.scrollTop - at) > 3) return stop();
      at += last ? (Math.min(64, now - last) / 1000) * siteConfig.reader.speed : 0;
      last = now;
      box.scrollTop = at;
      if (at >= box.scrollHeight - box.clientHeight - 1) stop();
      else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    for (const type of ['wheel', 'touchstart'])
      box.addEventListener(type, takeover, { passive: true });
    box.addEventListener('keydown', keys);
    return () => {
      cancelAnimationFrame(raf);
      box.removeEventListener('keydown', keys);
      for (const type of ['wheel', 'touchstart']) box.removeEventListener(type, takeover);
    };
  }, [playing, ref]);

  const ratio = work.width / work.height;
  return createPortal(
    <dialog
      ref={ref}
      className={'reader' + (leaving ? ' is-leaving' : '')}
      aria-labelledby="reader-title"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.target === roll.current) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          onWork(e.key === 'ArrowRight' ? next : previous);
        }
      }}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="reader-tint" aria-hidden key={'tint' + work.id}>
        <img src={asset(work.cover)} alt="" />
      </div>
      <header className="reader-bar">
        <button className="sheet-close" aria-label="关闭作品" onClick={close}>
          <Icon name="close" size={26} />
        </button>
      </header>
      <div className="reader-side" key={work.id}>
        <h1 id="reader-title" ref={heading} tabIndex={-1} aria-label={work.title}>
          {splitTitle(work.title).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h1>
        <p className="reader-en" lang="en">
          {work.en}
        </p>
        <p className="reader-decision">{work.decision}</p>
        <p className="reader-about">{work.description}</p>
        <p className="reader-meta">
          {work.category}，{work.format}，{work.width} × {work.height} 像素
        </p>
      </div>
      <figure ref={figure} className="reader-art" style={{ aspectRatio: String(ratio) }}>
        {!loaded && !failed && <img className="reader-cover" src={asset(work.cover)} alt="" />}
        {failed ? (
          <div className="reader-error" role="status">
            这张长图没有加载出来。
            <button className="quiet" onClick={() => setFailed(false)}>
              重新加载
            </button>
          </div>
        ) : (
          <img
            key={work.id}
            className={loaded ? 'is-loaded' : ''}
            src={asset(work.image)}
            width={work.width}
            height={work.height}
            alt={work.title + '，完整长图'}
            decoding="async"
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
          />
        )}
      </figure>
      <div className="reader-side-roll">
        <div
          ref={roll}
          className="roll"
          role="slider"
          tabIndex={0}
          aria-label="阅读位置"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          onPointerDown={(e) => {
            if ((e.target as Element).closest('button')) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setPlaying(false);
            seek(dialRatio(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY));
          }}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            seek(
              dialRatio(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY, at.current),
            );
          }}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            const move = { ArrowDown: 0.4, ArrowUp: -0.4, PageDown: 0.9, PageUp: -0.9 }[e.key];
            if (e.key === 'Home') ref.current!.scrollTop = 0;
            else if (e.key === 'End') seek(1);
            else if (move)
              ref.current!.scrollBy({
                top: innerHeight * move,
                behavior: reduced ? 'instant' : 'smooth',
              });
            else return;
            e.preventDefault();
          }}
        >
          <svg viewBox="-70 -70 140 140" aria-hidden>
            <circle r={R} />
            <circle r={R} pathLength={1} className="roll-done" />
          </svg>
          <span className="roll-left" aria-hidden />
          <span className="roll-moon" aria-hidden />
        </div>
        <button
          className="reader-play"
          aria-label={playing ? '暂停自动阅读' : '自动阅读'}
          onClick={() => setPlaying((v) => !v)}
        >
          {playing ? (
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
              <path d="M5 3v12M13 3v12" stroke="currentColor" strokeWidth="2.4" />
            </svg>
          ) : (
            <Icon name="play" size={20} />
          )}
        </button>
      </div>
      {works.length > 1 && (
        <button className="reader-next" onClick={() => onWork(next)}>
          <span className="next-moon" aria-hidden>
            <img src={asset(next.cover)} alt="" draggable={false} loading="lazy" />
          </span>
          <span>接着看</span>
          <b style={{ '--len': next.title.length } as CSSProperties}>{next.title}</b>
        </button>
      )}
    </dialog>,
    document.body,
  );
}
