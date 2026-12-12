import { useLayoutEffect, useRef, useState } from 'react';
import { profile } from '../../src/data/profile.js';
import { projects } from '../../src/data/projects.js';
import { asset } from '../../src/lib/assets.js';
import { copyText } from '../../src/lib/ui.js';
import { AutoReader } from '../../src/features/detail/AutoReader.js';
import { Photograph } from './Work';
import { Arrow, num, slices, Stepper, type WorkProps, type Variant } from './common';
import './reading.css';

export function Reader({
  index,
  offset,
  change,
  close,
  variant,
}: {
  variant: Variant;
  index: number;
  offset: number;
  change: WorkProps['open'];
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const auto = useRef<AutoReader | null>(null);
  const [percent, setPercent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [part, setPart] = useState(0);
  const [notes, showNotes] = useState(false);
  const project = projects[index];
  const frames = slices[index];

  const jump = (fraction: number) => {
    const el = scroll.current!;
    el.scrollTop = el.scrollHeight * fraction;
    auto.current?.interrupt();
  };
  useLayoutEffect(() => {
    const d = dialog.current!,
      el = scroll.current!;
    d.showModal();
    jump(offset);
    const measure = () => {
      setPercent(Math.round((100 * el.scrollTop) / Math.max(1, el.scrollHeight - el.clientHeight)));
      const y = (el.scrollTop + el.clientHeight * 0.18) / el.scrollHeight;
      setPart(frames.filter((f) => f.offset <= y).length - 1);
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const tracker = new ResizeObserver(measure);
    tracker.observe(el);
    auto.current = new AutoReader(el, cover.current, el.parentElement);
    auto.current!.setPaused(true);
    return () => {
      tracker.disconnect();
      el.removeEventListener('scroll', measure);
      auto.current?.destroy();
      d.close();
    };
  }, [index, offset, frames]);

  return (
    <dialog
      ref={dialog}
      onCancel={close}
      aria-label={project.title + ' · 作品详情'}
      className="reader"
    >
      {variant === 'B' && (
        <div className="reader-still" aria-hidden>
          <Photograph index={index} />
        </div>
      )}
      <div className="reader-copy">
        <button className="back-read" onClick={close}>
          <Arrow angle={180} size={20} /> 返回
        </button>
        <div className="reader-notes" data-expanded={notes}>
          <span className="micro">
            {num(project.id)} / {num(projects.length)} &nbsp; — &nbsp; {project.category}
          </span>
          <h1>{project.title}</h1>
          <button
            className="notes-toggle"
            aria-expanded={notes}
            aria-label="作品说明"
            onClick={() => showNotes((v) => !v)}
          >
            {project.title} <span>{notes ? '−' : '+'}</span>
          </button>
          <h2>{project.en}</h2>
          <p>{project.description}</p>
          <small>
            {project.format} &nbsp; · &nbsp; {project.width} × {project.height} px
          </small>
        </div>
        <Stepper index={index} select={(i) => change(i)} />
      </div>
      <div className="reader-pane">
        <div
          tabIndex={0}
          ref={scroll}
          className="art-scroll"
          role="region"
          aria-label="滚动阅读完整长图"
        >
          <img
            src={asset(project.image)}
            width={project.width}
            height={project.height}
            alt={project.title + '完整长图'}
          />
        </div>
        <div ref={cover} className="reader-dissolve" aria-hidden>
          <img src={asset(project.image)} alt="" />
        </div>
        <div className="read-progress" style={{ width: percent + '%' }} />
      </div>
      <div className="read-control">
        <span className="micro position">
          {variant === 'C' && (
            <svg viewBox="0 0 48 48" aria-hidden>
              <circle cx="24" cy="24" r="21" fill="none" stroke="#ebe9e336" />
              <circle
                cx="24"
                cy="24"
                r="21"
                fill="none"
                stroke="currentColor"
                pathLength="100"
                strokeDasharray={percent + ' 100'}
                transform="rotate(-90 24 24)"
              />
            </svg>
          )}
          {percent}%
        </span>
        <div className="parts" role="group" aria-label="分段定位">
          {frames.map((f, i) => (
            <button
              key={f.id}
              aria-label={'跳至' + f.label}
              onClick={() => jump(f.offset)}
              aria-current={i === part}
            >
              <img src={asset(f.src)} alt="" />
            </button>
          ))}
        </div>
        <button
          aria-pressed={playing}
          onClick={() => {
            auto.current?.setPaused(playing);
            setPlaying(!playing);
          }}
        >
          {playing ? '暂停' : '自动阅读'}
        </button>
      </div>
    </dialog>
  );
}

const practice = [
  [
    '把一张长图拆成开场、停顿和收尾。读者在手机上滑动时，每一屏都有自己的重点。',
    0,
    '/images/about-crops/corridor.webp',
  ],
  [
    '走进空间，先找光线的方向。把镜头移近一点，拍下食物的质感和人的动作。',
    6,
    '/images/about-crops/detail.webp',
  ],
  [
    '让全景和细节交替出现。用相邻画面的色温、构图和明暗，决定在哪一帧切换。',
    1,
    '/images/about-crops/ceremony.webp',
  ],
  [
    '从一帧参考画面开始。把画面拆开，再观察轮廓、纹理和颜色怎样一点点聚合。',
    4,
    '/images/optimized/flight-8.webp',
  ],
] as const;

export function About({ open, film }: Pick<WorkProps, 'open'> & { film: () => void }) {
  const [tab, choose] = useState(0);
  const [draft, compose] = useState(false);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('');
  const [note, work, pic] = practice[tab];
  return (
    <section className="practice">
      <div>
        <p className="micro">Profile &nbsp; / &nbsp; {profile.name}</p>
        <h1>关于我</h1>
        {!draft ? (
          <>
            <p>平面设计、摄影摄像与剪辑，是我理解同一个想法的不同方式。</p>
            <div className="skills">
              {profile.skills.map((s, i) => (
                <button key={s} onClick={() => choose(i)} aria-pressed={i === tab}>
                  <span className="micro">{num(i + 1)}</span> {s} <Arrow size={18} />
                </button>
              ))}
            </div>
            <button className="practice-invite" onClick={() => compose(true)}>
              写合作邀约 <Arrow angle={-45} size={19} />
            </button>
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await copyText(
                'Kilian Zhou，你好！我想与你聊聊' +
                  profile.skills[tab] +
                  '方面的合作。\n' +
                  message,
              );
              setStatus(ok ? '已复制邀约。' : '请选中文字手动复制。');
            }}
          >
            <label>
              聊聊{profile.skills[tab]}方面的合作
              <textarea
                required
                rows={5}
                placeholder="项目想法、时间、联系方式…"
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setStatus('');
                }}
              />
            </label>
            <p>这里只整理邀约文字，内容留在本机。</p>
            <button type="submit">
              复制邀约 <Arrow size={18} />
            </button>
            <button type="button" onClick={() => compose(false)}>
              返回
            </button>
            <p role="status">{status}</p>
          </form>
        )}
      </div>
      <aside key={tab} aria-live="polite">
        <img src={asset(pic)} alt="" />
        <p>{note}</p>
        <button onClick={tab === 3 ? film : () => open(work)}>
          {tab === 3 ? '查看滚动影像实验' : '阅读《' + projects[work].title + '》'}
          <Arrow angle={-45} size={17} />
        </button>
      </aside>
    </section>
  );
}
