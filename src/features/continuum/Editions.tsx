import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { useReaderOrigin } from '../detail/useReaderOrigin';
import { frames, projects } from '../../data/projects.js';
import type { GalleryHit } from '../../hooks/useGallery';
import { asset } from '../../lib/assets.js';
import Icon from '../../components/Icon.jsx';
import WorkPreview from '../../components/WorkPreview.jsx';
import { num } from './Controls';
import { navigateScene } from '../../lib/ui.js';
import { clamp, GATE, PRINT_STEP, PRINT_END, smooth } from './timeline';
import { useFrame, type Transport } from './camera';
import { exhibition, leaf } from './contactSheet';
import './editions.css';

const sequence = [5, 1, 2, 7, 6, 3, 4];
const editions = projects.slice().sort((a, b) => {
  const rank = (id: number) => (sequence.includes(id) ? sequence.indexOf(id) : sequence.length);
  return rank(a.id) - rank(b.id);
});
const prints = editions.map((work) => frames.filter((f) => f.projectId === work.id));
const total = editions.length;
type Props = {
  rail: Transport;
  reduced: boolean;
  onContact: (seed: { initialType: string }) => void;
};
type Grip = { x: number; start: number; pointer: number; dragged: boolean };
export function Editions({ rail, reduced, onContact }: Props) {
  const [reading, read] = useState<GalleryHit | null>(null);
  const [paused, pause] = useState(false);
  const [cursor, choose] = useState(0);
  const [load, prepare] = useState(false);
  const trigger = useReaderOrigin(!!reading);
  const art = useRef<HTMLDivElement>(null),
    word = useRef<HTMLDivElement>(null),
    call = useRef<HTMLButtonElement>(null);
  const covers = useRef<(HTMLElement | null)[]>([]);
  const grip = useRef<Grip | null>(null);
  const [picks, setPicks] = useState<number[]>(() => editions.map(() => 0));
  const piece = picks[cursor];
  const active = editions[cursor];
  const open = (node: HTMLButtonElement, index: number, part: number) => {
    trigger.current = node;
    read({ project: editions[index], frame: prints[index][part] });
  };
  const close = useCallback(() => {
    read(null);
    pause(false);
  }, []);
  const visit = (n: number) => rail.to(GATE + PRINT_STEP * ((n + total) % total));
  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary) return;
    grip.current = {
      x: e.clientX,
      start: clamp(rail.current, GATE, PRINT_END),
      pointer: e.pointerId,
      dragged: false,
    };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (!g || g.pointer !== e.pointerId) return;
    const delta = g.x - e.clientX;
    if (!g.dragged && Math.abs(delta) <= 5) return;
    if (!g.dragged) e.currentTarget.setPointerCapture(e.pointerId);
    g.dragged = true;
    rail.to(
      clamp(g.start + (delta / Math.min(innerWidth * 0.52, 475)) * PRINT_STEP, GATE, PRINT_END),
      true,
    );
  };
  const stop = (e: PointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    if (g?.pointer === e.pointerId && g.dragged)
      visit(Math.round((rail.current - GATE) / PRINT_STEP));
    grip.current = null;
  };
  useEffect(() => rail.request(), [rail, load, piece, cursor]);
  useFrame(rail, (s) => {
    const { p, still, x, y } = s;
    if (!load && p > 5.07) prepare(true);
    const visible = p > 6.19;
    art.current!.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;
    const v = exhibition(s, total);
    const index = Math.round(v.frame);
    if (index !== cursor) choose(index);
    const title = word.current!;
    title.style.opacity = String(smooth(6.44, 6.94, p) * (1 - smooth(0.02, 0.57, v.fan)));
    title.style.transform =
      'translate3d(' +
      (Math.sin(v.cursor * 2.1) * 2 + x * 1.4) +
      'vw,' +
      (-v.fan * 32 + y * 1.24) +
      'vh,0) scale(' +
      (still ? 1 : 0.66 + v.reveal * 0.34) +
      ')';
    for (const [i, el] of covers.current.entries()) {
      if (!el) continue;
      const group = Math.floor(i / 4),
        slot = i % 4;
      const frame = leaf(v, group, slot);
      el.style.width = v.width + 'px';
      el.style.height = v.height + 'px';
      el.style.transform =
        'translate3d(' +
        frame.x +
        'px,' +
        frame.y +
        'px,0) translate(-50%,-50%) perspective(' +
        Math.max(760, s.w * 0.98) +
        'px) rotateZ(' +
        frame.roll +
        'deg) rotateY(' +
        frame.yaw +
        'deg) rotateX(' +
        frame.tilt +
        'deg) scale(' +
        frame.scale +
        ')';
      el.style.zIndex = String(frame.depth);
      el.style.opacity = String(frame.opacity);
      el.style.filter = 'grayscale(' + frame.gray + ') brightness(' + frame.light + ')';
      if (!slot) {
        el.style.pointerEvents = frame.opacity > 0.32 && v.fan < 0.38 ? 'auto' : 'none';
        el.tabIndex = index === group ? 0 : -1;
      }
    }
    const c = call.current!;
    c.style.opacity = String(smooth(0.28, 0.9, v.fan));
    c.style.visibility = v.fan > 0.26 ? 'visible' : 'hidden';
    c.style.transform =
      'translate3d(' +
      (0.5 * s.w + x * 7) +
      'px,' +
      (v.mid + y * 6) +
      'px,0) translate(-50%,-50%) scale(' +
      (still ? 1 : 0.43 + 0.57 * v.fan) +
      ')';
    return !still && v.fan > 0;
  });
  return (
    <>
      <section id="scene-evidence" data-control="evidence" aria-label="精选作品，旋转底片">
        <div
          className="contact-sheet"
          ref={art}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={stop}
          onPointerCancel={() => {
            grip.current = null;
          }}
          onLostPointerCapture={(e) => {
            if (e.target === e.currentTarget) stop(e);
          }}
        >
          <div className="wall-word selected-word" ref={word} aria-hidden>
            WORK
          </div>
          {load &&
            prints.map((leaves, i) =>
              leaves.map((f, j) => {
                const pos = i * 4 + j;
                const mapped = j === 0 ? picks[i] : j === picks[i] ? 0 : j;
                const image = <img src={asset(leaves[mapped].src)} alt="" draggable={false} />;
                return j ? (
                  <div
                    key={f.id}
                    aria-hidden
                    className="contact-leaf"
                    ref={(el) => {
                      covers.current[pos] = el;
                    }}
                  >
                    {image}
                  </div>
                ) : (
                  <button
                    key={f.id}
                    data-print={editions[i].id}
                    className="contact-leaf facing"
                    ref={(el) => {
                      covers.current[pos] = el;
                    }}
                    onClick={(e) => {
                      if (grip.current?.dragged) return;
                      if (cursor === i) open(e.currentTarget, i, piece);
                      else visit(i);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                        e.preventDefault();
                        visit(i + (e.key === 'ArrowLeft' ? -1 : 1));
                      }
                    }}
                    aria-label={(cursor === i ? '阅读' : '转到') + editions[i].title}
                  >
                    {image}
                    <i>
                      <Icon name="diagonal" size={22} />
                    </i>
                  </button>
                );
              }),
            )}
        </div>
        <div className="shot-caption" data-caption="evidence">
          <div className="shot-copy print-caption" key={active.id} aria-live="polite">
            <small className="slug">
              05 / 06 <span /> {num(cursor + 1)} · {num(total)} &nbsp; / &nbsp; {active.category}
            </small>
            <h2>{active.title}</h2>
            <p>{active.decision}</p>
          </div>
          <div className="tools print-tools">
            <button
              className="icon-cap backward"
              aria-label="上一件作品"
              onClick={() => visit(cursor - 1)}
            >
              <Icon name="arrow" size={20} />
            </button>
            <div className="plate-select">
              {prints[cursor].map((f, i) => (
                <button
                  key={i}
                  onClick={() =>
                    setPicks((last) => last.map((part, id) => (cursor === id ? i : part)))
                  }
                  aria-label={'预览' + f.label}
                  aria-pressed={piece === i}
                >
                  {load && <img src={asset(f.src)} alt="" />}
                </button>
              ))}
            </div>
            <button className="icon-cap" aria-label="下一件作品" onClick={() => visit(cursor + 1)}>
              <Icon name="arrow" size={20} />
            </button>
            <button
              className="line-action print-open"
              onClick={(e) => open(e.currentTarget, cursor, piece)}
            >
              阅读长图 <Icon name="diagonal" size={16} />
            </button>
          </div>
        </div>
      </section>
      <section id="scene-footer" data-control="footer" aria-label="联系与合作">
        <button
          className="closing-word"
          ref={call}
          onClick={() => onContact({ initialType: '其他创意合作' })}
          aria-label="拟一封合作邀约"
        >
          <span>LET’S</span>
          <span>
            TALK
            <Icon name="diagonal" size={64} />
          </span>
        </button>
        <div className="shot-caption" data-caption="footer">
          <div className="shot-copy">
            <small className="slug">
              06 / 06 <span /> KILIAN ZHOU
            </small>
            <h2>下一帧，一起拍。</h2>
            <p>视觉设计、摄影和剪辑，或是一次新的技术实验。</p>
          </div>
          <div className="tools end-tools">
            <button
              className="line-action"
              onClick={() => onContact({ initialType: '其他创意合作' })}
            >
              拟一封邀约 <Icon name="diagonal" size={16} />
            </button>
            <button className="line-action" onClick={() => navigateScene('works')}>
              作品全景 <Icon name="arrow" size={16} />
            </button>
            <button className="icon-cap to-start" aria-label="回到开场" onClick={() => rail.to(0)}>
              <Icon name="arrow" size={20} />
            </button>
          </div>
        </div>
      </section>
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
    </>
  );
}
