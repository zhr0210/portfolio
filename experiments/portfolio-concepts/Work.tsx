import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { frames, projects } from '../../src/data/projects.js';
import { asset } from '../../src/lib/assets.js';
import { Arrow, Stepper, num, slices, wrap, type WorkProps } from './common';
import './work.css';

// Keep a swipe on the print or photograph distinct from tapping through to the artwork.
function useSwipe(index: number, select: WorkProps['select']) {
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!e.isPrimary || e.button !== 0) return;
      swiped.current = false;
      const button = (e.target as Element).closest('button');
      if (button && button !== e.currentTarget) return;
      start.current = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerCancel() {
      start.current = null;
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      if (!e.isPrimary || start.current === null) return;
      const dx = e.clientX - start.current;
      start.current = null;
      if (Math.abs(dx) < 45) return;
      swiped.current = true;
      select(wrap(index - Math.sign(dx)));
    },
    onClickCapture(e: MouseEvent) {
      if (swiped.current && e.detail !== 0) e.stopPropagation();
    },
  };
}

// Three ways to enter the same seven projects. ?variant=A|B|C keeps the work in focus.
export function Folio({ index, select, open, reduced }: WorkProps) {
  const project = projects[index];
  const swipe = useSwipe(index, select);
  const turn = (e: PointerEvent<HTMLButtonElement>) => {
    if (reduced) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty(
      '--turn',
      ((e.clientX - r.left) / r.width - 0.5) * 11 + 'deg',
    );
  };
  return (
    <section className="folio" aria-label="作品目录">
      <div className="folio-index">
        <div className="folio-head">
          <h1>
            Index<sup>({num(projects.length)})</sup>
          </h1>
          <p>
            作品选集
            <br />
            <span className="micro">Selected works</span>
          </p>
        </div>
        <div className="folio-rows">
          {projects.map((p, i) => (
            <button
              key={p.id}
              aria-label={'查看' + p.title}
              aria-current={i === index}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') select(i);
              }}
              onFocus={() => select(i)}
              onClick={() => open(i)}
            >
              <span className="micro">{num(p.id)}</span>
              <b>{p.title}</b>
              <small>{p.category}</small>
              <Arrow angle={-45} />
            </button>
          ))}
        </div>
      </div>
      <div className="paper-studio">
        <button
          className="paper-scene"
          {...swipe}
          aria-label={'打开' + project.title + '完整长图'}
          onClick={() => open(index)}
          onPointerMove={turn}
          onPointerLeave={(e) => e.currentTarget.style.removeProperty('--turn')}
        >
          <span className="fold-shadow" />
          <span className="paper-stack" key={index}>
            <span className="paper-face first">
              <img src={asset(project.image)} alt={project.title} />
            </span>
            <span className="wing">
              <span className="paper-face second">
                <img src={asset(slices[index][1].src)} alt="" />
              </span>
              <span className="paper-face third">
                <img src={asset(slices[index][index === 4 ? 3 : 2].src)} alt="" />
              </span>
            </span>
          </span>
        </button>
        <div className="folio-caption">
          <span className="micro">
            Fig. {num(project.id)} &nbsp; / &nbsp; {project.en}
          </span>
          <button onClick={() => open(index)}>
            阅读长图 <Arrow size={18} angle={-45} />
          </button>
        </div>
      </div>
    </section>
  );
}

// y and height are measured in multiples of the 720px source width, independent of viewport.
const photos = [
  { src: '/images/about-crops/corridor.webp', y: 0.26, title: ['Grand', 'Opening'] },
  { src: '/images/about-crops/ceremony.webp', y: 0.31, title: ['Opening', 'Ceremony'] },
  { y: 6.29, height: 0.74, title: ['Launch', 'Specials'] },
  { y: 1.33, height: 0.55, title: ['National', 'Games'] },
  { y: 0.67, height: 0.74, title: ['Year-end', 'Reunion'] },
  { y: 3.51, height: 0.65, title: ['Spring', 'Sale'] },
  { src: '/images/about-crops/detail.webp', y: 0.55, title: ['Spring', 'at the Table'] },
];

