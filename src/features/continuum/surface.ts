import { useEffect, useRef, type RefObject } from 'react';

export type Study = { draw: (time: number, input: number) => void; dispose?: () => void };
export type MakeStudy = (canvas: HTMLCanvasElement) => Study;

/** Posters share an on-demand clock. Stop offscreen, when hidden or when a modal opens. */
export function useStudy(factory: MakeStudy, amount: number, running: boolean) {
  const ref = useRef<HTMLCanvasElement>(null);
  const current = useRef({ amount, play: running });
  const kick = useRef<() => void>(() => {});
  current.current = { amount, play: running };
  useEffect(() => {
    const canvas = ref.current!;
    let study: Study | undefined,
      visible = false,
      frame = 0,
      previous = 0,
      time = 0;
    const request = () => {
      if (!visible || document.hidden || document.body.dataset.overlayOpen || frame) return;
      frame = requestAnimationFrame(paint);
    };
    function paint(now: number) {
      frame = 0;
      if (!visible || document.hidden || document.body.dataset.overlayOpen) return;
      const { play, amount } = current.current;
      const delta = now - previous;
      if (play && previous && delta < 32) {
        request();
        return;
      }
      if (play && previous) time += Math.min(delta, 75) / 1000;
      previous = play ? now : 0;
      study ??= factory(canvas);
      study.draw(time, amount);
      if (play) request();
    }
    const refresh = () => {
      previous = 0;
      request();
    };
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) refresh();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
        previous = 0;
      }
    });
    const size = new ResizeObserver(refresh);
    view.observe(canvas);
    size.observe(canvas);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('resume-scroll', refresh);
    kick.current = request;
    return () => {
      cancelAnimationFrame(frame);
      view.disconnect();
      size.disconnect();
      study?.dispose?.();
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('resume-scroll', refresh);
      kick.current = () => {};
    };
  }, [factory]);
  useEffect(() => kick.current(), [amount, running]);
  return ref;
}

export function fit(canvas: HTMLCanvasElement, limit = 1200) {
  const scale = Math.min(2, devicePixelRatio, limit / Math.max(1, canvas.clientWidth));
  const width = Math.round(canvas.clientWidth * scale),
    height = Math.round(canvas.clientHeight * scale);
  if (!width || !height) return false;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return true;
}

export function useProximity(
  ref: RefObject<HTMLElement | null>,
  enabled: (visible: boolean) => void,
  distance = '0px',
) {
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => enabled(entry.isIntersecting), {
      rootMargin: distance,
    });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, enabled, distance]);
}
