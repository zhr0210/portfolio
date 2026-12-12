import { useEffect, useRef, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { archiveItems } from '../../data/profile.js';
import { Scrubber } from './Controls';
import { type Transport, useFrame } from './camera';
import { approach, clamp, shot, smooth } from './timeline';
import { timecode, FRAMES, frameAt, shotAt } from './edit';
import { createFilm } from './filmStock';

type Props = { rail: Transport; reduced: boolean; onResume: () => void };
export function FilmObject({ rail, reduced, onResume }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const renderer = useRef<ReturnType<typeof createFilm> | null>(null);
  const cut = useRef<HTMLDivElement>(null),
    type = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState(false);
  const [playing, play] = useState(false),
    [reverse, flip] = useState(false);
  const [variant, choose] = useState(0),
    [rotation, rotate] = useState(0.5);
  const [paused, pause] = useState(reduced);
  const [cursor, seek] = useState(0.81);
  const time = useRef(0),
    level = useRef(0),
    turn = useRef(0),
    zoom = useRef(0),
    reel = useRef(0.81),
    roll = useRef(0.81),
    fresh = useRef(true);
  useEffect(() => {
    const engine = createFilm(mount.current!, () => rail.request());
    renderer.current = engine;
    rail.request();
    const stop = () => {
      if (
        document.hidden ||
        document.body.dataset.overlayOpen ||
        document.body.dataset.space === 'works'
      )
        play(false);
    };
    const sub = new AbortController();
    document.addEventListener('visibilitychange', stop, { signal: sub.signal });
    window.addEventListener('pause-scroll', stop, { signal: sub.signal });
    window.addEventListener('portfolio-space-change', stop, { signal: sub.signal });
    return () => {
      sub.abort();
      renderer.current = null;
      engine.dispose();
    };
  }, [rail]);
  useEffect(() => {
    pause(reduced);
  }, [reduced]);
  useEffect(
    () => rail.request(),
    [rail, focus, playing, reverse, variant, rotation, paused, cursor],
  );

  useFrame(rail, ({ p, x, y, w, h, dt, scene, still }) => {
    if (playing && scene !== 'method') play(false);
    if (p < 0.001 || p > 4.08) {
      mount.current!.style.opacity = '0';
      cut.current!.style.opacity = type.current!.style.opacity = '0';
      return;
    }
    if (playing && scene === 'method') {
      reel.current = Math.min(1, reel.current + dt / 6000);
      if (frameAt(reel.current) !== frameAt(cursor) || reel.current === 1) seek(reel.current);
      if (reel.current === 1) play(false);
    }
    const active = !paused && p > 2.26 && p < 3.92;
    if (active) time.current += dt * 0.001;
    const follow = (prev: number, target: number, ms: number) =>
      still ? target : approach(prev, target, dt, ms);
    const next = reverse ? 1 - reel.current : reel.current;
    roll.current = follow(roll.current, next, 64);
    level.current = follow(level.current, variant, 270);
    zoom.current = follow(zoom.current, Number(focus), 140);
    turn.current = follow(turn.current, (rotation - 0.5) * 5.4, 86);
    const t = still ? Math.min(4, Math.round(p)) : p;
    const presentation = still ? 1 - smooth(0.24, 0.485, Math.abs(p - t)) * 0.87 : 1;
    const strength = shot(p, 2, 0.82),
      typeWeight = shot(p, 3, 0.71, 0.52);
    const scale = still ? 1 : 1.24 - 0.24 * strength;
    const film = mount.current!;
    film.style.setProperty('--exposure', String(presentation));
    cut.current!.style.opacity = String(strength * 0.94);
    cut.current!.style.transform =
      'translate3d(' +
      ((p - 2) * (still ? 0 : -24) + x * 1.25) +
      'vw,' +
      ((p - 2) * (still ? 0 : -19) + y * 1.4) +
      'vh,0) scale(' +
      scale +
      ')';
    type.current!.style.opacity = String(0.67 * typeWeight);
    type.current!.style.transform =
      'translate3d(' + ((3 - p) * (still ? 0 : 35) - x * 2) + 'vw,' + -y * 1.3 + 'vh,0)';
    const advance = smooth(1.19, 1.98, t);
    const position =
      advance * (roll.current * 1.34 - 0.17 + 0.32 * (t - 2)) + smooth(2.17, 2.91, t) * 1.14;
    const center =
      scene === 'profile' && zoom.current > 0 ? smooth(0.42, 0.64, y) * zoom.current : 0;
    renderer.current?.paint({
      p: t,
      mx: x * (1 - center),
      my: y * (1 - center) - 0.19 * center,
      aspect: w / h,
      time: time.current,
      turn: turn.current,
      style: level.current,
      focus: zoom.current * (1 - smooth(1.1, 1.48, t)),
      still,
      position,
    });
    return (
      active ||
      playing ||
      roll.current !== next ||
      level.current !== variant ||
      zoom.current !== Number(focus) ||
      turn.current !== (rotation - 0.5) * 5.4
    );
  });
  const move = (n: number) => {
    fresh.current = false;
    reel.current = n;
    play(false);
    seek(n);
  };
  const toggle = () => {
    if (!playing && (cursor >= 0.999 || fresh.current)) {
      reel.current = 0;
      seek(0);
    }
    fresh.current = false;
    play(!playing);
  };
  const f = frameAt(cursor);
  return (
    <>
      <div className="film-surface" aria-hidden>
        <div className="cut-wall" ref={cut}>
          CUT
        </div>
        <div className="type-wall" ref={type}>
          {variant ? 'BERLIN' : 'SONIC'}
        </div>
        <div className="film-object" ref={mount} />
      </div>
      <section id="scene-profile" data-control="profile" aria-label="观看方式，取景">
        <button
          className="focus-plane"
          onClick={() => setFocus(!focus)}
          aria-pressed={focus}
          aria-label={focus ? '退出放大取景' : '局部放大取景'}
        />
        <div className="focus-guides" data-caption="profile" aria-hidden>
          <b />
          <b />
          <b />
          <b />
        </div>
        <div className="shot-caption" data-caption="profile">
          <div className="shot-copy">
            <small className="slug">
              01 / 06 <span /> AI 影像习作
            </small>
            <h2>人再近一点，山就小了。</h2>
            <p>我把人留在山脊上，让空白交代距离。</p>
          </div>
          <div className="tools">
            <button className="line-action" aria-pressed={focus} onClick={() => setFocus(!focus)}>
              <i className="focus-icon" />
              {focus ? '还原' : '放大取景'}
            </button>
            <button className="line-action" onClick={onResume}>
              关于我的工作
              <Icon name="diagonal" size={17} />
            </button>
          </div>
        </div>
      </section>
      <section id="scene-method" data-control="method" aria-label="创作过程，胶片剪辑">
        <Scrubber
          className="drag-cell"
          relative
          label="左右拖动胶片"
          value={cursor}
          onChange={move}
        >
          <span />
        </Scrubber>
        <div className="shot-caption" data-caption="method">
          <div className="shot-copy">
            <small className="slug">
              02 / 06 <span /> 24 FPS
            </small>
            <h2>{reverse ? '离开城市，走上山脊。' : '离开山脊，走进城市。'}</h2>
            <p>两个镜头换个顺序，归途也能变成出走。</p>
          </div>
          <div className="tools cut-control">
            <button
              className="icon-cap"
              aria-label={playing ? '暂停胶片' : '播放六秒胶片'}
              aria-pressed={playing}
              onClick={toggle}
            >
              {playing ? 'Ⅱ' : <Icon name="play" size={21} />}
            </button>
            <div className="transport-control">
              <div className="take-counter">
                <span>{timecode(f)}</span>
                <span>{shotAt(f, reverse) ? 'B' : 'A'} &nbsp;/&nbsp; 06s</span>
              </div>
              <input
                type="range"
                aria-label="逐帧浏览胶片"
                min={0}
                max={FRAMES - 1}
                value={f}
                onChange={(e) => move(+e.target.value / (FRAMES - 1))}
              />
            </div>
            <button
              className="line-action"
              onClick={() => {
                flip(!reverse);
                move(0);
              }}
              aria-pressed={reverse}
            >
              调换顺序 <span>⇄</span>
            </button>
          </div>
        </div>
      </section>
      <section id="scene-archive" data-control="archive" aria-label="字形实验">
        <Scrubber
          className="drag-cell"
          relative
          value={rotation}
          onChange={rotate}
          label="左右拖动旋转立体字带"
        >
          <span />
        </Scrubber>
        <div className="shot-caption" data-caption="archive">
          <div className="shot-copy">
            <small className="slug">
              03 / 06 <span /> {archiveItems[variant].year} · 动态排版
            </small>
            <h2>{archiveItems[variant].title}</h2>
            <p>
              {variant
                ? '让折痕截断字母，试试看，还能读出 Berlin 吗？'
                : '把字排上一个结。转动它，找出能读完 Sonic 的角度。'}
            </p>
          </div>
          <div className="tools type-tools">
            {['Sonic', 'Berlin'].map((name, i) => (
              <button
                key={name}
                className="line-action"
                aria-pressed={variant === i}
                onClick={() => choose(i)}
              >
                {name}
              </button>
            ))}
            <button
              className="icon-cap"
              onClick={() => pause(!paused)}
              aria-label={paused ? '启动字带' : '暂停字带'}
              aria-pressed={!paused}
            >
              {paused ? <Icon name="play" size={21} /> : 'Ⅱ'}
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
