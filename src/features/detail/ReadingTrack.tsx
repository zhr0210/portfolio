import { useEffect, useRef, type RefObject } from 'react';
import { frames } from '../../data/projects.js';
import './reading-track.css';

type Props = {
  projectId: number;
  reader: RefObject<HTMLDivElement | null>;
  reduced: boolean;
  interrupt: () => void;
};

const labels = ['封面', '展开', '细节', '收尾'];

/** Frame offsets are in image coordinates, not fractions of the scroll range. */
export function ReadingTrack({ projectId, reader, reduced, interrupt }: Props) {
  const strip = useRef<HTMLDivElement>(null);
  const parts = frames.filter((f) => f.projectId === projectId);
  useEffect(() => {
    const pane = reader.current;
    const bar = strip.current;
    if (!pane || !bar) return;
    const segments = bar.querySelectorAll('button');
    const text = bar.querySelector('output')!;
    const update = () => {
      const max = Math.max(1, pane.scrollHeight - pane.clientHeight);
      const at = Math.max(0, Math.min(max, pane.scrollTop));
      const points = parts.map((f) => Math.min(f.offset * pane.scrollHeight, max));
      const current = points.reduce((idx, x, i) => (at + 1 >= x ? i : idx), 0);
      segments.forEach((button, i) => {
        const span = (points[i + 1] ?? max) - points[i];
        const progress = Math.min(1, Math.max(0, (at - points[i]) / Math.max(1, span)));
        button.style.setProperty('--read', String(progress));
        button.setAttribute('aria-current', String(i === current));
      });
      const value = Math.round((100 * at) / max) + '%';
      if (text.textContent !== value) text.textContent = value;
    };
    const observer = new ResizeObserver(update);
    observer.observe(pane);
    if (pane.firstElementChild) observer.observe(pane.firstElementChild);
    pane.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      pane.removeEventListener('scroll', update);
    };
  }, [projectId, reader]);
  return (
    <div ref={strip} className="reading-track" role="group" aria-label="阅读进度，选择段落">
      {parts.map((part, i) => (
        <button
          key={part.id}
          aria-label={'跳到第' + (i + 1) + '段，' + labels[i]}
          title={labels[i]}
          onClick={() => {
            const pane = reader.current;
            if (!pane) return;
            interrupt();
            pane.scrollTo({
              top: part.offset * pane.scrollHeight,
              behavior: reduced ? 'instant' : 'smooth',
            });
          }}
        >
          <span>{labels[i]}</span>
          <i />
        </button>
      ))}
      <output aria-label="阅读进度" aria-live="off">
        0%
      </output>
    </div>
  );
}
