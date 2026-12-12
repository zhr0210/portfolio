import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { asset } from '../../lib/assets.js';
import Icon from '../../components/Icon.jsx';
import { useFrame, type Transport } from './camera';
import { clamp, mix, smooth } from './timeline';
import { boundedPosition, lights, type Point } from './room';
import { weave } from './filaments';
import { labLayout, carriedImage, type Plane } from './optical';
import { original, type Recipe } from './composite';
import { corridor, still } from './Controls';
import './mixer.css';

export const origin = { x: 0, y: 0 };
type Props = {
  rail: Transport;
  recipe: Recipe;
  update: (next: Recipe) => void;
  offset: Point;
  shift: (next: Point) => void;
  compare: boolean;
  show: (value: boolean) => void;
};
const inputs = [
  { title: '空间', file: corridor, alt: '酒店走廊' },
  { title: '纹理', file: still('membrane'), alt: '叶片表面' },
];
export function place(el: HTMLElement, box: Plane, scale = 1) {
  el.style.width = box.width + 'px';
  el.style.height = box.height + 'px';
  el.style.transform =
    'translate3d(' + box.x + 'px,' + box.y + 'px,0) translate(-50%,-50%) scale(' + scale + ')';
}
export function Mixer({ rail, recipe, update, offset, shift, compare, show }: Props) {
  const control = useRef<HTMLDivElement>(null);
  const circuit = useRef<HTMLCanvasElement>(null);
  const units = useRef<(HTMLButtonElement | null)[]>([]);
  const levels = useRef<HTMLDivElement>(null);
  const [positions, change] = useState([origin, origin, origin]);
  const base = [...positions, offset];
  const drag = useRef<{
    point: Point;
    offset: Point;
    pointer: number;
    i: number;
    dragged: boolean;
  } | null>(null);
  const tone = recipe.lighting.tone;
  const move = (i: number, v: Point) => {
    const w = innerWidth,
      h = innerHeight;
    const { gate, input, screen, small } = labLayout({ w, h });
    const box = [...input, gate, screen][i];
    const y1 = small ? 0.132 : 0.164,
      y2 = small ? 0.665 : 0.781;
    const p = boundedPosition(
      { x: box.x / w + v.x, y: (box.y / h + v.y - y1) / (y2 - y1) },
      { x: box.width / w + 0.069, y: box.height / h / (y2 - y1) },
    );
    const next = { x: p.x - box.x / w, y: p.y * (y2 - y1) + y1 - box.y / h };
    if (i === 3) shift(next);
    else change((list) => list.map((o, index) => (i === index ? next : o)));
  };
  const handles = (i: number) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (!e.isPrimary || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = {
        pointer: e.pointerId,
        point: { x: e.clientX, y: e.clientY },
        i,
        offset: base[i],
        dragged: false,
      };
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const start = drag.current;
      if (!start || e.pointerId !== start.pointer || start.i !== i) return;
      const dx = e.clientX - start.point.x,
        dy = e.clientY - start.point.y;
      if (!start.dragged && Math.hypot(dx, dy) < 4) return;
      start.dragged = true;
      move(i, { x: start.offset.x + dx / innerWidth, y: start.offset.y + dy / innerHeight });
    },
    onLostPointerCapture: () => {
      drag.current = null;
    },
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      const sign: Record<string, number[]> = {
        ArrowUp: [0, -1],
        ArrowRight: [1, 0],
        ArrowLeft: [-1, 0],
        ArrowDown: [0, 1],
      };
      if (!Object.hasOwn(sign, e.key)) return;
      e.preventDefault();
      const [dx, dy] = sign[e.key];
      move(i, { x: base[i].x + dx * 0.025, y: base[i].y + dy * 0.025 });
    },
  });
  useEffect(() => {
    rail.request();
  }, [positions, recipe, rail, offset, compare]);
  useEffect(() => {
    const reset = () => {
      change([origin, origin, origin]);
      shift(origin);
    };
    const orientation = matchMedia('(max-aspect-ratio: 95/100)');
    orientation.addEventListener('change', reset);
    return () => orientation.removeEventListener('change', reset);
  }, [shift]);
  useFrame(rail, (s) => {
    const { p, w, h, still, time, x, y } = s;
    const rig = control.current!;
    const alpha = smooth(3.405, 3.925, p) * (1 - smooth(4.115, 4.48, p));
    rig.style.visibility = alpha > 0 ? 'visible' : 'hidden';
    if (!alpha) return;
    rig.style.opacity = String(alpha);
    rig.style.setProperty(
      '--ports',
      String(smooth(3.78, 3.981, p) * (1 - smooth(4.047, 4.265, p))),
    );
    rig.style.setProperty('--material', String(smooth(3.612, 3.892, p)));
    const v = labLayout(s);
    const ascent = still ? 1 : smooth(3.443, 3.905, p);
    const away = still ? 0 : smooth(4.11, 4.64, p);
    const output = carriedImage(s, still ? 4 : p, offset);
    const size = 0.49 + 0.51 * ascent;
    const boxes = [...v.input, v.gate].map((box, i) => {
      const drift = (i === 2 ? 1 : -1) * (v.small ? 0.16 : 1) * 0.006;
      const entry = clamp(ascent * (i === 2 ? 1.52 : 1));
      const pos = {
        x: mix(0.39 * w, box.x + (positions[i].x + drift * x) * w, entry) - w * 0.37 * away,
        y: mix(0.46 * h, box.y + (positions[i].y + drift * y) * h, entry),
        width: box.width * size,
        height: box.height * size,
      };
      place(units.current[i]!, pos);
      return pos;
    });
    place(units.current[3]!, output);
    levels.current!.style.transform = 'rotate(' + (time * 8 + recipe.mix * 93) + 'deg)';
    weave(
      circuit.current!,
      boxes.slice(0, 2),
      boxes[2],
      output,
      v.small,
      time,
      recipe.mix,
      1 - alpha,
    );
    return !still;
  });
  const reset = () => {
    change([origin, origin, origin]);
    shift(origin);
    show(false);
    update(original);
  };
  const light = (next: number) =>
    update({ ...recipe, lighting: { tone: next, preserve: true, weight: [0, 0.89, 0.72][next] } });
  return (
    <section id="scene-ai" data-control="ai" aria-label="AI 设计实验，节点合成">
      <div className="wiring" ref={control}>
        <canvas ref={circuit} className="wiring-lines" aria-hidden />
        {inputs.map((model, i) => (
          <button
            key={model.title}
            ref={(el) => {
              units.current[i] = el;
            }}
            className="contact-node"
            data-port={i}
            {...handles(i)}
            aria-label={'拖动或用方向键移动' + model.title + '节点'}
          >
            <img src={asset(model.file)} alt={model.alt} draggable={false} />
            <span className="terminal-label">
              0{i + 1}&nbsp; / &nbsp;{model.title} <i />
            </span>
          </button>
        ))}
        <button
          className="contact-node iris-node"
          data-port="2"
          {...handles(2)}
          ref={(el) => {
            units.current[2] = el;
          }}
          aria-label="拖动或用方向键移动合成节点"
        >
          <div ref={levels} className="silver-iris" aria-hidden>
            <i />
          </div>
          <span>
            {Math.round(recipe.mix * 100)}
            <small>%</small>
          </span>
        </button>
        <button
          className="contact-node output-node"
          data-port="3"
          {...handles(3)}
          ref={(el) => {
            units.current[3] = el;
          }}
          aria-label="拖动输出节点，点按查看原始走廊"
          aria-pressed={compare}
          onPointerUp={(e) => {
            if (e.pointerId === drag.current?.pointer && !drag.current.dragged) show(!compare);
          }}
          onClick={(e) => {
            if (!e.detail) show(!compare);
          }}
        >
          <span className="terminal-label">
            OUT &nbsp; / &nbsp;{compare ? '走廊原图' : '合成图'} <i />
          </span>
          <span className="output-label">{compare ? '返回合成' : '对照原图'} &nbsp;↔</span>
        </button>
      </div>
      <div className="shot-caption" data-caption="ai">
        <div className="shot-copy">
          <small className="slug">
            04 / 06 <span /> AI 实验 01 · 节点
          </small>
          <h2>在走廊里种一座森林。</h2>
          <p>让枝叶盖住墙，保留尽头的光。拖动节点，调整密度。</p>
        </div>
        <div className="tools mix-tools">
          <label className="lab-dial">
            植物密度
            <input
              type="range"
              min="0"
              max="100"
              aria-label="植物密度"
              value={Math.round(recipe.mix * 100)}
              onChange={(e) => {
                show(false);
                update({ ...recipe, mix: +e.target.value / 100 });
              }}
            />
          </label>
          <button
            className="line-action"
            aria-label="切换光线"
            onClick={() => {
              show(false);
              light((tone + 1) % 3);
            }}
          >
            {lights[tone]} <span>↻</span>
          </button>
          <button className="icon-cap" onClick={reset} aria-label="重置节点和参数">
            <Icon name="reset" size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}
