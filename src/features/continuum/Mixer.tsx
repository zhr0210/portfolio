import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type PointerEvent,
  type KeyboardEvent,
} from 'react';
import { asset } from '../../lib/assets.js';
import Icon from '../../components/Icon.jsx';
import { corridor, still, styleVars } from './Controls';
import { boundedPosition, cable, type Point } from './room';
import { original, type Recipe } from './composite';
import type { Plate } from './GardenImage';
import './mixer.css';

const desktop = {
  hall: [0.12, 0.25],
  leaf: [0.12, 0.74],
  density: [0.395, 0.258],
  light: [0.395, 0.73],
  join: [0.586, 0.496],
  print: [0.814, 0.5],
};
type Tag = keyof typeof desktop;
const mobile: Record<Tag, number[]> = {
  hall: [0.247, 0.126],
  leaf: [0.753, 0.126],
  density: [0.247, 0.394],
  light: [0.753, 0.394],
  join: [0.5, 0.604],
  print: [0.5, 0.835],
};
const connections: [Tag, Tag][] = [
  ['hall', 'density'],
  ['leaf', 'light'],
  ['density', 'join'],
  ['light', 'join'],
  ['join', 'print'],
];
const titles = {
  hall: '空间',
  leaf: '材质',
  density: '植物密度',
  light: '光线',
  join: '合成',
  print: '生成图 · 本地合成',
};
type Props = { recipe: Recipe; update: (value: Recipe) => void; plate: Plate | null };
type Bounds = Point & { width: number; height: number };
type Layout = Record<Tag, Bounds>;
type Position = Partial<Record<Tag, Point>>;
function paths(boxes: Layout, vertical: boolean) {
  return connections.map(([from, to], i) => {
    const a = boxes[from],
      b = boxes[to],
      d = i === 2 ? -1 : i === 3 ? 1 : 0;
    if (vertical) {
      const x = a.x,
        y = a.y + a.height / 2,
        X = b.x + d * b.width * 0.24,
        Y = b.y - b.height / 2,
        mid = (y + Y) / 2;
      return 'M' + x + ' ' + y + ' C' + x + ' ' + mid + ' ' + X + ' ' + mid + ' ' + X + ' ' + Y;
    }
    return cable(
      { x: a.x + a.width / 2, y: a.y },
      { x: b.x - b.width / 2, y: b.y + d * b.height * 0.22 },
    );
  });
}

