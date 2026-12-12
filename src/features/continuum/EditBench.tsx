import { useRef, useEffect, useState } from 'react';
import { asset } from '../../lib/assets.js';
import Icon from '../../components/Icon.jsx';
import { Scrubber, still, styleVars } from './Controls';
import { FPS, FRAMES, frameAt, shotAt, timecode } from './edit';
import './edit.css';
const scenes = [
  { name: '山脊上的人', file: 'ridge' },
  { name: '午夜的街道', file: 'avenue' },
];
const lines = [
  '先看山上的人，再切到深夜的街道。我读到的是归途。',
  '街灯先亮，山脊上的人最后出现。相同的镜头，变成一次出走。',
];
export function EditBench({ active, reduced }: { active: boolean; reduced: boolean }) {
  const [reverse, flip] = useState(false);
  const [frame, seek] = useState(0);
  const [playing, play] = useState(false);
  const [split, compare] = useState(true);
  const host = useRef<HTMLElement>(null);
  const position = useRef(0);
  position.current = frame;
  const current = shotAt(frame, reverse);
  const ordered = reverse ? [1, 0] : [0, 1];

  useEffect(() => {
    const stop = () => {
      play(false);
    };
    const hide = () => {
      if (document.hidden || document.body.dataset.overlayOpen) stop();
    };
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    });
    io.observe(host.current!);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pause-scroll', stop);
    if (!active) stop();
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pause-scroll', stop);
    };
  }, [active]);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const start = performance.now(),
      initial = position.current;
    const tick = (now: number) => {
      const next = initial + Math.floor(((now - start) * FPS) / 1000);
      if (next >= FRAMES) {
        play(false);
        seek(FRAMES - 1);
        return;
      }
      seek(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  const togglePlay = () => {
    if (!playing && (frame === FRAMES - 1 || split)) seek(0);
    compare(false);
    play(!playing);
  };
  const progress = frame / (FRAMES - 1);
  return (
    <section
      id="scene-method"
      data-flow
      data-paper
      ref={host}
      className="editing"
      aria-label="创作过程，剪辑试验"
    >
      <div className="edit-heading">
        <span className="sheet-label j-meta">02 &nbsp; / &nbsp; Montage</span>
        <h2>
          The <em>Cut</em>
        </h2>
        <p className="edit-question">
          如果调换两个镜头，
          <br />
          他是在回家，还是在离开？
        </p>
      </div>
      <div className="edit-film" data-split={split} data-reverse={reverse} data-active={current}>
        <button
          className="film-picture"
          onClick={togglePlay}
          aria-label={playing ? '暂停试映' : '播放六秒剪辑'}
        >
          {ordered.map((src, i) => (
            <span
              className="rush"
              key={src}
              data-live={src === current}
              style={styleVars({
                '--zoom': reduced || split ? 1 : 1 + ((frame % (FRAMES / 2)) / (FRAMES / 2)) * 0.12,
              })}
            >
              <img
                loading="lazy"
                src={asset(still(scenes[src].file))}
                alt={scenes[src].name}
                draggable={false}
              />
              {(split || src === current) && (
                <small className="j-meta">
                  {i ? 'B' : 'A'} &nbsp; / &nbsp; {scenes[src].name}
                </small>
              )}
            </span>
          ))}
          <span className="projector-mark j-meta">AI 影像习作 &nbsp; / &nbsp; 24 FPS</span>
        </button>
        <div className="edit-console">
          <button
            className="edit-preview"
            onClick={togglePlay}
            aria-label={playing ? '暂停' : '播放'}
            aria-pressed={playing}
          >
            {playing ? <span>Ⅱ</span> : <Icon name="play" size={21} />}
          </button>
          <span className="edit-tc j-meta">{timecode(frame)}</span>
          <Scrubber
            className="table-scrub"
            label="逐帧查看剪辑"
            value={progress}
            onChange={(v) => {
              play(false);
              compare(false);
              seek(frameAt(v));
            }}
          >
            <div className="edit-kodak">
              {ordered.map((id) => (
                <div key={id}>
                  {Array.from({ length: 10 }, (_, i) => (
                    <img
                      loading="lazy"
                      key={i}
                      draggable={false}
                      alt=""
                      src={asset(still(scenes[id].file))}
                    />
                  ))}
                </div>
              ))}
            </div>
            <span className="edit-head" style={{ left: progress * 100 + '%' }} />
          </Scrubber>
          <button
            className="edit-pair"
            onClick={() => {
              play(false);
              compare(!split);
            }}
            aria-pressed={split}
            aria-label="并排查看两个镜头"
          >
            <span />
            <span />
          </button>
        </div>
      </div>
      <div className="edit-caption">
        <button
          className="reverse-cut"
          onClick={() => {
            flip(!reverse);
            compare(true);
            play(false);
            seek(0);
          }}
          aria-pressed={reverse}
        >
          <svg
            aria-hidden
            width="24"
            height="24"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            strokeWidth="1.4"
          >
            <path d="M2 8h19L16 3M22 16H3l5 5" />
          </svg>
          调换顺序
        </button>
        <p aria-live="polite">{lines[Number(reverse)]}</p>
      </div>
    </section>
  );
}
