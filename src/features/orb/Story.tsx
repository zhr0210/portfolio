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
import { NOTES as notes, profile } from '../../data/profile.js';
import { splitTitle } from '../reader/map';
import { LAYERS } from './assets';
import { createRail } from './rail';
import { STEPS, workStop, type SceneId } from './score';
import { drive } from './stage';
import './story.css';

const NOTES: Record<string, string> = notes;
type Work = (typeof projects)[number];
export type OpenWork = (work: Work, from: DOMRect | null) => void;
type From = { x: number; y: number; r: number } | null;

/** 逐字排开，字重由舞台上的光决定。读屏软件读到的是整句。 */
function Lit({ lines, children }: { lines: string[]; children?: ReactNode }) {
  return (
    <>
      <span className="sr-only">{lines.join('')}</span>
      <span className="lit" aria-hidden>
        {lines.map((line, i) => (
          <span className="line" key={i + line}>
            {[...line].map((ch, j) => (
              <i data-glyph-lit key={j}>
                {ch}
              </i>
            ))}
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
const PHASES: [number, string][] = [
  [0, '全是噪声。'],
  [6, '有光了。'],
  [13, '山先出来。'],
  [20, '人站上来了。'],
  [28, '可以停了。'],
];
const phaseAt = (step: number) =>
  PHASES.reduce((found, [from, text]) => (step >= from ? text : found), '');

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
  const [said, setSaid] = useState('');
  const [step, setStep] = useState(0);
  const [flat, setFlat] = useState(false);
  const [layer, setLayer] = useState(2);
  const [picks, setPicks] = useState([0, 0, 0]);
  const [shown, setShown] = useState([true, true, true]);
  const period = useRef<HTMLButtonElement>(null);
  const work = projects[index];
  const phase = phaseAt(step);

  useLayoutEffect(() => {
    rail.onWork = setIndex;
    rail.onStep = setStep;
    rail.onFlat = () => setFlat(true);
    rail.onChoose = (i) => {
      setLayer(i);
      rail.choose(i);
    };
    return drive(host.current!, rail, settings);
  }, [rail]);
  useLayoutEffect(() => {
    window.dispatchEvent(new Event('story-refresh'));
  }, [space, reduced]);
  useLayoutEffect(() => rail.collect(), [rail, phase, index, flat]);
  useEffect(() => {
    // 松开滑杆后，继续滚动就交还给滚轮。
    const release = () => rail.step(null);
    window.addEventListener('scroll', release, { passive: true });
    return () => window.removeEventListener('scroll', release);
  }, [rail]);

  useEffect(() => {
    // 一路经过的作品不逐个播报，停下来才念。
    const timer = window.setTimeout(() => setSaid(projects[index].title), 700);
    return () => window.clearTimeout(timer);
  }, [index]);

  const redraw = async (option: number) => {
    if (option === picks[layer]) return;
    const mark = (value: number) => setPicks((v) => v.map((n, i) => (i === layer ? value : n)));
    mark(option);
    if (!shown[layer]) toggle(layer, true);
    mark(await rail.redraw(layer, option));
  };
  const toggle = (i: number, on: boolean) => {
    setShown((v) => v.map((n, k) => (k === i ? on : n)));
    rail.toggle(i, on);
  };
  const invite = () => {
    const r = period.current!.getBoundingClientRect();
    onContact({ x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 });
  };
  return (
    <div className="story" ref={host}>
      {flat && (
        <div className="stills" aria-hidden>
          <img data-beat="profile" src={asset('/images/optimized/portrait-light.webp')} alt="" />
          <div
            data-beat="diffuse"
            style={{
              backgroundImage: `url("${asset('/images/orb/steps-m.webp')}")`,
              backgroundSize: '600%',
              backgroundPosition: `${(step % 6) * 20}% ${Math.floor(step / 6) * 20}%`,
            }}
          />
          <div data-beat="layers">
            {LAYERS.map((l, i) => (
              <img
                key={l.name}
                src={asset(l.options[picks[i]].src)}
                alt=""
                loading="lazy"
                style={{ opacity: shown[i] ? 1 : 0 }}
              />
            ))}
          </div>
          <img data-beat="world" src={asset('/images/orb/world-m.webp')} alt="" loading="lazy" />
          <img data-beat="planet" src={asset('/images/orb/planet.webp')} alt="" loading="lazy" />
          <img data-beat="rolls" src={asset(work.cover)} alt="" loading="lazy" />
        </div>
      )}

      <Beat id="profile" label="人">
        <h2>
          <Lit lines={['光在哪，', '人就在哪。']} />
        </h2>
        <div className="who">
          <p className="who-name">
            <b lang="en">{profile.name}</b>
            <span>{profile.title}</span>
          </p>
          <ul>
            {profile.skills.map((s) => (
              <li key={s}>
                <b>{s}</b>
                <span>{NOTES[s]}</span>
              </li>
            ))}
          </ul>
          <button className="act" onClick={onResume}>
            <i /> 能力档案
          </button>
        </div>
        {!flat && <p className="hint">移动光球，给我换一种光。明暗由深度图实时算出。</p>}
      </Beat>

      <Beat id="diffuse" label="噪声">
        <h2>
          <Lit lines={[phase]} key={phase} />
        </h2>
        <div className="steps">
          <p>
            这是一次真实的去噪，{STEPS} 步，每一步都留了档。AI
            能一直画下去，我的工作是决定在哪一步停。
          </p>
          {!flat && (
            <label>
              <span>
                第 <b>{step}</b> 步
              </span>
              <input
                type="range"
                min={0}
                max={STEPS}
                step={1}
                value={step}
                aria-label="去噪步数"
                aria-valuetext={`第 ${step} 步，共 ${STEPS} 步`}
                style={{ '--at': step / STEPS } as CSSProperties}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setStep(v);
                  rail.step(v);
                }}
              />
            </label>
          )}
        </div>
      </Beat>

      <Beat id="layers" label="分层">
        <h2>
          <Lit lines={['一张图，', '拆成三张。']} />
        </h2>
        <div className="peel">
          <p>天、山、人各占一层。选一层重画，另外两层原样不动。</p>
          <div className="peel-tabs" role="group" aria-label="选择图层">
            {LAYERS.map((l, i) => (
              <button
                key={l.name}
                type="button"
                aria-pressed={layer === i}
                onClick={() => rail.onChoose(i)}
              >
                {l.name}
              </button>
            ))}
          </div>
          <div className="peel-options" role="group" aria-label={`重画「${LAYERS[layer].name}」`}>
            {LAYERS[layer].options.map((o, i) => (
              <button
                key={o.src}
                type="button"
                className="act"
                aria-pressed={picks[layer] === i}
                onClick={() => void redraw(i)}
              >
                <i /> {o.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="quiet"
            aria-pressed={!shown[layer]}
            onClick={() => toggle(layer, !shown[layer])}
          >
            {shown[layer] ? `藏起「${LAYERS[layer].name}」` : `放回「${LAYERS[layer].name}」`}
          </button>
          <small>候选由本机的 Stable Diffusion 逐层生成后存好，这里负责切换。</small>
        </div>
      </Beat>

      <Beat id="world" label="世界">
        <h2>
          <Lit lines={['再往外，', '画面没有边。']} />
        </h2>
        <p className="aside">
          原图只占正前方一小块，四周、头顶和脚下由 AI 一格一格补齐。
          {!flat && '拖动画面，回头看看。'}
        </p>
      </Beat>

      <Beat id="planet" label="世界，合拢">
        <h2>
          <Lit lines={['以后的平面，', '可以走进去。']} />
        </h2>
        <p className="aside">同一张全景，换一个镜头，就是一颗星球。</p>
      </Beat>

      <Beat id="rolls" label="长卷">
        <button
          className="reel-hit"
          tabIndex={-1}
          aria-hidden
          onClick={() => onWork(work, rail.rect())}
        />
        <p className="sr-only" role="status">
          {said}
        </p>
        <div className="swap">
          <h2>
            <Lit lines={splitTitle(work.title)} key={work.id} />
          </h2>
          <p className="work-en" lang="en">
            {work.en}
          </p>
          <p className="work-why">{work.decision}</p>
          <button className="act" onClick={() => onWork(work, rail.rect())}>
            <i /> 读完整长图
          </button>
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
