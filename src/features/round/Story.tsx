import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { asset } from '../../lib/assets.js';
import { navigateScene } from '../../lib/ui.js';
import { profile } from '../../data/profile.js';
import { CARDS, LATER_LIST, MATTERS } from './assets';
import { twoOf } from './glyph';
import { sideOf } from './pose';
import { createRail } from './rail';
import { laterStop, STOPS, type SceneId } from './score';
import { drive } from './stage';
import './story.css';

type From = { x: number; y: number; r: number } | null;
const WORLD = ['egg', 'moon', 'umbrella', 'orange', 'vinyl', 'eye'];

/** 逐字排开，字重由舞台上的圆决定。读屏软件读到的是整句。 */
const Glyphs = ({ text }: { text: string }) => (
  <>
    {[...text].map((ch, i) => (
      <i data-glyph-lit key={i}>
        {ch}
      </i>
    ))}
  </>
);
function Lit({ lines, children }: { lines: string[]; children?: ReactNode }) {
  return (
    <>
      <span className="sr-only">{lines.join('')}</span>
      <span className="lit" aria-hidden>
        {lines.map((line, i) => (
          <span className="line" key={i + line}>
            <Glyphs text={line} />
            {i === lines.length - 1 && children}
          </span>
        ))}
      </span>
    </>
  );
}
function Beat({ id, label, children }: { id: SceneId; label: string; children: ReactNode }) {
  return (
    <section className={'beat beat-' + id} data-beat={id} aria-label={label} tabIndex={-1}>
      {children}
    </section>
  );
}
export default function Story({
  space,
  reduced,
  onResume,
  onContact,
}: {
  space: string;
  reduced: boolean;
  onResume: () => void;
  onContact: (from: From) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const settings = useRef({ space, reduced });
  settings.current = { space, reduced };
  const [rail] = useState(createRail);
  const [index, setIndex] = useState(0);
  const [card, setCard] = useState(0);
  const [kind, setKind] = useState(0);
  const [held, setHeld] = useState(-1);
  const [typed, setTyped] = useState('设计');
  const [pair, setPair] = useState(['设', '计']);
  const [colors, setColors] = useState<string[][]>([]);
  const [said, setSaid] = useState('');
  const [flat, setFlat] = useState(false);
  const composing = useRef(false);
  const follow = useRef(false);
  const period = useRef<HTMLButtonElement>(null);
  const idea = LATER_LIST[index];
  const blank = card >= CARDS.length;

  useLayoutEffect(() => {
    rail.onLater = setIndex;
    rail.onCard = setCard;
    rail.onMatter = setKind;
    rail.onPoster = setHeld;
    rail.onPalette = (i, list) =>
      setColors((v) => {
        const next = [...v];
        next[i] = list;
        return next;
      });
    rail.onFlat = () => {
      setFlat(true);
      setPair(['设', '计']);
    };
    return drive(host.current!, rail, settings);
  }, [rail]);
  useLayoutEffect(() => {
    window.dispatchEvent(new Event('story-refresh'));
  }, [space, reduced]);
  useLayoutEffect(() => rail.collect(), [rail, card, index, kind, flat]);
  useEffect(() => {
    // 一路经过的不逐个播报，停下来才念。
    const timer = window.setTimeout(() => setSaid(LATER_LIST[index].name), 700);
    return () => window.clearTimeout(timer);
  }, [index]);

  useEffect(() => {
    const arrive = () => {
      if (!follow.current || host.current!.dataset.scene !== 'dream') return;
      follow.current = false;
      // 换场时新章节还没显出来，看得见了才接得住焦点。
      window.setTimeout(() => {
        if (document.activeElement === document.body)
          host.current?.querySelector<HTMLElement>('.beat-dream')?.focus({ preventScroll: true });
      }, 500);
    };
    window.addEventListener('story-scene', arrive);
    return () => window.removeEventListener('story-scene', arrive);
  }, []);
  useEffect(() => {
    if (held < 0) return;
    const back = (e: KeyboardEvent) => e.key === 'Escape' && rail.pick(-1);
    window.addEventListener('keydown', back);
    return () => window.removeEventListener('keydown', back);
  }, [rail, held]);

  const rename = (text: string) => {
    const next = twoOf(text);
    if (!next.length) return;
    setPair(next.length > 1 ? next : [next[0], next[0]]);
    rail.spell(next);
  };
  const keep = async () => {
    const blob = await rail.save();
    if (!blob) return;
    const url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = '一个圆.png';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const invite = () => {
    const r = period.current!.getBoundingClientRect();
    onContact({ x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 });
  };
  const word = blank ? '' : CARDS[card].name;

  return (
    <div className="story" ref={host}>
      {flat && (
        <div className="stills" aria-hidden>
          <img data-beat="form" src={asset('/images/later/still-form.webp')} alt="" />
          <img data-beat="matter" src={asset(`/images/later/still-matter-${kind}.webp`)} alt="" />
          {blank ? (
            <div data-beat="dream" className="blank" />
          ) : (
            <img data-beat="dream" src={asset(`/images/round/m/${CARDS[card].id}.webp`)} alt="" />
          )}
          <img data-beat="light" src={asset('/images/round/m/bubble.webp')} alt="" />
          <img
            data-beat="later"
            data-side={sideOf(index)}
            src={asset(`/images/later/m/${idea.id}.webp`)}
            alt=""
          />
        </div>
      )}
      <canvas className="passage" aria-hidden />

      <Beat id="me" label="我">
        <h2 className="hello">
          <span className="line">
            <Glyphs text="我是" />
            <b lang="en">{profile.name}</b>
            <Glyphs text="，" />
          </span>
          <span className="line">
            <Glyphs text="平面设计师。" />
          </span>
          <span className="line">
            <Glyphs text="给我一个" />
            <span className="sr-only">圆</span>
            <i className="full-stop" aria-hidden />
            <Glyphs text="，" />
          </span>
          <span className="line">
            <Glyphs text="还你一个" />
            <button
              type="button"
              className="chip"
              aria-label="世界，看看圆能变成什么"
              onClick={(e) => {
                // 键盘触发时，旧章节会失效，焦点要跟着到新的一章。
                follow.current = e.detail === 0;
                rail.to(STOPS.dream);
              }}
            >
              {WORLD.map((id, i) => (
                <img
                  key={id}
                  src={asset(`/images/round/m/${id}.webp`)}
                  alt=""
                  draggable={false}
                  style={{ '--i': i } as CSSProperties}
                />
              ))}
            </button>
            <Glyphs text="。" />
          </span>
        </h2>
        <div className="signature">
          <p>往下滚，看它能变成什么。</p>
          <button className="act" onClick={onResume}>
            <i /> 能力档案
          </button>
        </div>
      </Beat>

      <Beat id="form" label="设计，换个角度">
        <h2>
          <Lit lines={['换个角度，', '是另一个字。']} />
        </h2>
        <div className="note">
          <p>
            正面看是「{pair[0]}」，侧面看是「{pair[1]}」，都是同一块东西。
            {!flat && '拖动它转着看，或者换上你的两个字。'}
          </p>
          {!flat && (
            <div className="looks">
              <label className="two">
                <span className="sr-only">换两个字</span>
                <input
                  value={typed}
                  maxLength={8}
                  spellCheck={false}
                  autoComplete="off"
                  onFocus={(e) => e.target.select()}
                  onCompositionStart={() => (composing.current = true)}
                  onCompositionEnd={(e) => {
                    composing.current = false;
                    rename(e.currentTarget.value);
                  }}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    if (!composing.current) rename(e.target.value);
                  }}
                  onBlur={() => setTyped(pair.join(''))}
                />
              </label>
              {pair.map((ch, i) => (
                <button key={i} type="button" className="act" onClick={() => rail.turn(i)}>
                  <i /> {i ? '侧面' : '正面'}
                  <span className="sr-only">，{ch}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </Beat>

      <Beat id="poster" label="设计，海报墙">
        <h2>
          <Lit lines={['同一个圆，', '一墙海报。']} />
        </h2>
        <div className="note">
          <p>
            没有一张是提前画好的。圆挪到哪里，版面就重排到哪里。
            {held < 0
              ? '动动指针或手指，它们一起变；点一张，拿出来玩。'
              : '在画面里移动，喜欢哪一版，点一下定住。'}
          </p>
          <div className="looks">
            {held < 0 ? (
              <>
                <button type="button" className="act" onClick={() => rail.reprint()}>
                  <i /> 换一墙
                </button>
                <button type="button" className="act" onClick={() => rail.pick()}>
                  <i /> 抽一张
                </button>
              </>
            ) : (
              <>
                <button type="button" className="act" onClick={() => void keep()}>
                  <i /> 拿走这张
                </button>
                <button type="button" className="act" onClick={() => rail.pick(-1)}>
                  <i /> 放回去
                </button>
                <button type="button" className="act" onClick={() => rail.pick()}>
                  <i /> 挪一下圆
                </button>
              </>
            )}
          </div>
        </div>
      </Beat>

      <Beat id="matter" label="设计，圆的脾气">
        <h2>
          <Lit lines={['圆的，', '也有脾气。']} />
        </h2>
        <div className="note">
          <p className="temper" key={kind}>
            <b>{MATTERS[kind].name}</b>
            {MATTERS[kind].text}
          </p>
          <div className="looks" role="group" aria-label="换一种材质">
            {MATTERS.map((m, i) => (
              <button
                key={m.name}
                type="button"
                className="act"
                aria-pressed={kind === i}
                onClick={() => rail.matter(i)}
              >
                <i /> {m.name}
              </button>
            ))}
          </div>
        </div>
      </Beat>

      <Beat id="dream" label="联想">
        <h2>
          {blank ? (
            <Lit lines={['剩下的，', '你来想。']} key="blank" />
          ) : (
            <>
              <Lit lines={['一个圆，', '可以是']} />
              <span className="guess" key={word}>
                <Lit lines={[word]} />
              </span>
            </>
          )}
        </h2>
        <div className="note">
          {blank ? (
            <p>三十种答案翻完了，圆又空了出来。</p>
          ) : (
            <p>
              我只给 AI 一个圆，剩下的由它想。
              {!flat && '按住画面，它会一直想下去。'}
            </p>
          )}
        </div>
      </Beat>

      <Beat id="light" label="白光里的颜色">
        <h2>
          <Lit lines={['白的，', '拆开是所有颜色。']} />
        </h2>
        <p className="under">一束白光里，本来就什么颜色都有。{!flat && '拖动它，转着看。'}</p>
      </Beat>

      <Beat id="later" label="还没发生的设计">
        <p className="sr-only" role="status">
          {said}
        </p>
        <div className="caption" data-side={sideOf(index)}>
          <b className="year" key={idea.year} aria-hidden>
            <Glyphs text={idea.year} />
          </b>
          <div className="reason">
            <p className="count">
              还没发生的设计 {index + 1}／{LATER_LIST.length}
            </p>
            <h2>
              <span className="sr-only">{idea.year} 年，</span>
              {idea.name}
            </h2>
            <p>{idea.text}</p>
            <ul className="tones" aria-hidden>
              {(colors[index] ?? []).map((c) => (
                <li key={c} style={{ background: c }} />
              ))}
            </ul>
            {!flat && (
              <button className="act" onClick={() => rail.burst()}>
                <i /> 拆开再拼
              </button>
            )}
          </div>
        </div>
        <ol className="work-moons" aria-label="七件还没发生的设计">
          {LATER_LIST.map((item, i) => (
            <li key={item.id}>
              <button
                aria-label={`${item.year}，${item.name}`}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => rail.to(laterStop(i))}
              >
                <img
                  src={asset(`/images/later/m/${item.id}.webp`)}
                  alt=""
                  loading="lazy"
                  draggable={false}
                />
              </button>
            </li>
          ))}
        </ol>
      </Beat>

      <Beat id="contact" label="联系">
        <h2>
          <Lit lines={['轮到你的', '项目了']}>
            <button ref={period} type="button" className="period" tabIndex={-1} onClick={invite} />
          </Lit>
        </h2>
        <div className="end">
          <p>前面那些还没发生。已经发生的，都在作品全景里。</p>
          <button className="act act-big" onClick={invite}>
            <i /> 写一封邀约
          </button>
          <nav aria-label="接着看">
            <button className="quiet" onClick={() => navigateScene('works')}>
              作品全景
            </button>
            <button className="quiet" onClick={onResume}>
              能力档案
            </button>
            <button className="quiet" onClick={() => navigateScene('hero')}>
              回到开场
            </button>
          </nav>
        </div>
      </Beat>
    </div>
  );
}
