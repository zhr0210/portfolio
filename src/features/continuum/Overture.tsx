import { useRef, type PointerEvent } from 'react';
import { asset } from '../../lib/assets.js';
import Icon from '../../components/Icon.jsx';
import { profile } from '../../data/profile.js';
import { navigateScene } from '../../lib/ui.js';
import { still } from './Controls';

type Bio = { onResume: () => void };
export function Overture({ onResume }: Bio) {
  const surface = useRef<HTMLElement>(null);
  const follow = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || !surface.current) return;
    const r = surface.current.getBoundingClientRect();
    surface.current.style.setProperty('--focus-x', String((e.clientX - r.left) / r.width - 0.5));
    surface.current.style.setProperty('--focus-y', String((e.clientY - r.top) / r.height - 0.5));
  };
  return (
    <section
      className="overture"
      id="scene-profile"
      ref={surface}
      data-flow
      onPointerMove={follow}
      onPointerLeave={() => {
        surface.current?.style.removeProperty('--focus-x');
        surface.current?.style.removeProperty('--focus-y');
      }}
      aria-labelledby="overture-title"
    >
      <div className="light-well" aria-hidden>
        <img src={asset(still('threshold'))} draggable={false} alt="" decoding="async" />
        <div className="light-leak" />
        <svg viewBox="0 0 960 640" preserveAspectRatio="xMidYMid slice" className="dust">
          {Array.from({ length: 82 }, (_, n) => (
            <circle
              key={n}
              cx={480 + Math.sin(n * 19.71) * (32 + n * 3.6)}
              cy={23 + ((n * 137) % 501)}
              r={0.3 + (n % 7) * 0.11}
              opacity={0.13 + (n % 5) * 0.06}
            />
          ))}
        </svg>
      </div>
      <div className="passage-type">
        <p className="j-meta">
          Kilian Zhou <span /> Visual practice
        </p>
        <h2 id="overture-title">
          <span>Still</span>
          <em>Motion</em>
        </h2>
      </div>
      <div className="passage-voice">
        <p>
          拍照时，我等光落下。
          <br />
          做设计和剪辑时，我决定它停留多久。
        </p>
        <button onClick={onResume} className="quiet-link">
          关于我的工作 <Icon name="diagonal" size={16} />
        </button>
      </div>
      <div className="passage-side j-meta">
        <span>01 &nbsp; / &nbsp; 06</span>
        <span>AI 习作 &nbsp; · &nbsp; 光隙</span>
      </div>
    </section>
  );
}
export function Closing({
  onResume,
  onContact,
}: Bio & { onContact: (data: { initialType: string }) => void }) {
  return (
    <section className="closing-field" id="scene-footer" data-flow aria-labelledby="closing-title">
      <img
        loading="lazy"
        src={asset(still('exit'))}
        alt="植物围成的小径，尽头泛着暖光"
        className="closing-image"
      />
      <div className="closing-top j-meta">
        <button className="quiet-link" onClick={onResume}>
          Kilian Zhou <Icon name="diagonal" size={15} />
        </button>
        <button className="quiet-link" onClick={() => navigateScene('hero')}>
          回到开场 <span>↑</span>
        </button>
      </div>
      <div className="closing-body">
        <p>从你脑海里的一个画面开始。</p>
        <h2 id="closing-title">
          <button
            className="closing-start"
            onClick={() => onContact({ initialType: '其他创意合作' })}
          >
            <span>
              Let’s <i>talk</i>
            </span>
            <Icon name="diagonal" size={92} />
          </button>
        </h2>
        <button className="closing-hint" onClick={() => onContact({ initialType: '其他创意合作' })}>
          写一份合作邀约
        </button>
      </div>
      <div className="closing-directions">
        {profile.skills.map((type: string) => (
          <button key={type} onClick={() => onContact({ initialType: type })}>
            {type}
            <Icon name="diagonal" size={13} />
          </button>
        ))}
      </div>
      <div className="closing-mark j-meta">
        <span>© Kilian Zhou</span>
        <span>06 &nbsp; / &nbsp; 06</span>
      </div>
    </section>
  );
}
