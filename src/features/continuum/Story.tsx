import { useRef, useState, type ReactNode } from 'react';
import Icon from '../../components/Icon.jsx';
import { asset } from '../../lib/assets.js';
import { profile } from '../../data/profile.js';
import { projects } from '../../data/projects.js';
import { chapterAt, range, sceneFrame, pageStyle, type SceneId } from './timeline';
import { Corners, corridor, num, Scrubber, styleVars } from './Controls';
import { Practice } from './Practice';
import { Lab } from './Lab';
import './story.css';

type Props = {
  progress: number;
  active: boolean;
  reduced: boolean;
  onWork: (id: number) => void;
  onResume: () => void;
  onContact: (seed: { initialType: string }) => void;
};
const steps = [
  [
    '取景',
    '把视线引向尽头的光',
    '我把消失点留在中轴上。裁掉两侧的壁灯，视线就会沿着地毯一直走到尽头。',
  ],
  [
    '字阶',
    '让文字避开消失点',
    '标题往侧边退，让出最亮的区域。放大「空间」两个字，说明文字就可以再轻一点。',
  ],
  [
    '节奏',
    '用重复与留白安排停顿',
    '墙、灯、门沿同一条线重复。排长图时我也保留这样的间隔，让人知道在哪里停一下。',
  ],
];
const markers: Record<string, string> = {
  profile: '观看',
  method: '编排',
  archive: '实践',
  ai: '探索',
  evidence: '作品',
  footer: '合作',
};

function Perspective({ local, onResume }: { local: number; onResume: () => void }) {
  const [crop, setCrop] = useState<number | null>(null);
  const aperture = crop ?? 0.28 + range(0.1, 0.87, local) * 0.56;
  return (
    <div className="ct-layout perspective">
      <div className="ct-copy">
        <span className="ct-eyebrow">01 / Perspective</span>
        <h2>
          你先看见光，
          <br />
          还是走廊？
        </h2>
        <p>
          我想留下的，是沿着走廊走向光的那几秒。
          <br className="ct-break" />
          换一个取景框，同一张照片就有了不同的时间感。
        </p>
        <button className="ct-link" onClick={onResume}>
          Kilian Zhou<span>个人档案</span>
          <Icon name="diagonal" size={17} />
        </button>
      </div>
      <div className="perspective-studio">
        <Scrubber
          label="左右拖动调整取景宽度"
          className="viewfinder"
          value={aperture}
          onChange={setCrop}
          style={styleVars({ '--inset': (1 - aperture) * 33 + '%', '--push': 1 + local * 0.06 })}
        >
          <img src={asset(corridor)} alt="走廊尽头的日光" draggable={false} />
          <span className="finder-focus">
            <img src={asset(corridor)} alt="" draggable={false} />
            <Corners />
            <span className="finder-cross">+</span>
          </span>
          <span className="finder-ruler" aria-hidden />
        </Scrubber>
        <div className="study-caption">
          <span>↔ 拖动取景框</span>
          <span>FRAME &nbsp; / &nbsp; {num(Math.round(aperture * 100))}</span>
        </div>
      </div>
      <span className="perspective-type" aria-hidden>
        PERSPECTIVE
      </span>
    </div>
  );
}

function Composition({ local }: { local: number }) {
  const [focus, setFocus] = useState(0);
  const [spread, setSpread] = useState<number | null>(null);
  const depth = spread ?? 0.17 + 0.8 * range(0.02, 0.46, local) - 0.28 * range(0.74, 1, local);
  return (
    <div className="ct-layout composition">
      <div className="ct-copy">
        <span className="ct-eyebrow">02 / Composition</span>
        <h2>
          同一张图，
          <br />
          三种读法。
        </h2>
        <p aria-live="polite">{steps[focus][2]}</p>
        <div className="ct-decisions">
          {steps.map(([name, detail], i) => (
            <button
              key={name}
              aria-pressed={focus === i}
              onClick={() => {
                setFocus(i);
                setSpread([0.72, 1, 0.89][i]);
              }}
            >
              <small>{num(i + 1)}</small>
              <strong>{name}</strong>
              <span>{detail}</span>
              <Icon size={15} name="arrow" />
            </button>
          ))}
        </div>
      </div>
      <div className="composite-studio" data-focus={focus}>
        <Scrubber
          className="composite"
          label="左右拖动，分解或合并画面"
          value={depth}
          onChange={setSpread}
          style={styleVars({ '--spread': depth })}
        >
          <div className="composition-shadow" />
          <div className="composition-plane rhythm-plane">
            <span className="plane-grid" />
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="composition-plane image-plane">
            <img src={asset(corridor)} alt="取景、字阶和节奏的三层构成" draggable={false} />
            <Corners />
          </div>
          <div className="composition-plane type-plane">
            <span className="plane-grid" />
            <Corners />
            <b>空间</b>
            <span className="type-lines" />
          </div>
        </Scrubber>
        <div className="study-caption">
          <span>↔ 拖动拆解构图</span>
          <span>COMPOSE &nbsp; / &nbsp; {num(Math.round(depth * 100))}</span>
        </div>
      </div>
    </div>
  );
}

