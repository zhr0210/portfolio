import { useEffect, useLayoutEffect, useRef } from 'react';
import { VideoReel } from '../../src/features/reel/video-reel.js';
import '../../src/features/reel/video-reel.css';
import { Arrow } from './common';

export default function Film({ active, back }: { active: boolean; back: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const instance = useRef<VideoReel | null>(null);
  useLayoutEffect(() => {
    const host = ref.current!;
    const reel = new VideoReel(host, { standalone: true, returnUrl: location.href });
    instance.current = reel;
    const link = host.querySelector('a')!;
    const returnToWork = (e: Event) => {
      e.preventDefault();
      back();
    };
    link.addEventListener('click', returnToWork);
    return () => {
      link.removeEventListener('click', returnToWork);
      reel.destroy();
      instance.current = null;
    };
  }, []);
  useEffect(() => {
    instance.current?.setActive(active);
  }, [active]);
  return (
    <>
      <div ref={ref} className="reel-host" />
      <button className="reel-back" onClick={back}>
        <Arrow angle={180} /> 精选作品 <span className="micro">影像测试 / Demo</span>
      </button>
    </>
  );
}