export function Mixer({ recipe, update, plate }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const output = useRef<HTMLCanvasElement>(null);
  const [compare, showSource] = useState(false);
  const [mode, change] = useState(false);
  const [offsets, set] = useState<Position>({});
  const [wires, link] = useState<string[]>([]);
  const drag = useRef<{ id: Tag; start: Point; position: Point; pointer: number } | null>(null);
  const [moving, mark] = useState<Tag | null>(null);
  const layout = mode ? mobile : desktop;
  const position = (id: Tag) => offsets[id] ?? { x: layout[id][0], y: layout[id][1] };
  const colour = recipe.lighting;
  useLayoutEffect(() => {
    const parent = stage.current!;
    const nodes = Array.from(parent.querySelectorAll<HTMLElement>('[data-module]'));
    const measure = () => {
      const origin = parent.getBoundingClientRect();
      if (!origin.width) return;
      const small = origin.width < 700;
      if (small !== mode) {
        change(small);
        set({});
        return;
      }
      const dims = {} as Layout;
      for (const el of nodes) {
        const { left, top, width, height } = el.getBoundingClientRect();
        dims[el.dataset.module as Tag] = {
          x: left - origin.left + width / 2,
          y: top - origin.top + height / 2,
          width,
          height,
        };
      }
      link(paths(dims, small));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(parent);
    nodes.forEach((n) => observer.observe(n));
    measure();
    return () => observer.disconnect();
  }, [mode, offsets]);
  useEffect(() => {
    if (!plate || !output.current) return;
    const c = output.current;
    c.width = plate.source.width;
    c.height = plate.source.height;
    c.getContext('2d')?.drawImage(plate.source, 0, 0);
  }, [plate]);
  const place = (el: HTMLElement, id: Tag, p: Point) => {
    const canvas = stage.current!;
    const node = el.closest<HTMLElement>('[data-module]')!;
    const next = boundedPosition(p, {
      x: node.offsetWidth / canvas.clientWidth,
      y: node.offsetHeight / canvas.clientHeight,
    });
    set((old) => ({ ...old, [id]: next }));
  };
  const begin = (event: PointerEvent<HTMLButtonElement>, id: Tag) => {
    if (!event.isPrimary || event.button !== 0) return;
    mark(id);
    drag.current = {
      id,
      start: { x: event.clientX, y: event.clientY },
      position: position(id),
      pointer: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== event.pointerId) return;
    place(event.currentTarget, d.id, {
      x: d.position.x + (event.clientX - d.start.x) / stage.current!.clientWidth,
      y: d.position.y + (event.clientY - d.start.y) / stage.current!.clientHeight,
    });
  };
  const nudge = (event: KeyboardEvent<HTMLButtonElement>, id: Tag) => {
    const delta: Record<string, number[]> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    if (!Object.hasOwn(delta, event.key)) return;
    event.preventDefault();
    const [dx, dy] = delta[event.key],
      point = position(id);
    place(event.currentTarget, id, { x: point.x + dx * 0.024, y: point.y + dy * 0.024 });
  };
  const unit = (id: Tag, label: string, content: ReactNode) => {
    const p = position(id);
    return (
      <div
        className="mix-unit"
        data-module={id}
        data-moving={moving === id}
        style={{ left: p.x * 100 + '%', top: p.y * 100 + '%' }}
      >
        <button
          className="mix-grip"
          onPointerDown={(e) => begin(e, id)}
          onPointerMove={move}
          onLostPointerCapture={() => {
            drag.current = null;
            mark(null);
          }}
          onKeyDown={(e) => nudge(e, id)}
          aria-label={'移动' + titles[id] + '节点，可拖动或用方向键微调'}
        >
          <small>{label}</small>
          <span>{titles[id]}</span>
          <b aria-hidden />
        </button>
        {content}
      </div>
    );
  };
  return (
    <div className="wiring" data-flow>
      <div className="mix-head">
        <h3>把一条走廊，种成森林。</h3>
        <button
          className="mix-reset quiet-link"
          onClick={() => {
            update(original);
            set({});
            showSource(false);
          }}
        >
          <Icon name="reset" size={15} />
          重置节点
        </button>
      </div>
      <div className="mix-board" ref={stage} data-vertical={mode}>
        <svg className="patchcord" aria-hidden>
          {wires.map((d, i) => (
            <g key={i}>
              <path d={d} className="wire-haze" />
              <path d={d} />
              <path
                d={d}
                pathLength="100"
                className="pulse"
                style={{ animationDelay: -0.61 * i + 's' }}
              />
            </g>
          ))}
        </svg>
        {unit('hall', 'IN 01', <img src={asset(corridor)} alt="真实酒店走廊" loading="lazy" />)}
        {unit(
          'leaf',
          'IN 02',
          <img src={asset(still('membrane'))} alt="AI 生成的植物表面" loading="lazy" />,
        )}
        {unit(
          'density',
          'MIX',
          <div className="stem-level">
            <span className="stem-meter" aria-hidden>
              {Array.from({ length: 36 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    opacity: i < 36 * recipe.mix ? 1 : 0.2,
                    height: 17 + 83 * (0.5 + 0.5 * Math.sin(i * 0.33 - 3)) + '%',
                  }}
                />
              ))}
            </span>
            <div>
              <input
                type="range"
                value={Math.round(recipe.mix * 100)}
                min={0}
                max={100}
                aria-label="植物密度"
                onChange={(e) => {
                  showSource(false);
                  update({ ...recipe, mix: Number(e.target.value) / 100 });
                }}
              />
              <output>{Math.round(recipe.mix * 100)}%</output>
            </div>
          </div>,
        )}
        {unit(
          'light',
          'LUT',
          <div className="stem-grade">
            <div>
              {['琥珀', '冷月', '雾白'].map((name, tone) => (
                <button
                  key={name}
                  aria-pressed={colour.tone === tone}
                  onClick={() => {
                    showSource(false);
                    update({
                      ...recipe,
                      lighting: {
                        ...colour,
                        tone,
                        weight: [colour.preserve ? 0 : 0.35, 0.94, 0.75][tone],
                      },
                    });
                  }}
                >
                  <i />
                  {name}
                </button>
              ))}
            </div>
            <button
              className="preserve-light"
              aria-pressed={colour.preserve}
              onClick={() => {
                showSource(false);
                update({
                  ...recipe,
                  lighting: {
                    ...colour,
                    preserve: !colour.preserve,
                    weight: colour.tone ? colour.weight : colour.preserve ? 0.35 : 0,
                  },
                });
              }}
            >
              保留高光
              <span />
            </button>
          </div>,
        )}
        <div
          className="mix-orb"
          data-module="join"
          aria-label="合成"
          style={{ left: layout.join[0] * 100 + '%', top: layout.join[1] * 100 + '%' }}
        >
          <svg viewBox="0 0 80 80" aria-hidden>
            {Array.from({ length: 24 }, (_, i) => (
              <ellipse
                key={i}
                cx="40"
                cy="40"
                rx={10 + recipe.mix * 8}
                ry="34"
                transform={'rotate(' + i * 7.5 + ' 40 40)'}
              />
            ))}
          </svg>
        </div>
        {unit(
          'print',
          'OUT',
          <button
            className="mix-result"
            aria-pressed={compare}
            aria-label="对比原始走廊"
            onClick={() => showSource(!compare)}
          >
            <img
              src={asset(compare ? corridor : still('grove'))}
              alt={compare ? '真实酒店走廊' : '植物长廊合成预览'}
              loading="lazy"
            />
            <canvas ref={output} hidden={compare || !plate} aria-hidden />
            <span>
              {compare ? '回到合成' : '查看原图'} <span>↔</span>
            </span>
          </button>,
        )}
      </div>
      <div className="mix-foot">
        <span>拖动标题移动节点，用滑杆和色样调节画面。</span>
        <span>预生成素材 · 浏览器本地混合</span>
      </div>
    </div>
  );
}