function Evidence({ onWork, local }: { onWork: Props['onWork']; local: number }) {
  const [chosen, choose] = useState(
    Math.max(
      0,
      projects.findIndex((p) => p.id === 5),
    ),
  );
  const touching = useRef(false);
  const project = projects[chosen];
  return (
    <div className="ct-layout evidence">
      <div className="ct-copy">
        <span className="ct-eyebrow">05 / Selected work</span>
        <h2>
          七件作品，
          <br />
          七个取舍。
        </h2>
        <p>一张长图里，哪句话先说，哪张照片值得多停一秒？这里是我给出的七个答案。</p>
      </div>
      <div
        className="proof-strip"
        role="group"
        aria-label="选择作品查看设计取舍"
        style={styleVars({ '--reveal': range(-0.1, 0.45, local) })}
      >
        {projects.map((p, i) => (
          <button
            key={p.id}
            style={styleVars({
              '--index': i,
              '--lean': [-6, -3, 4, -4, 1, 5, -2][i % 7] + 'deg',
              '--lift': [2, -3, 5, -4, 4, 1, -2][i % 7] + '%',
            })}
            aria-label={p.title}
            aria-pressed={chosen === i}
            onPointerDown={(e) => {
              touching.current = e.pointerType === 'touch';
            }}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') choose(i);
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(':focus-visible')) choose(i);
            }}
            onClick={(e) => {
              if (touching.current && e.detail !== 0 && chosen !== i) {
                choose(i);
                return;
              }
              onWork(p.id);
            }}
          >
            <span className="proof-print">
              <img src={asset(p.cover)} alt={p.title + '封面'} draggable={false} />
            </span>
            <span className="proof-name">
              <small>{num(p.id)}</small>
              {p.title}
            </span>
          </button>
        ))}
      </div>
      <button
        className="proof-caption"
        aria-label={'阅读' + project.title + '完整作品'}
        onClick={() => onWork(project.id)}
      >
        <strong>{project.title}</strong>
        <span>{project.decision || project.description}</span>
        <Icon name="arrow" size={26} />
      </button>
    </div>
  );
}
function Closing({ onContact, onResume }: Pick<Props, 'onContact' | 'onResume'>) {
  const [type, select] = useState(profile.skills[0]);
  return (
    <div className="ct-layout closing">
      <div className="ct-copy">
        <span className="ct-eyebrow">06 / Next frame</span>
        <h2>
          下一帧，
          <br />
          一起完成。
        </h2>
        <button className="ct-link" onClick={onResume}>
          Kilian Zhou <span>个人档案</span>
          <Icon name="diagonal" size={18} />
        </button>
      </div>
      <div className="closing-brief">
        <p>这一次，你想让人记住什么？</p>
        <div className="closing-options" role="group" aria-label="合作方向">
          {profile.skills.map((name, i) => (
            <button key={name} aria-pressed={type === name} onClick={() => select(name)}>
              <small>{num(i + 1)}</small>
              {name}
              <i />
            </button>
          ))}
        </div>
        <button className="closing-contact" onClick={() => onContact({ initialType: type })}>
          写一份合作邀约 <Icon size={32} name="diagonal" />
        </button>
      </div>
    </div>
  );
}

export function Story({ progress: p, active, reduced, onWork, onResume, onContact }: Props) {
  const chapter = chapterAt(p);
  const section = (id: SceneId, render: (local: number) => ReactNode) => {
    const frame = sceneFrame(id, p, reduced);
    if (frame.opacity === 0) return null;
    return (
      <section
        key={id}
        className="ct-section"
        data-scene={id}
        inert={!active || !frame.current}
        aria-hidden={!active || !frame.current}
        style={pageStyle(frame.shift)}
      >
        {render(frame.local)}
      </section>
    );
  };
  const atmosphere = 1 - sceneFrame('hero', p, reduced).opacity;
  return (
    <div className="ct-story">
      {atmosphere > 0 && <div className="ct-atmosphere" style={{ opacity: atmosphere }} />}
      {section('profile', (local) => (
        <Perspective local={local} onResume={onResume} />
      ))}
      {section('method', (local) => (
        <Composition local={local} />
      ))}
      {section('archive', (local) => (
        <Practice local={local} reduced={reduced} />
      ))}
      <Lab progress={p} active={active} reduced={reduced} />
      {section('evidence', (local) => (
        <Evidence local={local} onWork={onWork} />
      ))}
      {section('footer', () => (
        <Closing onContact={onContact} onResume={onResume} />
      ))}
      {chapter !== 'hero' && (
        <div className="ct-act-track" aria-hidden>
          <span>{markers[chapter]}</span>
          <div>
            <i style={{ transform: 'scaleX(' + p + ')' }} />
          </div>
          <span>CONTINUUM</span>
        </div>
      )}
    </div>
  );
}
