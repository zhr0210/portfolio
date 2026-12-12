import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type PointerEvent,
} from 'react';
import { asset } from '../../lib/assets.js';
import Icon from '../../components/Icon.jsx';
import { corridor, styleVars } from './Controls';
import { boundedPosition, cable, lights, relight, type Lighting, type Point } from './room';

export function usePlate(lighting: Lighting, enabled: boolean) {
  const [source, setSource] = useState<ImageData | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [result, setResult] = useState('');
  useEffect(() => {
    if (!enabled || source) return;
    const photo = new Image();
    photo.onload = () => {
      const c = (canvas.current = document.createElement('canvas'));
      c.width = photo.naturalWidth;
      c.height = photo.naturalHeight;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(photo, 0, 0);
      setSource(ctx.getImageData(0, 0, c.width, c.height));
    };
    photo.src = asset(corridor);
    return () => {
      photo.onload = null;
    };
  }, [enabled, source]);
  useEffect(() => {
    const c = canvas.current,
      ctx = c?.getContext('2d');
    if (!ctx || !c || !source || !enabled) return;
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      const out = ctx.createImageData(source.width, source.height);
      relight(source.data, out.data, lighting);
      ctx.putImageData(out, 0, 0);
      c.toBlob(
        (blob) => {
          if (!cancelled && blob) setResult(URL.createObjectURL(blob));
        },
        'image/jpeg',
        0.95,
      );
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [lighting, source, enabled]);
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result);
    },
    [result],
  );
  return result || asset(corridor);
}
type Pin = { x: number; y: number; width: number };
const nodes = ['photo', 'edges', 'prompt', 'highlight', 'weight', 'mix', 'result'] as const;
type NodeId = (typeof nodes)[number];
type Positions = Record<NodeId, Pin>;
const landscape: Positions = {
  photo: { x: 0.132, y: 0.274, width: 0.22 },
  edges: { x: 0.132, y: 0.711, width: 0.22 },
  prompt: { x: 0.407, y: 0.188, width: 0.203 },
  highlight: { x: 0.407, y: 0.506, width: 0.203 },
  weight: { x: 0.407, y: 0.816, width: 0.203 },
  mix: { x: 0.617, y: 0.497, width: 0.146 },
  result: { x: 0.844, y: 0.492, width: 0.267 },
};
const portrait: Positions = {
  photo: { x: 0.17, y: 0.207, width: 0.29 },
  edges: { x: 0.17, y: 0.579, width: 0.29 },
  prompt: { x: 0.505, y: 0.137, width: 0.276 },
  highlight: { x: 0.505, y: 0.36, width: 0.276 },
  weight: { x: 0.488, y: 0.59, width: 0.276 },
  mix: { x: 0.838, y: 0.38, width: 0.245 },
  result: { x: 0.758, y: 0.86, width: 0.425 },
};
const links: [NodeId, NodeId][] = [
  ['photo', 'prompt'],
  ['photo', 'highlight'],
  ['edges', 'highlight'],
  ['prompt', 'mix'],
  ['highlight', 'mix'],
  ['weight', 'mix'],
  ['mix', 'result'],
];
const labels: Record<NodeId, string> = {
  photo: 'Input',
  edges: 'Structure',
  prompt: 'Prompt',
  highlight: 'Mask',
  weight: 'Strength',
  mix: 'Blend',
  result: 'Output',
};
const ports = (id: NodeId, from: boolean) => links.filter((edge) => edge[from ? 0 : 1] === id);
function pinOffset(count: number, i: number) {
  return 0.5 + (i - (count - 1) / 2) * 0.19;
}

