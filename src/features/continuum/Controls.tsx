import { useRef, type CSSProperties, type ReactNode, type PointerEvent } from 'react';
import { clamp } from './timeline';

export const num = (n: number) => String(n).padStart(2, '0');
export const styleVars = (values: Record<string, string | number>) => values as CSSProperties;
export const corridor = '/images/about-crops/corridor.webp';

export function Corners() {
  return (
    <span className="registration" aria-hidden>
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

type ScrubProps = {
  label: string;
  className: string;
  value: number;
  onChange: (n: number) => void;
  children: ReactNode;
  style?: CSSProperties;
  relative?: boolean;
};
/** Horizontal touch input belongs to the study. A vertical gesture stays with the page. */
export function Scrubber({
  label,
  className,
  children,
  style,
  value,
  onChange,
  relative = false,
}: ScrubProps) {
  const drag = useRef<{ x: number; y: number; value: number; id: number; moved: boolean } | null>(
    null,
  );
  const update = (e: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    if (
      !start.moved &&
      e.pointerType === 'touch' &&
      Math.abs(dx) < Math.max(4, Math.abs(e.clientY - start.y))
    )
      return;
    start.moved = true;
    const r = e.currentTarget.getBoundingClientRect();
    onChange(
      clamp(relative ? start.value + dx / (r.width * 0.68) : (e.clientX - r.left) / r.width),
    );
  };
  return (
    <div
      className={'ct-scrubber ' + className}
      role="slider"
      aria-label={label}
      aria-valuenow={Math.round(value * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0}
      style={style}
      onKeyDown={(e) => {
        const next: Record<string, number> = {
          Home: 0,
          End: 1,
          ArrowLeft: value - 0.05,
          ArrowRight: value + 0.05,
        };
        if (!Object.hasOwn(next, e.key)) return;
        e.preventDefault();
        onChange(clamp(next[e.key]));
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, value, moved: false };
        e.currentTarget.setPointerCapture(e.pointerId);
        update(e);
      }}
      onPointerMove={update}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
      onPointerUp={(e) => {
        if (drag.current && !drag.current.moved && !relative) {
          const r = e.currentTarget.getBoundingClientRect();
          onChange(clamp((e.clientX - r.left) / r.width));
        }
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    >
      {children}
    </div>
  );
}