export function Photograph({ index }: { index: number }) {
  const { src, y, height } = photos[index];
  if (src) return <img className="photo" alt="" draggable={false} src={asset(src)} />;
  const work = projects[index];
  return (
    <span
      className="photo full-art"
      style={{ '--focus': y / work.ratio, '--crop': height } as CSSProperties}
    >
      <img alt="" draggable={false} src={asset(work.image)} />
    </span>
  );
}

export function Take({ index, select, open, reduced }: WorkProps) {
  const project = projects[index];
  const view = useRef<HTMLDivElement>(null);
  const swipe = useSwipe(index, select);
  const [title, second] = photos[index].title;
  function refract(e: PointerEvent) {
    if (reduced || !view.current) return;
    view.current.style.setProperty('--shift', (e.clientX / innerWidth - 0.5) * 23 + 'vw');
    view.current.style.setProperty('--drift', (e.clientY / innerHeight - 0.5) * 3 + '%');
  }
  return (
    <section className="take" aria-label="单幅放映" onPointerMove={refract} {...swipe}>
      <div className="stage-photo" ref={view}>
        <div className="still" key={index}>
          <Photograph index={index} />
          <div className="glass" aria-hidden>
            {Array.from({ length: 12 }, (_, i) => (
              <i
                key={i}
                style={{ '--i': i, '--offset': Math.cos(i * 0.37) * 4.4 + 'vw' } as CSSProperties}
              >
                <Photograph index={index} />
              </i>
            ))}
          </div>
        </div>
      </div>
      <div className="still-copy" key={index}>
        <div className="take-meta">
          <span className="micro">
            {num(project.id)} — {num(projects.length)}
          </span>
          <i />
          {project.category}
        </div>
        <h1 className={index === 6 ? 'long-name' : undefined}>
          {title}
          <br />
          <em>{second}</em>
        </h1>
        <button onClick={() => open(index)} className="take-open">
          <b>{project.title}</b>
          <span>查看作品</span>
          <Arrow angle={-45} />
        </button>
      </div>
      <div className="take-track">
        <div className="film-strip" aria-label="切换作品">
          {projects.map((p, i) => (
            <button
              key={p.id}
              aria-label={'选看' + p.title}
              aria-pressed={i === index}
              onClick={() => select(i)}
            >
              <span>
                <Photograph index={i} />
              </span>
              <small className="micro">{num(p.id)}</small>
            </button>
          ))}
        </div>
        <Stepper index={index} select={select} />
      </div>
    </section>
  );
}

