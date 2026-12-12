import { useEffect, useRef } from 'react';

/** Return focus after WorkPreview has released its scroll lock and inert background.
 * The same origin survives switching projects inside the reader. */
export function useReaderOrigin(open: boolean) {
  const origin = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) return;
    const element = origin.current;
    origin.current = null;
    if (element?.isConnected && !element.closest('[inert]') && !document.body.dataset.overlayOpen)
      element.focus({ preventScroll: true });
  }, [open]);
  return origin;
}
