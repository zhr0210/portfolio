import { useRef, type PointerEvent } from 'react';
import { useFrame, type Transport } from './camera';
import { END, SCENES, STOPS, clamp, shot, smooth } from './timeline';

export function Optics({ rail }: { rail: Transport }) {
  const room = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const axis = useRef<HTMLDivElement>(null);
  useFrame(rail, ({ p, x, y, velocity, still }) => {
    const bg = room.current!,
      light = ghost.current!;
    const t = still ? Math.round(p) : p;
    bg.style.opacity = String(smooth(0.11, 0.94, p));
    const glow =
      0.42 * shot(t, 2, 1.08) +
      0.62 * shot(t, 3, 1.21) +
      0.24 * shot(t, 4, 1.26) +
      0.61 * shot(t, 5, 1.36) +
      0.32 * shot(t, 6, 1.1) +
      0.49 * smooth(6.36, 7.4, t);
    bg.style.setProperty('--light', String(glow));
    const xx = 23 * Math.sin(t * 1.83) - 3 * x,
      yy = 17 * Math.cos(t * 1.6) - 4 * y;
    light.style.transform =
      'translate3d(' +
      xx +
      'vw,' +
      yy +
      'vh,0) rotate(' +
      (t * 63 + 23 * x - 9 * y) +
      'deg) scale(' +
      (1 + Math.min(0.24, Math.abs(velocity) * 20)) +
      ')';
    axis.current!.style.transform =
      'translate3d(' +
      -xx * 0.53 +
      'vw,' +
      -yy * 0.34 +
      'vh,0) rotate(' +
      (-t * 39 + 7 * y) +
      'deg)';
  });
  return (
    <div ref={room} className="light-chamber" aria-hidden>
      <div className="sweep" ref={ghost} />
      <div className="sweep secondary" ref={axis} />
      <div className="emulsion-grain" />
    </div>
  );
}

export function Track({ rail }: { rail: Transport }) {
  const set = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      rail.to(END * clamp((e.clientY - box.top) / box.height), true);
  };
  return (
    <div
      className="camera-track"
      role="slider"
      tabIndex={0}
      aria-label="拖动浏览整段作品集"
      aria-orientation="vertical"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        set(e);
      }}
      onPointerMove={set}
      onKeyDown={(e) => {
        const positions = SCENES.map((id) => STOPS[id]);
        const steps: Record<string, number> = {
          Home: 0,
          End: END,
          ArrowDown: rail.current + 0.12,
          ArrowUp: rail.current - 0.12,
          PageDown: positions.find((v) => v > rail.current + 0.05) ?? END,
          PageUp: positions.filter((v) => v < rail.current - 0.05).at(-1) ?? 0,
        };
        if (Object.hasOwn(steps, e.key)) {
          e.preventDefault();
          rail.to(steps[e.key]);
        }
      }}
    >
      <div className="track-scale">
        {SCENES.map((k) => (
          <i key={k} style={{ top: (STOPS[k] / END) * 100 + '%' }} />
        ))}
        <b>
          <span className="track-count">00</span>
        </b>
      </div>
    </div>
  );
}
