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
import { projects } from '../../data/projects.js';
import { profile } from '../../data/profile.js';
import { splitTitle } from '../reader/map';
import { CARDS, PASSAGE, PLATE, REEL, SHOT } from './assets';
import { sideOf } from './pose';
import { createRail } from './rail';
import { FRAMES, STOPS, workStop, type SceneId } from './score';
import { drive } from './stage';
import './story.css';

type Work = (typeof projects)[number];
export type OpenWork = (work: Work, from: DOMRect | null) => void;
type From = { x: number; y: number; r: number } | null;

const STOPS_F = ['16', '11', '8', '5.6', '4', '2.8', '2', '1.4'];
/** 开口大小换成光圈值：每开大一挡，数字除以根号二。 */
const fNumber = (open: number) => {
  const i = Math.round(Math.min(1, Math.max(0, open)) * (STOPS_F.length - 1));
  return 'f/' + STOPS_F[i];
};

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
    <section className={'beat beat-' + id} data-beat={id} aria-label={label}>
      {children}
    </section>
  );
}
/** 句子里的小画面，点一下就去那一章。 */
function Chip({
  to,
  label,
  images,
  onGo,
}: {
  to: SceneId;
  label: string;
  images: string[];
  onGo: (id: SceneId) => void;
}) {
  return (
    <button type="button" className={'chip chip-' + to} aria-label={label} onClick={() => onGo(to)}>
      {images.map((src, i) => (
        <img
          key={src}
          src={asset(src)}
          alt=""
          draggable={false}
          style={{ '--i': i, '--n': images.length } as CSSProperties}
        />
      ))}
    </button>
  );
}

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
  onContact: (from: From) => void;
  onWork: OpenWork;
}) {
  const host = useRef<HTMLDivElement>(null);
  const settings = useRef({ space, reduced });
  settings.current = { space, reduced };
  const [rail] = useState(createRail);
  const [index, setIndex] = useState(0);
  const [card, setCard] = useState(0);
  const [frame, setFrame] = useState(0);
  const [iris, setIris] = useState(0.74);
  const [look, setLook] = useState('');
  const [colors, setColors] = useState<string[][]>([]);
  const [said, setSaid] = useState('');
  const [flat, setFlat] = useState(false);
  const period = useRef<HTMLButtonElement>(null);
  const work = projects[index];
  const real = card >= CARDS.length;

  useLayoutEffect(() => {
    rail.onWork = setIndex;
    rail.onCard = setCard;
    rail.onFrame = setFrame;
    rail.onIris = setIris;
    rail.onTint = () => setLook('');
    rail.onPalette = (i, list) =>
      setColors((v) => {
        const next = [...v];
        next[i] = list;
        return next;
      });
    rail.onFlat = () => setFlat(true);
    return drive(host.current!, rail, settings);
  }, [rail]);
  useLayoutEffect(() => {
    window.dispatchEvent(new Event('story-refresh'));
  }, [space, reduced]);
  useLayoutEffect(() => rail.collect(), [rail, card, index, flat]);
  useEffect(() => {
    // 松开滑杆后，继续滚动就交还给滚轮。
    const release = () => rail.iris(null);
    window.addEventListener('scroll', release, { passive: true });
    return () => window.removeEventListener('scroll', release);
  }, [rail]);
  useEffect(() => {
    // 一路经过的作品不逐个播报，停下来才念。
    const timer = window.setTimeout(() => setSaid(projects[index].title), 700);
    return () => window.clearTimeout(timer);
  }, [index]);

  const go = (id: SceneId) => rail.to(STOPS[id]);
  const grade = (name: string, x: number, y: number) => {
    setLook(name);
    rail.tint(x, y);
  };
  const invite = () => {
    const r = period.current!.getBoundingClientRect();
    onContact({ x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 });
  };
  const word = real ? '' : CARDS[card].name;

  return (
    <div className="story" ref={host}>
      {flat && (
        <div className="stills" aria-hidden>
          <img data-beat="lens" src={asset(SHOT.src)} alt="" loading="lazy" />
          <div
            data-beat="cut"
            style={{
              backgroundImage: `url("${asset(REEL.small)}")`,
              backgroundPosition: `${(frame % REEL.cols) * 20}% ${(Math.floor(frame / REEL.cols) * 100) / 3}%`,
            }}
          />
          <div
            data-beat="grade"
            style={{
              backgroundImage: `url("${asset(REEL.small)}")`,
              backgroundPosition: '100% 100%',
            }}
          />
          <img
            data-beat="dream"
            src={asset(real ? PLATE.src : `/images/round/m/${CARDS[card].id}.webp`)}
            alt=""
            loading="lazy"
          />
          <img data-beat="color" src={asset(PLATE.src)} alt="" loading="lazy" />
          <img
            data-beat="pieces"
            data-side={sideOf(index)}
            src={asset(work.cover)}
            alt=""
            loading="lazy"
          />
        </div>
      )}
      <canvas className="passage" aria-hidden />
      <div className="f-scale" aria-hidden>
        {STOPS_F.map((f, i) => (
          <b key={f} style={{ '--k': i } as CSSProperties}>
            {f}
          </b>
        ))}
      </div>

      <Beat id="me" label="我">
        <h2 className="hello">
          <span className="line">
            <Glyphs text="我是" />
            <b lang="en">{profile.name}</b>
            <Glyphs text="，" />
          </span>
          <span className="line">
            <span className="phrase">
              <Glyphs text="做平面" />
              <Chip to="type" label="看平面" images={projects.map((p) => p.cover)} onGo={go} />
              <Glyphs text="，" />
            </span>
            <span className="phrase">
              <Glyphs text="拍照片" />
              <Chip
                to="lens"
                label="看摄影"
                images={[SHOT.src, '/images/panorama/07-03.webp', '/images/panorama/02-01.webp']}
                onGo={go}
              />
              <Glyphs text="，" />
            </span>
          </span>
          <span className="line">
            <span className="phrase">
              <Glyphs text="剪片子" />
              <Chip
                to="cut"
                label="看剪辑"
                images={[
                  '/images/about-crops/ceremony.webp',
                  '/images/about-crops/corridor.webp',
                  '/images/about-crops/detail.webp',
                ]}
                onGo={go}
              />
              <Glyphs text="。" />
            </span>
            <span className="phrase">
              <b lang="en">AI</b>
              <Chip
                to="dream"
                label="看 AI"
                images={['moon', 'egg', 'umbrella', 'orange'].map(
                  (id) => `/images/round/m/${id}.webp`,
                )}
                onGo={go}
              />
              <Glyphs text="是搭档，" />
            </span>
          </span>
          <span className="line">
            <Glyphs text="主意还是我拿" />
            <span className="sr-only">。</span>
            <i className="full-stop" aria-hidden />
          </span>
        </h2>
        <div className="signature">
          <p>{profile.title}</p>
          <button className="act" onClick={onResume}>
            <i /> 能力档案
          </button>
        </div>
      </Beat>

      <Beat id="type" label="手艺，排版">
        <h2 className="sr-only">{PASSAGE.headline}</h2>
        <p className="sr-only">{PASSAGE.text.slice(PASSAGE.headline.length)}</p>
        <p className="under">
          <b>品牌与平面设计</b>
          这段话是七件作品各自的设计理由。{!flat && '圆走到哪，字就让到哪。'}
        </p>
      </Beat>

      <Beat id="lens" label="手艺，摄影">
        <h2>
          <Lit lines={['对焦，', '是取舍。']} />
        </h2>
        <div className="note">
          <b>摄影与摄像</b>
          <p>
            光圈开大，背景就化开，只剩一样东西是清楚的。
            {!flat && '指着画面里的任何地方，焦点会跟过去。'}
          </p>
          {!flat && (
            <label className="dial">
              <span>{fNumber(iris)}</span>
              <input
                type="range"
                min={0.06}
                max={1}
                step={0.01}
                value={iris}
                aria-label="光圈"
                aria-valuetext={fNumber(iris)}
                style={{ '--at': (iris - 0.06) / 0.94 } as CSSProperties}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setIris(v);
                  rail.iris(v);
                }}
              />
            </label>
          )}
        </div>
      </Beat>

      <Beat id="cut" label="手艺，剪辑">
        <h2>
          <Lit lines={['下刀，', '是时机。']} />
        </h2>
        <div className="note">
          <b>剪辑与专业调色</b>
          <p>二十四格画面，取自七件作品。{!flat && '拨动片盘，停在你想下刀的那一格。'}</p>
          {!flat && (
            <label className="dial">
              <span>
                {frame + 1}
                <small>／{FRAMES}</small>
              </span>
              <input
                type="range"
                min={0}
                max={FRAMES - 1}
                step={1}
                value={frame}
                aria-label="画格"
                aria-valuetext={`第 ${frame + 1} 格，出自${projects[REEL.from[frame] - 1].title}`}
                style={{ '--at': frame / (FRAMES - 1) } as CSSProperties}
                onChange={(e) => rail.frame(Number(e.target.value))}
              />
            </label>
          )}
          <p className="credit">出自《{projects[REEL.from[frame] - 1].title}》</p>
        </div>
      </Beat>

      <Beat id="grade" label="手艺，调色">
        <h2>
          <Lit lines={['调色，', '是分寸。']} />
        </h2>
        <div className="note">
          <b>剪辑与专业调色</b>
          <p>
            {!flat && '把光点推向一种颜色，'}亮部跟过去，暗部往反方向退。
            {!flat && '外圈是每种颜色在画面里的分量。'}
          </p>
          {!flat && (
            <div className="looks" role="group" aria-label="调色方向">
              {(
                [
                  ['冷', -0.5, -0.3],
                  ['暖', 0.62, 0.34],
                  ['绿', -0.3, 0.6],
                  ['原片', 0, 0],
                ] as const
              ).map(([name, x, y]) => (
                <button
                  key={name}
                  type="button"
                  className="act"
                  aria-pressed={look === name}
                  onClick={() => grade(name, x, y)}
                >
                  <i /> {name}
                </button>
              ))}
            </div>
          )}
        </div>
      </Beat>

      <Beat id="dream" label="联想">
        <h2 data-real={real || undefined}>
          {real ? (
            <Lit lines={['也可以是', '真的一盘菜。']} key="real" />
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
          <b>AI 创意工作流</b>
          {real ? (
            <p>前面的都是想象。这一盘潮式鱼饭卷，出自《春馔》。</p>
          ) : (
            <p>
              我只给 AI 一个圆，剩下的由它想。
              {!flat && '按住画面，它会一直想下去；松手，就是选中。'}
            </p>
          )}
        </div>
      </Beat>

      <Beat id="color" label="作品的颜色">
        <h2>
          <Lit lines={['七件作品，', '散开是这些颜色。']} />
        </h2>
        <p className="under">
          每一粒都是作品里的一个像素，按色相、饱和度和明度排好。{!flat && '拖动它，转着看。'}
        </p>
      </Beat>

      <Beat id="pieces" label="作品">
        <button
          className="print-hit"
          tabIndex={-1}
          aria-hidden
          onClick={() => onWork(work, rail.rect())}
        />
        <p className="sr-only" role="status">
          {said}
        </p>
        <div className="caption" data-side={sideOf(index)}>
          <h2>
            <Lit lines={splitTitle(work.title)} key={work.id} />
          </h2>
          <div className="reason">
            <p className="work-en" lang="en">
              {work.en}
            </p>
            <p>{work.decision}</p>
            <ul className="tones" aria-label="取自画面的颜色">
              {(colors[index] ?? []).map((c) => (
                <li key={c} style={{ background: c }}>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
            <button className="act" onClick={() => onWork(work, rail.rect())}>
              <i /> 读完整长图
            </button>
          </div>
        </div>
        <ol className="work-moons" aria-label="七件作品">
          {projects.map((item, i) => (
            <li key={item.id}>
              <button
                aria-label={item.title}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => rail.to(workStop(i))}
              >
                <img src={asset(item.cover)} alt="" loading="lazy" draggable={false} />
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
