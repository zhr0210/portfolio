import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { asset } from '../../lib/assets.js';
import { navigateScene } from '../../lib/ui.js';
import { frames, projects } from '../../data/projects.js';
import { archiveItems } from '../../data/profile.js';
import Icon from '../../components/Icon.jsx';
import { cleanWord } from './grid';
import { workStop, type SceneId } from './score';
import { createRail, drive } from './stage';
import { splitTitle } from '../reader/map';
import './story.css';

type Work = (typeof projects)[number];
export type OpenWork = (work: Work, from: DOMRect | null) => void;

/** 每行字各自从遮罩里翻上来，离场时继续向上。滚轮倒回时原路返回。 */
function Lines({ children }: { children: string[] }) {
  return (
    <>
      {children.map((line, i) => (
        <span className="line" key={line} style={{ '--n': i } as React.CSSProperties}>
          <span>{line}</span>
        </span>
      ))}
    </>
  );
}
function Beat({ id, label, children }: { id: SceneId; label: string; children: ReactNode }) {
  return (
    <section className={'beat beat-' + id} data-beat={id} aria-label={label}>
      {children}
    </section>
  );
}
const STILLS: Partial<Record<SceneId, string>> = {
  profile: '/images/optimized/portrait-light.webp',
  method: '/images/studies/avenue.jpg',
  ai: '/images/about-crops/corridor.webp',
  sorted: '/images/studies/threshold.jpg',
};
const PICTURES = [
  { slot: 5, name: '门缝', src: '/images/studies/threshold.jpg' },
  { slot: 4, name: '山脊', src: '/images/studies/ridge.jpg' },
  { slot: 3, name: '林间', src: '/images/studies/grove.jpg' },
];
const TYPES = [
  { word: '活字', note: '默认' },
  { word: 'SONIC', note: archiveItems[0].year + ' ' + archiveItems[0].title },
  { word: 'BERLIN', note: archiveItems[1].year + ' ' + archiveItems[1].title },
];

