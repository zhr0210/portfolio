import { useEffect, useState } from 'react';
import { frames, projects } from '../../src/data/projects.js';

export const directions = { A: '折页', B: '长镜', C: '环场' };
export type Variant = keyof typeof directions;
export const variants = Object.keys(directions) as Variant[];
export const scenes = {
  hero: '首页',
  work: '精选作品',
  panorama: '全景预览',
  reel: '滚动影像',
  about: '关于我',
};
export type Scene = keyof typeof scenes;
export const entries = Object.keys(scenes) as Scene[];
export const num = (n: number) => String(n).padStart(2, '0');
export const wrap = (n: number, size = projects.length) => ((n % size) + size) % size;
export const slices = projects.map((p) => frames.filter((f) => f.projectId === p.id));
export type WorkProps = {
  index: number;
  select: (index: number) => void;
  open: (index: number, offset?: number) => void;
  reduced: boolean;
};

export function useReducedMotion() {
  const [mq] = useState(() => matchMedia('(prefers-reduced-motion: reduce)'));
  const [reduced, set] = useState(mq.matches);
  useEffect(() => {
    const update = () => set(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [mq]);
  return reduced;
}

export function Arrow({ angle = 0, size = 22 }: { angle?: number; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      style={{ transform: 'rotate(' + angle + 'deg)' }}
    >
      <path d="M2 14H25 M15 4l10 10-10 10" />
    </svg>
  );
}

export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-20 -20 40 40" fill="currentColor" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M-1.3 -3 L-1.3 -18 L1.3 -20 L1.3 -3Z" transform={`rotate(${i * 30})`} />
      ))}
    </svg>
  );
}

export function Stepper({ index, select }: Pick<WorkProps, 'index' | 'select'>) {
  return (
    <div className="steps">
      <button aria-label="上一件作品" onClick={() => select(wrap(index - 1))}>
        <Arrow angle={180} />
      </button>
      <button aria-label="下一件作品" onClick={() => select(wrap(index + 1))}>
        <Arrow />
      </button>
    </div>
  );
}
