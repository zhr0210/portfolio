import { useRef, type CSSProperties } from 'react';
import { asset } from '../../lib/assets.js';
import { frames, projects } from '../../data/projects.js';
import './strips.css';

type Work = (typeof projects)[number];

/** 长图索引：七颗圆，指到哪颗，哪颗就拉开成一条由四段预览接成的片子，指针上下移动可以扫过。完整长图点开后看。 */
export function Strips({
  works,
  selected,
  select,
  open,
}: {
  works: Work[];
  selected: number;
  select: (id: number) => void;
  open: (work: Work, from: DOMRect) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const touch = useRef(false);
  const current = works.some((w) => w.id === selected) ? selected : works[0]?.id;
  return (
    <div
      ref={host}
      className="strips"
      style={{ '--count': works.length } as CSSProperties}
      role="group"
      aria-label="长图索引"
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        host.current!.style.setProperty('--scan', ((e.clientY - r.top) / r.height).toFixed(4));
      }}
      onKeyDown={(e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const all = [...host.current!.querySelectorAll<HTMLElement>('.strip')];
        const at = all.indexOf(document.activeElement as HTMLElement);
        all[(at + step + all.length) % all.length]?.focus();
      }}
    >
      {works.map((work) => (
        <button
          key={work.id}
          className="strip"
          data-open={work.id === current || undefined}
          aria-label={`${work.title}，打开完整长图`}
          onPointerDown={(e) => (touch.current = e.pointerType !== 'mouse')}
          onPointerEnter={(e) => e.pointerType === 'mouse' && select(work.id)}
          onFocus={(e) => e.currentTarget.matches(':focus-visible') && select(work.id)}
          onClick={(e) => {
            // 触屏第一下展开，第二下打开。
            if (
              touch.current &&
              work.id !== current &&
              innerWidth >= 768 &&
              innerWidth > innerHeight
            )
              return select(work.id);
            open(work, e.currentTarget.querySelector('.strip-film')!.getBoundingClientRect());
          }}
        >
          <span className="strip-film" aria-hidden>
            <span className="strip-reel">
              {frames
                .filter((f) => f.projectId === work.id)
                .map((f) => (
                  <img key={f.id} src={asset(f.src)} alt="" draggable={false} loading="lazy" />
                ))}
            </span>
          </span>
          <span className="strip-copy">
            <b style={{ '--len': work.title.length } as CSSProperties}>{work.title}</b>
            <span>{work.decision}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
