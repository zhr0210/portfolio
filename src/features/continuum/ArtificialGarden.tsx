import { useState, useEffect, useRef, type RefObject, type PointerEvent } from 'react';
import { asset } from '../../lib/assets.js';
import { navigateScene } from '../../lib/ui.js';
import Icon from '../../components/Icon.jsx';
import { Scrubber, still, num, styleVars } from './Controls';
import { useProximity } from './surface';
import { clamp, smooth } from './timeline';
import { names, original, toPlates } from './composite';
import { useGardenImage, type Plate } from './GardenImage';
import { Mixer } from './Mixer';
import type { pointRoom } from './pointRoom';
import './garden.css';

function useScrollSample(
  node: RefObject<HTMLElement | null>,
  initial: number,
  reduced: boolean,
  channel: 'view' | 'travel',
) {
  const [current, set] = useState(initial);
  useEffect(() => {
    const element = node.current!;
    const update = (event: Event) => {
      const sample = (event as CustomEvent).detail;
      if (
        channel === 'travel' &&
        element.offsetHeight <= element.firstElementChild!.clientHeight + 4
      ) {
        set(0.6);
        return;
      }
      const value = Math.round(clamp(sample[channel]) * 1000) / 1000;
      set(value);
    };
    if (!reduced) element.addEventListener('scroll-sample', update);
    window.dispatchEvent(new Event('continuum-refresh'));
    return () => element.removeEventListener('scroll-sample', update);
  }, [node, reduced, channel]);
  return reduced ? initial : current;
}
function Leaf({ image, number }: { image: ImageData; number: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext('2d')?.putImageData(image, 0, 0);
  }, [image]);
  return <canvas aria-label={names[number]} ref={ref} />;
}
function Dissection({ plate, reduced }: { plate: Plate | null; reduced: boolean }) {
  const section = useRef<HTMLElement>(null);
  const [near, prepare] = useState(false);
  const [images, expose] = useState<ImageData[]>([]);
  const [manual, change] = useState<number | null>(null);
  const [chosen, isolate] = useState<number | null>(null);
  useProximity(section, prepare, '380px');
  const scroll = useScrollSample(section, 0.62, reduced, 'travel');
  const spread = manual ?? smooth(0.025, 0.61, scroll);
  useEffect(() => {
    if (!near || !plate) {
      expose([]);
      return;
    }
    expose(toPlates(plate.source, plate.mask));
  }, [plate, near]);
  const expand = (n: number) => {
    change(n);
    isolate(null);
  };
  return (
    <section
      className="dissection"
      data-paper
      data-landing=".65"
      ref={section}
      id="scene-layers"
      data-flow
      data-sample
      aria-label="图层拆解"
    >
      <div className="dissection-sticky">
        <div className="dissection-head">
          <span className="j-meta sheet-label">02 &nbsp; / &nbsp; Exploded view</span>
          <h3>
            光落在<span>哪一层？</span>
          </h3>
          <p>
            拆开枝叶，地上的反光还在。
            <br />
            我沿着光找回前景和背景之间的关系。
          </p>
        </div>
        <Scrubber
          className="sliced-image"
          value={spread}
          label="拖动拆分或收拢五层画面"
          onChange={expand}
          relative
          style={styleVars({ '--opening': spread })}
        >
          <div className="plate-rays" aria-hidden />
          {images.length ? (
            images.map((image, i) => (
              <div
                key={i}
                className="leaf-stage"
                data-dimmed={chosen !== null && chosen !== i}
                data-emphasis={chosen === i}
                style={styleVars({ '--number': i - 2, '--priority': [4, 2, 1, 5, 3][i] })}
              >
                <div className="leaf-plate">
                  <Leaf image={image} number={i} />
                  <div className="leaf-frame">
                    <span>0{i + 1}</span>
                    <i />
                    <i />
                    <i />
                    <i />
                  </div>
                </div>
              </div>
            ))
          ) : (
            <img src={asset(still('grove'))} alt="植物长廊" loading="lazy" />
          )}
        </Scrubber>
        <div className="dissection-bottom">
          <div className="solo-layers" role="group" aria-label="单独查看一个图层">
            {names.map((name, i) => (
              <button
                key={name}
                aria-pressed={chosen === i}
                onClick={() => {
                  change(1);
                  isolate(chosen === i ? null : i);
                }}
              >
                <small>{num(i + 1)}</small>
                {name}
              </button>
            ))}
          </div>
          <div className="dissection-slider">
            <button onClick={() => expand(spread > 0.4 ? 0 : 1)}>
              <Icon name={spread > 0.4 ? 'reset' : 'plus'} size={15} />
              {spread > 0.4 ? '收拢' : '展开'}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(spread * 100)}
              onChange={(e) => expand(Number(e.target.value) / 100)}
              aria-label="图层间距"
            />
            <output>{Math.round(spread * 100)}%</output>
          </div>
        </div>
      </div>
    </section>
  );
}

