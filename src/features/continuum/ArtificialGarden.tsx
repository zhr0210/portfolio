import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { asset } from '../../lib/assets.js';
import Icon from '../../components/Icon.jsx';
import { useFrame, type Transport } from './camera';
import { approach, clamp, mix, shot, smooth, STOPS } from './timeline';
import { labLayout, openingAt, orbitAt, carriedImage, planePose } from './optical';
import { useGardenImage } from './GardenImage';
import { pointRoom } from './pointRoom';
import { gardenAspect } from './cloudMath';
import { original, names, toPlates } from './composite';
import { Mixer, origin, place } from './Mixer';
import { Scrubber, num, still, corridor } from './Controls';
import './garden.css';

type Props = { rail: Transport };
const stages = ['ai', 'layers', 'world'] as const;
const studies = ['节点合成', '图层拆解', '单图空间'];

export function ArtificialGarden({ rail }: Props) {
  const [recipe, update] = useState(original),
    [offset, shift] = useState(origin);
  const [compare, show] = useState(false),
    [ready, enable] = useState(false);
  const [pieces, separate] = useState(false),
    [deep, enter] = useState(false);
  const [selected, select] = useState(-1),
    [width, spread] = useState(1);
  const [turn, rotate] = useState(0.5),
    [zoom, push] = useState(0.32),
    [flat, flatten] = useState(false);
  const { plate, failed } = useGardenImage(ready, recipe);
  const box = useRef<HTMLDivElement>(null),
    background = useRef<HTMLDivElement>(null);
  const carried = useRef<HTMLDivElement>(null),
    photo = useRef<HTMLDivElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const field = useRef<HTMLDivElement>(null),
    cloud = useRef<ReturnType<typeof pointRoom> | null>(null);
  const lettering = useRef<(HTMLDivElement | null)[]>([]);
  const nav = useRef<HTMLDivElement>(null);
  const values = useRef({
    distance: 1,
    yaw: 0.5,
    dolly: 0.32,
    revert: 0,
    input: 0,
    focus: [0, 0, 0, 0, 0],
  });
  const openPlate = useRef(false);
  useLayoutEffect(() => {
    if (plate) photo.current!.replaceChildren(plate.source);
    rail.request();
  }, [plate, rail]);
  useEffect(() => {
    if (!plate || !pieces) return;
    const sheets = toPlates(plate.source, plate.mask);
    sheets.forEach((data, i) => {
      const canvas = layers.current[i]!.querySelector('canvas')!;
      canvas.width = data.width;
      canvas.height = data.height;
      canvas.getContext('2d')!.putImageData(data, 0, 0);
    });
    openPlate.current = true;
    rail.request();
    return () => {
      openPlate.current = false;
    };
  }, [plate, pieces, rail]);
  useEffect(() => {
    if (!deep || !plate) return;
    const lens = pointRoom(field.current!, plate.source);
    cloud.current = lens;
    field.current!.dataset.points = String(lens.count);
    rail.request();
    return () => {
      cloud.current = null;
      lens.destroy();
    };
  }, [deep, plate, rail]);
  useEffect(() => rail.request(), [rail, turn, zoom, width, selected, compare, flat]);
  useFrame(rail, (s) => {
    const { p, dt, w, h, x, y, still: quiet } = s;
    if (!ready && p > 2.46) enable(true);
    if ((p > 4.14 && p < 6.3) !== pieces) separate(!pieces);
    if ((p > 4.88 && p < 7.4) !== deep) enter(!deep);
    const visible = p > 3.34 && p < 7.01;
    box.current!.style.visibility = visible ? 'visible' : 'hidden';
    const navWeight = smooth(3.69, 3.96, p) * (1 - smooth(6.18, 6.48, p));
    nav.current!.style.visibility = navWeight > 0 ? 'visible' : 'hidden';
    nav.current!.style.opacity = String(navWeight);
    if (!visible) return;
    const t = quiet ? clamp(Math.round(p), 4, 6) : p;
    const v = values.current;
    let moving = false;
    const tween = (last: number, goal: number, ms = 162) => {
      const next = quiet ? goal : approach(last, goal, dt, ms);
      if (next !== goal) moving = true;
      return next;
    };
    v.distance = tween(v.distance, width);
    v.input = tween(v.input, Number(compare) * shot(p, 4, 0.5), 115);
    v.revert = tween(v.revert, Number(flat) * shot(p, 6, 0.46));
    v.yaw = tween(v.yaw, turn, 88);
    v.dolly = tween(v.dolly, zoom, 123);
    const angle = orbitAt(t),
      route = labLayout(s);
    const image = carriedImage(s, t, offset);
    const amount = openingAt(t) * v.distance;
    const light = smooth(3.679, 3.944, p);
    const stage = carried.current!;
    const through = cloud.current ? (1 - v.revert) * smooth(5.44, 5.785, t) : 0;
    const away = 1 - smooth(6.23, 6.76, p);
    const exposure = light * (1 - through) * away;
    place(stage, image);
    stage.style.opacity = String(exposure);
    const parts = openPlate.current ? smooth(0, 0.034, amount) : 0;
    photo.current!.style.opacity = String((1 - parts) * (1 - v.input));
    stage.style.setProperty('--before', String(v.input));
    stage.style.setProperty('--glass', String(amount));
    stage.style.setProperty('--shine', String((x * 0.15 + 0.5 + (t - 5) * 1.7) * 100) + '%');
    for (const [i, node] of layers.current.entries()) {
      if (!node) continue;
      const pose = planePose(s, i, amount);
      const lift = (v.focus[i] = tween(v.focus[i], Number(i === selected), 145));
      const isolated = selected !== -1 ? (1 - lift) * 0.82 * smooth(0.04, 0.5, amount) : 0;
      node.style.opacity = String(parts * (1 - isolated));
      node.style.zIndex = String(i === selected ? 8 : i);
      node.style.transform =
        'translate3d(' +
        pose.x +
        'px,' +
        (pose.y - lift * amount * h * 0.039) +
        'px,0) perspective(' +
        Math.max(900, w * 1.34) +
        'px) rotateZ(' +
        pose.roll +
        'deg) rotateX(' +
        (pose.tilt - amount * 6 * y) +
        'deg) rotateY(' +
        (pose.yaw + amount * 7 * x + lift * amount * 15) +
        'deg) scale(' +
        (pose.scale + 0.08 * lift * amount) +
        ')';
    }
    const power = through * (1 - smooth(6.5, 6.958, p));
    const room = field.current!;
    room.style.opacity = String(power);
    room.style.setProperty('--gate', String(angle.depth));
    if (cloud.current && power > 0) {
      const width = route.wide * (route.small ? 1.46 : 1.67);
      const grow = mix(image.width / width, 1, angle.depth);
      place(
        room,
        { ...image, width, height: width / gardenAspect },
        grow * (1 + 0.83 * angle.exit),
      );
      cloud.current.update({
        yaw: angle.yaw + angle.depth * ((v.yaw - 0.5) * 2.1 + x * 0.068),
        walk: angle.walk + angle.depth * (v.dolly - 0.32) * 1.14,
        pitch: angle.depth * (y * 0.064 + 0.042),
        depth: angle.depth,
      });
    }
    const wave = background.current!;
    wave.style.opacity = String((0.097 + 0.048 * angle.depth) * light * (1 - angle.exit));
    wave.style.transform =
      'translate3d(' +
      ((image.x / w - 0.5) * 70 - x * 3) +
      '%, ' +
      (-4 - y * 4) +
      '%,0) scale(' +
      (1.21 + angle.exit * 0.52 + amount * 0.21) +
      ')';
    for (const [i, word] of lettering.current.entries()) {
      if (!word) continue;
      const d = t - 4 - i;
      word.style.opacity = String(shot(p, 4 + i, 0.5) * [0.48, 0.46, 0.19][i]);
      word.style.transform =
        'translate3d(' +
        (-d * 29 + x * 1.46) +
        'vw,' +
        (d * 6 + y * 1.27) +
        'vh,0) scale(' +
        (1 + Math.abs(d) * 0.25) +
        ')';
    }
    return moving;
  });
  const chooseLayer = (which: number) => {
    select(which === selected ? -1 : which);
    if (width < 0.35) spread(1);
  };
  return (
    <>
      <div className="darkroom" ref={box} aria-hidden>
        <div className="darkroom-light" ref={background}>
          {ready && <img src={asset(still('grove'))} alt="" />}
        </div>
        {['GROW', 'LAYERS', 'DEPTH'].map((word, i) => (
          <div
            key={word}
            className="wall-word"
            ref={(el) => {
              lettering.current[i] = el;
            }}
          >
            {word}
          </div>
        ))}
        <div ref={carried} className="emulsion-plate">
          <div className="plate-base" ref={photo} />
          {ready && <img className="plate-raw" src={asset(corridor)} alt="" />}
          {names.map((word, i) => (
            <div
              key={word}
              className="glass-piece"
              ref={(el) => {
                layers.current[i] = el;
              }}
            >
              <canvas />
              <div className="refraction" />
              <small>
                {num(i + 1)} &nbsp; {word}
              </small>
            </div>
          ))}
        </div>
        <div className="focal-cloud" ref={field} />
      </div>
      <Mixer
        rail={rail}
        recipe={recipe}
        update={update}
        offset={offset}
        shift={shift}
        compare={compare}
        show={show}
      />
      <section id="scene-layers" data-control="layers" aria-label="AI 设计实验，拆解图层">
        <Scrubber
          className="drag-cell plates-handle"
          relative
          label="拖动改变图层间距"
          value={width}
          onChange={spread}
        >
          <span />
        </Scrubber>
        <div className="shot-caption" data-caption="layers">
          <div className="shot-copy">
            <small className="slug">
              04 / 06 <span /> AI 实验 02 · 图层
            </small>
            <h2>
              {selected === -1 ? '光，落在哪一层？' : num(selected + 1) + '  /  ' + names[selected]}
            </h2>
            <p>保留尽头的亮处，地面才像是湿的。点选编号，单看一层。</p>
          </div>
          <div className="tools separation-tools">
            <div className="layer-picker">
              {names.map((name, i) => (
                <button
                  key={name}
                  aria-label={'单看' + name}
                  aria-pressed={selected === i}
                  onClick={() => chooseLayer(i)}
                >
                  {num(i + 1)}
                </button>
              ))}
            </div>
            <button
              className="line-action"
              onClick={() => {
                select(-1);
                spread(width > 0.49 ? 0 : 1);
              }}
            >
              {width > 0.49 ? '收拢' : '拆分'} <span>{width > 0.49 ? '→←' : '←→'}</span>
            </button>
          </div>
        </div>
      </section>
      <section id="scene-world" data-control="world" aria-label="AI 设计实验，二维画面的点云空间">
        <Scrubber
          className="drag-cell room-handle"
          label="左右拖动旋转点云"
          relative
          value={turn}
          onChange={(v) => {
            flatten(false);
            rotate(v);
          }}
        >
          <span />
        </Scrubber>
        <div className="shot-caption" data-caption="world">
          <div className="shot-copy">
            <small className="slug">
              04 / 06 <span /> AI 实验 03 · 单图空间
            </small>
            <h2>走进一张照片。</h2>
            <p>用透视估算远近，再把像素推向深处。拖动视角，看看边界。</p>
          </div>
          <div className="tools room-tools">
            <label className="lab-dial">
              镜头推进
              <input
                type="range"
                aria-label="镜头推进"
                min="0"
                max="100"
                value={Math.round(zoom * 100)}
                onChange={(e) => {
                  flatten(false);
                  push(+e.target.value / 100);
                }}
              />
            </label>
            <button className="line-action" onClick={() => flatten(!flat)} aria-pressed={flat}>
              {flat ? '回到空间' : '看平面'} <span>↔</span>
            </button>
            <button
              className="icon-cap"
              onClick={() => {
                rotate(0.5);
                push(0.32);
                flatten(false);
              }}
              aria-label="复位视角"
            >
              <Icon name="reset" size={17} />
            </button>
          </div>
        </div>
      </section>
      <div className="lab-notches" ref={nav} data-control="ai layers world">
        {failed ? (
          <span role="alert">实验影像暂时无法读取</span>
        ) : (
          stages.map((id, i) => (
            <button data-lab={id} key={id} onClick={() => rail.to(STOPS[id])}>
              {studies[i]}
            </button>
          ))
        )}
      </div>
    </>
  );
}