type Props = { lighting: Lighting; update: (settings: Lighting) => void; plate: string };
export function Graph({ lighting, update, plate }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: NodeId; start: Point; at: Point; size: Point; pointer: number } | null>(
    null,
  );
  const [offsets, setOffsets] = useState<Partial<Record<NodeId, Point>>>({});
  const [dims, resize] = useState({ width: 820, height: 500 });
  const [paths, setPaths] = useState<string[]>([]);
  const [compare, setCompare] = useState(false);
  const small = dims.width < 515 && dims.width / dims.height < 1.47;
  const layout = small ? portrait : landscape;
  useEffect(() => {
    setOffsets({});
  }, [layout]);
  useLayoutEffect(() => {
    const el = host.current!;
    const observer = new ResizeObserver(() => {
      const width = el.clientWidth,
        height = el.clientHeight;
      resize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = host.current!;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const pin = (id: NodeId, from: boolean, i: number) => {
        const edge = el
          .querySelector<HTMLElement>('[data-id="' + id + '"] [data-port="' + i + '"]')!
          .getBoundingClientRect();
        return {
          x: (from ? edge.right : edge.left) - rect.left,
          y: edge.top + edge.height / 2 - rect.top,
        };
      };
      setPaths(links.map(([a, b], i) => cable(pin(a, true, i), pin(b, false, i))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const n of el.querySelectorAll('.graph-node')) observer.observe(n);
    return () => observer.disconnect();
  }, [offsets, dims]);
  const start = (e: PointerEvent<HTMLElement>, id: NodeId) => {
    if (e.button !== 0 || !e.isPrimary) return;
    const tile = e.currentTarget.parentElement!;
    const size = { x: tile.offsetWidth / dims.width, y: tile.offsetHeight / dims.height };
    drag.current = {
      id,
      start: { x: e.clientX, y: e.clientY },
      at: offsets[id] || layout[id],
      size,
      pointer: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    const center = boundedPosition(
      {
        x: d.at.x + (e.clientX - d.start.x) / dims.width,
        y: d.at.y + (e.clientY - d.start.y) / dims.height,
      },
      d.size,
    );
    setOffsets((prev) => ({ ...prev, [d.id]: center }));
  };
  function tile(id: NodeId, body: ReactNode) {
    const { x, y } = offsets[id] || layout[id];
    return (
      <div
        key={id}
        className="graph-node"
        data-id={id}
        style={styleVars({
          left: x * 100 + '%',
          top: y * 100 + '%',
          width: layout[id].width * 100 + '%',
        })}
      >
        <div
          className="graph-handle"
          onPointerDown={(e) => start(e, id)}
          onPointerMove={move}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          {labels[id]}
          <i />
        </div>
        {body}
        {[true, false].map((from) =>
          ports(id, from).map((edge, i, all) => (
            <i
              key={links.indexOf(edge)}
              className={'graph-port ' + (from ? 'out' : 'in')}
              style={{ top: pinOffset(all.length, i) * 100 + '%' }}
              data-port={links.indexOf(edge)}
            />
          )),
        )}
      </div>
    );
  }
  return (
    <div
      ref={host}
      className="lightgraph"
      data-small={small}
      role="group"
      aria-label="光线工作流。拖动节点标题改变位置，调节参数查看本地合成效果。"
    >
      <svg className="graph-connections" aria-hidden>
        {paths.map((path, i) => (
          <g key={i}>
            <path d={path} />
            <path
              d={path}
              pathLength="100"
              className="wire-signal"
              style={{ animationDelay: -i * 0.58 + 's' }}
            />
          </g>
        ))}
      </svg>
      {tile(
        'photo',
        <>
          <span>原始照片</span>
          <img src={asset(corridor)} alt="走廊原图" draggable={false} />
        </>,
      )}
      {tile(
        'edges',
        <>
          <span>透视参考</span>
          <svg
            className="graph-edge-map"
            viewBox="0 0 640 334"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
          >
            <path d="M0 0 302 202M640 0 347 202M0 334 302 270M640 334 347 270 M98 0V334M550 0V334M184 334V90H464V334M260 295V137H390V295M302 270V202H347V270Z M44 0H596L464 90M44 0 184 90M302 270 235 334M347 270 415 334 M266 302H384 M285 287H361 M254 317H398" />
          </svg>
        </>,
      )}
      {tile(
        'prompt',
        <button
          onClick={() => update({ ...lighting, tone: (lighting.tone + 1) % lights.length })}
          aria-label={'切换光线，当前' + lights[lighting.tone]}
        >
          {lights[lighting.tone]}
          <Icon name="reset" size={13} />
        </button>,
      )}
      {tile(
        'highlight',
        <button
          aria-pressed={lighting.preserve}
          onClick={() => update({ ...lighting, preserve: !lighting.preserve })}
        >
          保留高光
          <i className="graph-switch" />
        </button>,
      )}
      {tile(
        'weight',
        <label>
          权重 <b>{lighting.weight.toFixed(2)}</b>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={lighting.weight}
            onChange={(e) => update({ ...lighting, weight: Number(e.target.value) })}
            aria-label="光线权重"
          />
        </label>,
      )}
      {tile(
        'mix',
        <>
          <span>合成</span>
          <div
            className="graph-tone"
            style={{ opacity: 0.3 + lighting.weight * 0.7 }}
            data-grade={lighting.tone}
          />
        </>,
      )}
      {tile(
        'result',
        <button
          className="graph-result"
          onClick={() => setCompare(!compare)}
          aria-pressed={compare}
          aria-label="对比原图"
        >
          <span>
            {compare ? '原图' : '预览'}
            <small>{compare ? '返回' : '对比'}</small>
          </span>
          <img
            src={compare ? asset(corridor) : plate}
            alt={'走廊光线' + (compare ? '原图' : '预览')}
            draggable={false}
          />
        </button>,
      )}
      <button
        className="graph-reset"
        onClick={() => {
          setOffsets({});
          setCompare(false);
        }}
      >
        <Icon size={13} name="reset" />
        复位节点
      </button>
    </div>
  );
}