function World({ plate, reduced }: { plate: Plate | null; reduced: boolean }) {
  const section = useRef<HTMLElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const engine = useRef<ReturnType<typeof pointRoom> | null>(null);
  const [near, prepare] = useState(false);
  const [offset, look] = useState<number | null>(null);
  const [push, move] = useState<number | null>(null);
  const [amount, count] = useState(0);
  const [failed, error] = useState(false);
  const [photo, show] = useState(false);
  const stillImage = useRef<HTMLCanvasElement>(null);
  useProximity(section, prepare, '210px');
  const view = useScrollSample(section, 0.5, reduced, 'view');
  const angle = offset ?? 0.31 + 0.31 * smooth(0.24, 0.84, view);
  const walk = push ?? 0.03 + 0.46 * smooth(0.3, 0.86, view);
  const camera = { yaw: (angle - 0.5) * 2.4, walk, pitch: -0.04 - (0.4 - walk) * 0.1 };
  const latest = useRef(camera);
  latest.current = camera;
  useEffect(() => {
    if (!plate || !near) return;
    let cancelled = false;
    const c = stillImage.current!;
    c.width = plate.source.width;
    c.height = plate.source.height;
    c.getContext('2d')?.drawImage(plate.source, 0, 0);
    import('./pointRoom')
      .then(({ pointRoom }) => {
        if (cancelled || !mount.current) return;
        const renderer = pointRoom(mount.current, plate.source);
        engine.current = renderer;
        renderer.update(latest.current);
        count(renderer.count);
        error(false);
      })
      .catch(() => {
        if (!cancelled) error(true);
      });
    return () => {
      cancelled = true;
      engine.current?.destroy();
      engine.current = null;
    };
  }, [plate, near]);
  useEffect(() => engine.current?.update(latest.current), [walk, angle]);
  return (
    <section
      id="scene-world"
      className="cloud-field"
      ref={section}
      data-flow
      data-sample
      aria-label="单图世界"
    >
      <div className="cloud-heading">
        <div>
          <div className="sheet-label j-meta">03 &nbsp; / &nbsp; Point cloud</div>
          <h3>
            一张图的<span>背面。</span>
          </h3>
        </div>
        <p>
          视点一挪，原本挡住的地方就会露出空隙。
          <br />
          我把这些空隙留下，标出照片没有告诉我的部分。
        </p>
      </div>
      <div className="cloud-viewport">
        <Scrubber
          className="cloud-space"
          relative
          value={angle}
          onChange={(v) => {
            look(v);
            show(false);
          }}
          label="左右拖动绕行点云"
        >
          <div className="cloud-surface" ref={mount} data-hidden={photo || failed} />
          <canvas
            ref={stillImage}
            className="cloud-photo"
            hidden={!photo && !failed}
            aria-label="合成图"
          />
        </Scrubber>
        <span className="cloud-stat j-meta">
          {failed ? '原始视点' : amount.toLocaleString('en-US') + ' PTS'}
          <br />Y &nbsp;{((camera.yaw * 180) / Math.PI).toFixed(1)}°
        </span>
        <span className="cloud-kind j-meta">
          单图投影
          <br />
          无模型推理
        </span>
      </div>
      <div className="cloud-range">
        <button onClick={() => show(!photo)} aria-pressed={photo}>
          {photo ? '回到点云' : '查看画面'}
        </button>
        <span className="cloud-gesture">↔ 拖动视点</span>
        <label>
          前进
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(walk * 100)}
            onChange={(e) => {
              show(false);
              move(Number(e.target.value) / 100);
            }}
            aria-label="前进距离"
          />
        </label>
        <button
          className="cloud-reset"
          onClick={() => {
            look(0.5);
            move(0);
            show(false);
          }}
        >
          <Icon name="reset" size={15} />
          复位
        </button>
      </div>
    </section>
  );
}

export function ArtificialGarden({ reduced }: { reduced: boolean }) {
  const host = useRef<HTMLElement>(null);
  const [near, prepare] = useState(false);
  const [recipe, update] = useState(original);
  useProximity(host, prepare, '440px');
  const { plate, failed } = useGardenImage(near, recipe);
  const trace = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch' || reduced) return;
    const node = event.currentTarget;
    const rect = node.getBoundingClientRect();
    node.style.setProperty('--lens-x', clamp((event.clientX - rect.left) / rect.width) * 100 + '%');
    node.style.setProperty('--lens-y', clamp((event.clientY - rect.top) / rect.height) * 100 + '%');
  };
  return (
    <section id="scene-ai" ref={host} className="garden" aria-labelledby="garden-name">
      <div
        className="botanical"
        data-flow
        onPointerMove={trace}
        onPointerLeave={(e) => {
          e.currentTarget.style.removeProperty('--lens-x');
          e.currentTarget.style.removeProperty('--lens-y');
        }}
      >
        <div aria-hidden className="botanical-back">
          <img loading="lazy" src={asset(still('membrane'))} alt="" />
          <div className="moving-lens">
            <img loading="lazy" src={asset(still('grove'))} alt="" />
          </div>
        </div>
        <div className="botanical-body">
          <div className="sheet-label j-meta">04 &nbsp; / &nbsp; AI Experiments</div>
          <h2 id="garden-name">
            Synthetic <em>Nature</em>
          </h2>
          <p>
            我给生成图留下一条限制。
            <br />
            植物可以漫过墙，走廊的尽头要留在原处。
          </p>
        </div>
        <nav className="garden-route" aria-label="AI 实验">
          {['节点工作流', '图层拆解', '单图世界'].map((name, i) => (
            <button
              key={name}
              onClick={() => {
                if (i === 0)
                  host.current
                    ?.querySelector('.wiring')
                    ?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' });
                else navigateScene(i === 1 ? 'layers' : 'world');
              }}
            >
              <small>{num(i + 1)}</small>
              {name}
              <Icon name="down" size={16} />
            </button>
          ))}
        </nav>
      </div>
      {failed && <p role="status">素材加载失败，重新打开页面可重试。</p>}
      <Mixer recipe={recipe} update={update} plate={plate} />
      <Dissection reduced={reduced} plate={plate} />
      <World reduced={reduced} plate={plate} />
    </section>
  );
}
