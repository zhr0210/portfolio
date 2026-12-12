import { useEffect, useRef, useState } from 'react';
import { navigateScene } from '../../lib/ui.js';
import Icon from '../../components/Icon.jsx';
import { Graph, usePlate } from './Graph';
import { Corners, num, Scrubber, styleVars } from './Controls';
import { sceneFrame, range, sceneAt, pageStyle } from './timeline';
import { room, type Lighting } from './room';
import type { createRoom } from './roomRenderer';
import './lab.css';

const experiments = [
  {
    id: 'ai',
    name: '节点工作流',
    headline: ['AI 能改光，', '能改墙吗？'],
    text: '酒店照片里，多出一扇门就会改变人对现场的判断。我先固定墙面和透视，再试着让 AI 调整光线。',
    hint: '拖动节点标题，点选光线或调节权重',
    type: '节点演示 · 本地调色',
  },
  {
    id: 'layers',
    name: '图层拆解',
    headline: ['墙移开了，', '影子留在哪？'],
    text: '把前景和背景分开，只是第一步。灯光投在墙上，反光落在地面。分层之后，我会沿这些边界检查画面能否重新合拢。',
    hint: '左右拖动，让不同景深的图层分开',
    type: '按透视手工分层',
  },
  {
    id: 'world',
    name: '单图世界',
    headline: ['一张照片，', '能走多远？'],
    text: '世界模型可以推演视线之外的空间。这里我用照片做一次几何实验。移动视点，越过原图边界的部分只画网格，留给想象。',
    hint: '左右拖动换视点，滑杆控制前进距离',
    type: '单图投影 · 无模型推理',
  },
] as const;

function perimeter(z: number) {
  const { x, y } = room;
  const l = (x - x / z) * 100,
    r = (x + (1 - x) / z) * 100,
    t = (y - y / z) * 100,
    b = (y + (1 - y) / z) * 100;
  return [
    l + '% ' + t + '%',
    r + '% ' + t + '%',
    r + '% ' + b + '%',
    l + '% ' + b + '%',
    l + '% ' + t + '%',
  ].join(',');
}
const depths = [6, 3.1, 1.84, 1.23, 1];
const masks = depths.map(
  (z, i) => 'polygon(evenodd,' + perimeter(z) + (i ? ',' + perimeter(depths[i - 1]) : '') + ')',
);
function Layers({ plate, local }: { plate: string; local: number }) {
  const [manual, change] = useState<number | null>(null);
  const spread = manual ?? 0.16 + 0.73 * range(0, 0.54, local) - 0.34 * range(0.78, 1, local);
  return (
    <div className="layer-study">
      <Scrubber
        className="layer-volume"
        label="调整图层分离距离"
        value={spread}
        onChange={change}
        style={styleVars({ '--factor': spread })}
      >
        {masks.map((clipPath, i) => (
          <div
            className="depth-plate"
            key={i}
            style={styleVars({ '--plane': i - 2, '--order': i })}
          >
            <img src={plate} style={{ clipPath }} alt="" draggable={false} />
            <div className="slice-grid" />
            <span className="depth-label">Z　{num(5 - i)}</span>
          </div>
        ))}
      </Scrubber>
      <div className="lab-controls">
        <button onClick={() => change(spread > 0.35 ? 0 : 1)}>
          <Icon name={spread > 0.35 ? 'reset' : 'plus'} size={15} />
          {spread > 0.35 ? '合并图层' : '拆开图层'}
        </button>
        <input
          aria-label="分离距离"
          type="range"
          min={0}
          max={100}
          value={Math.round(spread * 100)}
          onChange={(e) => change(+e.target.value / 100)}
        />
        <output>{num(Math.round(spread * 100))}%</output>
      </div>
    </div>
  );
}
const display = ['图像与点云', '完整投影', '透视点云'];
function World({ plate, local }: { plate: string; local: number }) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof createRoom> | null>(null);
  const [offset, moveEye] = useState<number | null>(null);
  const [zoom, walk] = useState<number | null>(null);
  const [mode, changeMode] = useState(0);
  const [failed, fail] = useState(false);
  const x = offset ?? 0.34 + 0.32 * range(0.06, 0.91, local);
  const forward = zoom ?? 0.08 + 0.58 * range(0.04, 0.9, local);
  const camera = { pan: (x - 0.5) * 0.91, move: forward * 0.92, split: [0.62, 1.06, -0.06][mode] };
  const latest = useRef(camera);
  latest.current = camera;
  useEffect(() => {
    let cancelled = false;
    const photo = new Image();
    photo.src = plate;
    Promise.all([import('./roomRenderer'), photo.decode()])
      .then(([{ createRoom }]) => {
        if (cancelled || !host.current) return;
        engine.current = createRoom(host.current, photo);
        engine.current.update(latest.current);
      })
      .catch(() => {
        if (!cancelled) fail(true);
      });
    return () => {
      cancelled = true;
      engine.current?.destroy();
      engine.current = null;
    };
  }, [plate]);
  useEffect(() => {
    engine.current?.update(latest.current);
  }, [x, forward, mode]);
  return (
    <div className="single-world">
      <div className="world-toolbar">
        <span>
          PAN　{camera.pan >= 0 ? '+' : ''}
          {camera.pan.toFixed(2)}
        </span>
        <button aria-label="切换图像和点云显示" onClick={() => changeMode((mode + 1) % 3)}>
          {display[mode]} <Icon name="chevron" size={12} />
        </button>
      </div>
      <Scrubber label="左右移动视点" value={x} onChange={moveEye} className="room-window" relative>
        <div ref={host} className="room-surface">
          {failed && <img src={plate} alt="原始视点" />}
        </div>
        <Corners />
        {mode === 0 && <span className="cloud-split" />}
      </Scrubber>
      <div className="lab-controls">
        <button
          onClick={() => {
            moveEye(0.5);
            walk(0);
            changeMode(1);
          }}
        >
          <Icon name="reset" size={15} />
          原始视点
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(forward * 100)}
          aria-label="前进距离"
          onChange={(e) => walk(+e.target.value / 100)}
        />
        <output>{num(Math.round(forward * 100))}%</output>
      </div>
    </div>
  );
}