export default function Story({
  space,
  reduced,
  onResume,
  onContact,
  onWork,
}: {
  space: string;
  reduced: boolean;
  onResume: () => void;
  onContact: (from: DOMRect | null) => void;
  onWork: OpenWork;
}) {
  const host = useRef<HTMLDivElement>(null);
  const settings = useRef({ space, reduced });
  settings.current = { space, reduced };
  const [rail] = useState(createRail);
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(0);
  const [flat, setFlat] = useState(false);
  const [word, setWord] = useState('活字');
  const [picture, setPicture] = useState(5);
  const composing = useRef(false);
  const work = projects[index];

  useLayoutEffect(() => {
    rail.onWork = setIndex;
    rail.onCount = setCount;
    rail.onFlat = () => setFlat(true);
    return drive(host.current!, rail, settings);
  }, [rail]);
  useLayoutEffect(() => {
    window.dispatchEvent(new Event('story-refresh'));
  }, [space, reduced]);
  useLayoutEffect(() => {
    if (flat) rail.collect();
  }, [flat, rail]);

  const typeIn = (value: string) => {
    const next = composing.current ? value : cleanWord(value);
    setWord(next);
    if (!composing.current) rail.word(next);
  };
  const cut = useCut(rail);
  return (
    <div className="story" ref={host}>
      <canvas className="wall" aria-hidden />
      <div className="beats">
        {flat &&
          Object.entries(STILLS).map(([id, src]) => (
            <div className="still" data-beat={id} key={id} aria-hidden>
              <img
                src={asset(id === 'sorted' ? PICTURES.find((v) => v.slot === picture)!.src : src)}
                alt=""
                loading="lazy"
              />
            </div>
          ))}
        {flat && (
          <div className="still still-word" data-beat="archive" aria-hidden>
            {word}
          </div>
        )}

        <Beat id="profile" label="取景">
          <h2>
            <Lines>{['先找光，', '再按快门。']}</Lines>
          </h2>
          <div className="beat-copy">
            <p>
              {!flat && <span className="with-mouse">移动指针，光会跟着走。</span>}
              鼻梁、眉骨、衣领，哪里先亮，人就从哪里出现。
            </p>
            <button className="link" onClick={onResume}>
              能力档案 <Icon name="arrow" size={16} />
            </button>
          </div>
        </Beat>

        <Beat id="method" label="剪辑">
          <div className="cut-line" ref={cut.line}>
            <button
              type="button"
              className="cut-grip"
              role="slider"
              aria-label="剪辑点，左右键移动"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={cut.value}
              aria-valuetext={`后一个镜头占画面 ${cut.value}%`}
              {...cut.events}
            >
              <svg viewBox="0 0 34 16" width="34" height="16" fill="none" aria-hidden>
                <path d="M9 2 3 8l6 6M25 2l6 6-6 6" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>
          </div>
          <h2>
            <Lines>{['剪在动作里，', '人就看不见刀。']}</Lines>
          </h2>
          <div className="beat-copy">
            <p>
              {!flat && '拖动中间这条线。山脊翻过去，背面是雨夜的街。'}
              两张 AI 习作都往纵深走，换场才接得住。
            </p>
          </div>
        </Beat>

        <Beat id="archive" label="造字">
          <h2>
            <Lines>{['给我一个词。']}</Lines>
          </h2>
          <form
            className="type-form"
            onSubmit={(e) => {
              e.preventDefault();
              (document.activeElement as HTMLElement | null)?.blur();
            }}
          >
            <label htmlFor="type-word">输入后，墙会把它立起来</label>
            <input
              id="type-word"
              value={word}
              placeholder="最多八个字"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              onFocus={(e) => e.currentTarget.select()}
              onCompositionStart={() => (composing.current = true)}
              onCompositionEnd={(e) => {
                composing.current = false;
                typeIn(e.currentTarget.value);
              }}
              onChange={(e) => typeIn(e.target.value)}
            />
            <ul className="type-presets" aria-label="试试这些">
              {TYPES.map((t) => (
                <li key={t.word}>
                  <button
                    type="button"
                    aria-pressed={word === t.word}
                    onClick={() => typeIn(t.word)}
                  >
                    <b>{t.word}</b>
                    <span>{t.note}</span>
                  </button>
                </li>
              ))}
            </ul>
          </form>
        </Beat>

        <Beat id="ai" label="重排，原图">
          <h2>
            <Lines>{['先记住', '这条走廊。']}</Lines>
          </h2>
          <div className="beat-copy">
            <p>它来自《盛启预告》里的一张酒店照片。接下来，墙上不会再添一块颜色。</p>
          </div>
        </Beat>

        <Beat id="sorted" label="重排，新图">
          <h2>
            <Lines>{['像素没多，', '画面换了。']}</Lines>
          </h2>
          <div className="beat-copy">
            <p>
              {count ? count.toLocaleString('zh-CN') : '同一批'}
              {count ? ' 块走廊' : '走廊'}
              按明暗重新排队，拼成一张 AI 生成的画面。我把 AI
              当成换一种次序的方法，材料和判断还是自己的。
            </p>
            <div className="pictures" role="group" aria-label="选择要拼成的画面">
              {PICTURES.map((v) => (
                <button
                  key={v.slot}
                  type="button"
                  aria-pressed={picture === v.slot}
                  onClick={() => {
                    setPicture(v.slot);
                    rail.order(v.slot);
                  }}
                >
                  <img src={asset(v.src)} alt="" loading="lazy" draggable={false} />
                  <span>{v.name}</span>
                </button>
              ))}
            </div>
          </div>
        </Beat>

        <Beat id="evidence" label="长图作品">
          <button
            className="tower-hit"
            tabIndex={-1}
            aria-hidden
            onClick={() => onWork(work, rail.rect())}
          />
          <div className="work-title">
            <h2 aria-live="polite">
              <Lines>{splitTitle(work.title)}</Lines>
            </h2>
            <p className="work-en" lang="en">
              {work.en}
            </p>
          </div>
          <div className="beat-copy">
            <p>{work.decision}</p>
            <button className="link" onClick={() => onWork(work, rail.rect())}>
              读完整长图 <Icon name="arrow" size={16} />
            </button>
          </div>
          <ol className="work-list" aria-label="七件作品">
            {projects.map((item, i) => (
              <li key={item.id}>
                <button
                  aria-label={item.title}
                  aria-current={i === index ? 'true' : undefined}
                  onClick={() => rail.to(workStop(i) + 0.02)}
                >
                  <img src={asset(frames[i * 4].src)} alt="" loading="lazy" draggable={false} />
                </button>
              </li>
            ))}
          </ol>
          {flat && (
            <img className="work-still" src={asset(work.cover)} alt={work.title} loading="lazy" />
          )}
        </Beat>

        <Beat id="footer" label="联系">
          <h2>
            <Lines>{['墙上，', '还空一格。']}</Lines>
          </h2>
          <button
            className="slab"
            onClick={(e) => onContact(e.currentTarget.getBoundingClientRect())}
          >
            <b>放进你的项目</b>
            <span>写一封合作邀约</span>
            <Icon name="arrow" size={22} />
          </button>
          <nav className="end-links" aria-label="接着看">
            <button className="link" onClick={() => navigateScene('works')}>
              作品全景
            </button>
            <button className="link" onClick={onResume}>
              能力档案
            </button>
            <button className="link" onClick={() => navigateScene('hero')}>
              回到开场
            </button>
          </nav>
        </Beat>
      </div>
    </div>
  );
}
function useCut(rail: ReturnType<typeof createRail>) {
  const line = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(50);
  const at = useRef(0);
  const held = useRef(false);
  const set = (v: number) => {
    at.current = Math.max(-0.96, Math.min(0.96, v));
    held.current = true;
    setValue(Math.round((at.current + 1) * 50));
    rail.cut(at.current);
  };
  const read = () => {
    if (!held.current)
      at.current = Number(line.current?.style.getPropertyValue('--at') || 50) / 50 - 1;
  };
  useEffect(() => {
    // 继续滚动，切口就交还给滚轮。
    const release = () => {
      if (!held.current) return;
      held.current = false;
      rail.cut(null);
    };
    window.addEventListener('scroll', release, { passive: true });
    return () => window.removeEventListener('scroll', release);
  }, [rail]);
  const events = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      read();
      set((e.clientX / innerWidth) * 2 - 1);
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) set((e.clientX / innerWidth) * 2 - 1);
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      const step = { ArrowLeft: -0.08, ArrowRight: 0.08 }[e.key];
      if (!step) return;
      e.preventDefault();
      read();
      set(at.current + step);
    },
  };
  return { line, value, events };
}