// Project four slices per work onto an inclined ring. Only redraw while dragging or settling.
export function Orbit({ index, select, open, reduced }: WorkProps) {
  const ring = useRef<HTMLDivElement>(null);
  const phase = useRef(index * 4);
  const target = useRef(phase.current);
  const update = useRef<() => void>(() => {});
  const drag = useRef<{ x: number; phase: number; active: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [preview, show] = useState<number | null>(null);
  const current = preview ?? index;
  const project = projects[current];

  useLayoutEffect(() => {
    const host = ring.current!;
    let raf = 0,
      last = 0;
    let radius = 0,
      height = 0;
    const cards = Array.from(host.querySelectorAll<HTMLButtonElement>('.plate'));
    function draw() {
      const n = cards.length;
      cards.forEach((el, i) => {
        const angle = ((i - phase.current) * 2 * Math.PI) / n;
        const depth = Math.cos(angle);
        const side = Math.sin(angle);
        const x = radius * side;
        const y = height * depth - x * 0.13;
        const scale = 0.79 + 0.21 * depth;
        const front = Math.abs(wrap(i - phase.current + n / 2, n) - n / 2);
        el.style.transform = `translate(-50%, -50%) translate(${x}px,${y}px) rotate(-7deg) perspective(800px) rotateY(${-side * 63}deg) skewY(${-side * 12}deg) scale(${scale})`;
        el.style.zIndex = String(Math.round(100 + depth * 90));
        el.style.setProperty('--light', String(0.48 + (0.52 * (depth + 1)) / 2));
        el.style.setProperty('--colour', String(Math.max(0, 1 - front * 0.22)));
      });
    }
    function step(now: number) {
      raf = 0;
      if (document.hidden) return;
      const dt = Math.min(60, now - last || 16);
      last = now;
      const gap = target.current - phase.current;
      if (reduced || Math.abs(gap) < 0.002) phase.current = target.current;
      else phase.current += gap * (1 - Math.exp(-dt / 115));
      draw();
      if (phase.current !== target.current) request();
    }
    function request() {
      if (!raf && !document.hidden) raf = requestAnimationFrame(step);
    }
    function resize() {
      radius = host.offsetWidth * 0.5;
      height = host.offsetHeight * 0.5;
      draw();
    }
    update.current = request;
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    document.addEventListener('visibilitychange', request);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', request);
    };
  }, [reduced]);
  useEffect(() => {
    const n = frames.length;
    target.current = phase.current + wrap(index * 4 - phase.current + n / 2, n) - n / 2;
    update.current();
  }, [index]);
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !e.isPrimary) return;
    const dx = e.clientX - drag.current.x;
    if (!drag.current.active && Math.abs(dx) < 6) return;
    drag.current.active = true;
    suppressClick.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const next = drag.current.phase - dx / (ring.current!.offsetWidth * 0.092);
    phase.current = target.current = next;
    show(wrap(Math.round(next / 4)));
    update.current();
  }
  function release(e: PointerEvent) {
    if (!e.isPrimary) return;
    if (drag.current?.active) {
      const nearest = Math.round(phase.current / 4);
      target.current = nearest * 4;
      show(null);
      select(wrap(nearest));
      update.current();
    }
    drag.current = null;
  }
  return (
    <section className="orbit" aria-label="环形展览">
      <div className="orbit-heading">
        <h1>Orbit</h1>
        <span className="micro">
          {frames.length} Frames
          <br />
          {num(projects.length)} Works
        </span>
      </div>
      <div
        className="ring-space"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          suppressClick.current = false;
          drag.current = { x: e.clientX, phase: phase.current, active: false };
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
      >
        <div className="ring" ref={ring}>
          <i className="ring-guide" />
          <i className="ring-guide outer" />
          {frames.map((f, i) => (
            <button
              key={f.id}
              className="plate"
              tabIndex={f.segment === 1 ? 0 : -1}
              aria-label={projects[f.projectId - 1].title + ' · ' + f.label}
              aria-current={current === f.projectId - 1}
              onClick={(e) => {
                if (suppressClick.current && e.detail !== 0) return;
                if (index === f.projectId - 1) open(index, f.offset);
                else select(f.projectId - 1);
              }}
            >
              <img src={asset(f.src)} alt="" draggable={false} />
              <span className="micro">{num(i + 1)}</span>
            </button>
          ))}
        </div>
        <button
          className="ring-center"
          onClick={(e) => {
            if (!suppressClick.current || !e.detail) open(index);
          }}
        >
          <span className="micro">
            № {num(project.id)} &nbsp; / &nbsp; {num(projects.length)}
          </span>
          <b key={current}>
            {project.title}
            <Arrow angle={-45} />
          </b>
          <span className="micro">{project.en}</span>
        </button>
      </div>
      <div className="orbit-tools">
        <span>
          <svg
            width="32"
            height="16"
            viewBox="0 0 32 16"
            fill="none"
            stroke="currentColor"
            aria-hidden
          >
            <path d="M1 8H31M7 2L1 8l6 6m18-12 6 6-6 6" />
          </svg>{' '}
          拖动旋转
        </span>
        <Stepper index={index} select={select} />
      </div>
    </section>
  );
}