type Props = { progress: number; reduced: boolean; active: boolean };
export function Lab({ progress: p, active, reduced }: Props) {
  const [lighting, update] = useState<Lighting>({ tone: 1, weight: 0.79, preserve: true });
  const first = sceneFrame('ai', p, reduced),
    final = sceneFrame('world', p, reduced);
  const opacity = Math.min(
    1,
    first.opacity + sceneFrame('layers', p, reduced).opacity + final.opacity,
  );
  const plate = usePlate(lighting, active && opacity > 0);
  if (!opacity) return null;
  const current = sceneAt(p);
  const index = current === 'layers' ? 1 : current === 'world' || current === 'evidence' ? 2 : 0;
  const item = experiments[index];
  const enabled = active && item.id === current;
  return (
    <section
      className="ct-section"
      inert={!enabled}
      aria-hidden={!enabled}
      data-scene={item.id}
      style={pageStyle(opacity > 0.999 ? 0 : first.opacity ? first.shift : final.shift)}
    >
      <div className="ct-layout lab">
        <div className="ct-copy">
          <span className="ct-eyebrow">04 / AI Experiments</span>
          <div key={item.id} className="lab-note">
            <h2>
              {item.headline[0]}
              <br />
              {item.headline[1]}
            </h2>
            <p>{item.text}</p>
          </div>
          <div className="lab-options" role="group" aria-label="人工智能实验">
            {experiments.map(({ name, id }, i) => (
              <button key={id} aria-pressed={id === item.id} onClick={() => navigateScene(id)}>
                <small>{num(i + 1)}</small>
                {name}
                <Icon name="arrow" size={16} />
              </button>
            ))}
          </div>
        </div>
        <div className="lab-studio">
          <div className="lab-field">
            <Corners />
            {experiments.map(({ id }, i) => {
              const frame = sceneFrame(id, p, reduced);
              if (!frame.opacity) return null;
              return (
                <div
                  key={id}
                  inert={!enabled || i !== index}
                  className="lab-demo"
                  style={{
                    clipPath:
                      opacity > 0.999 && frame.shift
                        ? 'inset(0 ' +
                          Math.max(0, -frame.shift) * 100 +
                          '% 0 ' +
                          Math.max(0, frame.shift) * 100 +
                          '%)'
                        : undefined,
                  }}
                >
                  {i === 0 ? (
                    <Graph lighting={lighting} update={update} plate={plate} />
                  ) : i === 1 ? (
                    <Layers plate={plate} local={frame.local} />
                  ) : (
                    <World plate={plate} local={frame.local} />
                  )}
                </div>
              );
            })}
          </div>
          <div className="study-caption">
            <span>↔ {item.hint}</span>
            <span>{item.type}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
