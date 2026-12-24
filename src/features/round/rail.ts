import { END, STOPS, workStop, type SceneId } from './score';

/** React 与舞台之间的线。舞台启动后接管这些动作；WebGL 不可用时仍能滚动。 */
export function createRail() {
  return {
    onFlat: () => {},
    onWork: (_index: number) => {},
    onCard: (_index: number) => {},
    onIris: (_open: number) => {},
    onFrame: (_index: number) => {},
    onTint: () => {},
    onPalette: (_index: number, _colors: string[]) => {},
    to: (_p: number, _instant?: boolean) => {},
    /** 光圈开到多大，0–1；传 null 交还给滚动。 */
    iris: (_value: number | null) => {},
    /** 把片盘转到某一格。 */
    frame: (_index: number) => {},
    /** 调色光点的位置，圆心为 0，圆周为 1。 */
    tint: (_x: number, _y: number) => {},
    rect: (): DOMRect | null => null,
    collect: () => {},
    request: () => {},
  };
}
export type Rail = ReturnType<typeof createRail>;

/** 顶部的圆点等距排开，章节长短不一，所以拖动位置要分段换算。 */
const MARKS: SceneId[] = ['hero', 'me', 'type', 'dream', 'pieces', 'contact'];
const STARTS = MARKS.map((id) => (id === 'pieces' ? workStop(0) : id === 'hero' ? 0 : STOPS[id]));
export function moonAt(ratio: number) {
  const x = Math.min(1, Math.max(0, ratio)) * (MARKS.length - 1),
    i = Math.min(MARKS.length - 2, Math.floor(x));
  return (STARTS[i] + (STARTS[i + 1] - STARTS[i]) * (x - i)) / END;
}
/** 每个圆点从亏到满对应的进度区间。 */
export const moons = MARKS.map((id, i) => ({
  id,
  from: (i ? STARTS[i - 1] + (STARTS[i] - STARTS[i - 1]) * 0.35 : -0.01) / END,
  to: Math.max(0.0001, STARTS[i] / END),
}));
