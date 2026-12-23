import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useScrollLock } from './ui.js';

/** 原生模态框：焦点约束、Esc 与焦点归还都交给浏览器；这里只负责离场动画和暂停身后的渲染。 */
export function useModal(onClose: () => void, exit = 320, reduced = false) {
  const ref = useRef<HTMLDialogElement>(null);
  const [leaving, setLeaving] = useState(false);
  const timer = useRef(0);
  const done = useRef(onClose);
  done.current = onClose;
  useScrollLock();
  const close = useCallback(() => {
    if (timer.current) return;
    setLeaving(true);
    timer.current = window.setTimeout(() => ref.current?.close(), reduced ? 0 : exit);
  }, [exit, reduced]);
  useLayoutEffect(() => {
    const el = ref.current!;
    if (!el.open) {
      el.showModal();
      // 触屏上不自动弹出键盘。
      const first = el.querySelector<HTMLElement>('[data-autofocus]');
      if (first && !(first.matches('input') && matchMedia('(pointer: coarse)').matches))
        first.focus({ preventScroll: true });
    }
    const cancel = (e: Event) => {
      if (e.target !== el) return;
      e.preventDefault();
      close();
    };
    const closed = (e: Event) => {
      if (e.target === el) done.current();
    };
    el.addEventListener('cancel', cancel);
    el.addEventListener('close', closed);
    return () => {
      el.removeEventListener('cancel', cancel);
      el.removeEventListener('close', closed);
    };
  }, [close]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { ref, close, leaving };
}
