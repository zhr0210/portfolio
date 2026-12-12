import { useCallback, useState, type MouseEvent } from 'react';
import { useReaderOrigin } from '../detail/useReaderOrigin';
import { frames, projects } from '../../data/projects.js';
import type { GalleryHit } from '../../hooks/useGallery';
import { asset } from '../../lib/assets.js';
import Icon from '../../components/Icon.jsx';
import WorkPreview from '../../components/WorkPreview.jsx';
import { num, styleVars } from './Controls';
import { navigateScene } from '../../lib/ui.js';
import './editions.css';

// Pair by colour and pace. Additional work remains accessible without a layout edit.
const sequence = [5, 1, 2, 7, 6, 3, 4];
const editions = projects.slice().sort((a, b) => {
  const rank = (id: number) => (sequence.includes(id) ? sequence.indexOf(id) : sequence.length);
  return rank(a.id) - rank(b.id);
});
const colours = ['#aca79c', '#b39e80', '#3c3025', '#a9cdd3', '#711512', '#d9e5c8', '#a8b78b'];
type Work = GalleryHit['project'];
type Open = (project: Work, trigger: HTMLButtonElement, part: number) => void;
function Print({ project, open, order }: { project: Work; open: Open; order: number }) {
  const parts = frames.filter((p) => p.projectId === project.id);
  const lead = order === 0;
  const [part, choose] = useState(0);
  const pick = (e: MouseEvent<HTMLButtonElement>) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-leaf]');
    open(project, e.currentTarget, target ? Number(target.dataset.leaf) : part);
  };
  return (
    <article
      className="edition"
      data-flow
      data-print={project.id}
      style={styleVars({ '--board': colours[project.id - 1] || '#8c8981' })}
    >
      <button
        className="edition-art"
        onClick={pick}
        aria-label={'阅读' + project.title + '，' + parts[part].label}
      >
        {lead ? (
          <span className="edition-triptych">
            {[1, 0, 3].map((i) => (
              <span data-leaf={i} key={i}>
                <img src={asset(parts[i].src)} alt="" loading="lazy" />
              </span>
            ))}
          </span>
        ) : (
          <span className="edition-plate">
            {parts.map((f, i) => (
              <img key={i} src={asset(f.src)} alt="" loading="lazy" data-current={i === part} />
            ))}
          </span>
        )}
        <span className="edition-corner">
          <Icon name="diagonal" size={24} />
        </span>
      </button>
      <div className="edition-line">
        <h3>
          <button className="edition-name" onClick={(e) => open(project, e.currentTarget, 0)}>
            <span className="j-meta">{num(project.id)}</span>
            <span className="edition-title">{project.title}</span>
            <Icon name="diagonal" size={17} />
          </button>
        </h3>
        {lead ? (
          <span className="j-meta">{project.en}</span>
        ) : (
          <div className="edition-pages" role="group" aria-label={project.title + ' 切片'}>
            {parts.map((f, i) => (
              <button
                key={i}
                onClick={() => choose(i)}
                aria-label={f.label}
                aria-pressed={i === part}
              >
                {num(i + 1)}
              </button>
            ))}
          </div>
        )}
      </div>
      <p>{project.decision}</p>
    </article>
  );
}
export function Editions({ reduced }: { reduced: boolean }) {
  const [reading, read] = useState<GalleryHit | null>(null);
  const [paused, pause] = useState(false);
  const trigger = useReaderOrigin(!!reading);
  const open: Open = (project, node, part) => {
    trigger.current = node;
    read({ project, frame: frames.filter((f) => f.projectId === project.id)[part] });
  };
  const close = useCallback(() => {
    read(null);
    pause(false);
  }, []);
  return (
    <section className="editions" id="scene-evidence" aria-labelledby="editions-title">
      <div className="editions-heading">
        <span className="j-meta sheet-label">05 &nbsp; / &nbsp; 作品证据</span>
        <h2 id="editions-title">
          Selected <em>Work</em>
          <sup>({num(editions.length)})</sup>
        </h2>
        <p>
          酒店的{editions.length === 7 ? '七' : editions.length}次讲述 <span /> 公众号长图设计
        </p>
      </div>
      <div className="edition-wall">
        {editions.map((project, i) => (
          <Print key={project.id} order={i} project={project} open={open} />
        ))}
      </div>
      <div className="edition-end">
        <button className="quiet-link" onClick={() => navigateScene('works')}>
          进入作品全景 <Icon name="arrow" size={23} />
        </button>
      </div>
      {reading && (
        <WorkPreview
          key={reading.project.id}
          selection={reading}
          available={editions}
          onProject={read}
          onClose={close}
          autoPaused={paused}
          onPause={pause}
          reduced={reduced}
        />
      )}
    </section>
  );
}
