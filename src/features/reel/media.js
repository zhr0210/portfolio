import { asset } from '../../lib/assets.js';

// The standalone study serves just the reel media at its root. Tests read identical bytes.
export function reelAsset(name) {
  if (typeof document === 'undefined') {
    const moduleURL = import.meta.url;
    return new URL('../../../public/reel/' + name, moduleURL).href;
  }
  const path = import.meta.env.REEL_ONLY ? '../../' + name : asset('/reel/' + name);
  return new URL(path, document.baseURI).href;
}
