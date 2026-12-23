import { useRef, type PointerEvent } from 'react';
import { frames } from '../../data/projects.js';
import type { GalleryHit } from '../../hooks/useGallery';
import { asset } from '../../lib/assets.js';
import Icon from '../../components/Icon.jsx';
import './folio.css';

type Props = {
  works: GalleryHit['project'][];
  selected: number;
  select: (id: number) => void;
  open: (hit: GalleryHit, trigger: HTMLButtonElement) => void;
  reduced: boolean;
};
const number = (n: number) => String(n).padStart(2, '0');
const startFrame = (project: GalleryHit['project']) =>
  frames.find((frame) => frame.projectId === project.id)!;

export function Folio({ works, selected, select, open, reduced }: Props) {
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  const index = Math.max(
    0,
    works.findIndex((p) => p.id === selected),
  );
  const project = works[index];
  const pages = frames.filter((frame) => frame.projectId === project.id);
  const last = Math.min(pages.length - 1, project.id === 5 ? 3 : 2);
  function move(dir: number) {
    select(works[(index + dir + works.length) % works.length].id);
  }
  function turn(event: PointerEvent<HTMLButtonElement>) {
    if (reduced || event.pointerType !== 'mouse') return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--turn', ((event.clientX - rect.left) / rect.width - 0.5) * 11 + 'deg');
  }
  return (
    <section className="folio" aria-label="折页，作品选集">
      <div className="folio-index">
        <div className="folio-head">
          <h1>
            Index<sup>({number(works.length)})</sup>
          </h1>
          <p>
            作品选集
            <br />
            <span className="micro">Selected works</span>
          </p>
        </div>
        <div className="folio-rows">
          {works.map((p) => (
            <button
              key={p.id}
              aria-label={'查看' + p.title}
              aria-current={p.id === project.id}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') select(p.id);
              }}
              onFocus={() => select(p.id)}
              onClick={(e) => open({ project: p, frame: startFrame(p) }, e.currentTarget)}
            >
              <span className="micro">{number(p.id)}</span>
              <b>{p.title}</b>
              <small>{p.category}</small>
              <Icon name="diagonal" size={21} />
            </button>
          ))}
        </div>
      </div>
      <div className="paper-studio">
        <button
          className="paper-scene"
          aria-label={'打开' + project.title + '，左右滑动或按方向键换作品'}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            swiped.current = false;
            start.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerCancel={() => {
            start.current = null;
          }}
          onPointerUp={(e) => {
            if (!e.isPrimary || start.current === null) return;
            const dx = e.clientX - start.current;
            start.current = null;
            if (Math.abs(dx) > 44) {
              swiped.current = true;
              move(-Math.sign(dx));
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              move(e.key === 'ArrowLeft' ? -1 : 1);
            }
          }}
          onClick={(e) => {
            if (swiped.current && e.detail !== 0) return;
            const panel = e.detail
              ? document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-leaf]')
              : null;
            open(
              { project, frame: pages[Number(panel?.dataset.leaf || 0)] || pages[0] },
              e.currentTarget,
            );
          }}
          onPointerMove={turn}
          onPointerLeave={(e) => e.currentTarget.style.removeProperty('--turn')}
        >
          <span className="fold-shadow" />
          <span className="paper-stack" key={project.id}>
            <span className="paper-face folio-first" data-leaf="0">
              <img src={asset(project.image)} alt={project.title} draggable={false} />
            </span>
            <span className="folio-wing">
              <span className="paper-face folio-second" data-leaf="1">
                <img src={asset(pages[1]?.src || project.cover)} alt="" draggable={false} />
              </span>
              <span className="paper-face folio-third" data-leaf={last}>
                <img src={asset(pages[last]?.src || project.cover)} alt="" draggable={false} />
              </span>
            </span>
          </span>
        </button>
        <div className="folio-caption">
          <span className="micro">
            Fig. {number(project.id)} &nbsp; / &nbsp; {project.en}
          </span>
          <button onClick={(e) => open({ project, frame: pages[0] }, e.currentTarget)}>
            阅读长图 <Icon name="diagonal" size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}
