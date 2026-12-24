import { END, STOPS, WORKS_AT, type SceneId } from './score';

/** React 与舞台之间的线。舞台启动后接管这些动作；WebGL 不可用时仍能滚动。 */
export function createRail() {
  return {
    onFlat: () => {},
    onStep: (_step: number) => {},
    onWork: (_index: number) => {},
    onChoose: (_layer: number) => {},
    to: (_p: number, _instant?: boolean) => {},
    /** 按住滑杆时由手决定停在哪一步；传 null 交还给滚动。 */
    step: (_value: number | null) => {},
    choose: (_layer: number) => {},
    toggle: (_layer: number, _on: boolean) => {},
    /** 返回这一层最终会停在哪个候选：加载失败时退回原来的那个。 */
    redraw: async (_layer: number, option: number): Promise<number> => option,
    look: (_dx: number, _dy: number) => {},
    rect: (): DOMRect | null => null,
    collect: () => {},
    request: () => {},
  };
}
export type Rail = ReturnType<typeof createRail>;

/** 顶部七颗月亮等距排开，章节长短不一，所以拖动位置要分段换算。 */
const MARKS: SceneId[] = ['hero', 'profile', 'diffuse', 'layers', 'world', 'rolls', 'contact'];
const STARTS = MARKS.map((id) => (id === 'rolls' ? WORKS_AT - 0.4 : id === 'hero' ? 0 : STOPS[id]));
export function moonAt(ratio: number) {
  const x = Math.min(1, Math.max(0, ratio)) * (MARKS.length - 1),
    i = Math.min(MARKS.length - 2, Math.floor(x));
  return (STARTS[i] + (STARTS[i + 1] - STARTS[i]) * (x - i)) / END;
}
/** 每颗月亮从亏到满对应的进度区间。 */
export const moons = MARKS.map((id, i) => ({
  id,
  from: (i ? STARTS[i - 1] + (STARTS[i] - STARTS[i - 1]) * 0.35 : -0.01) / END,
  to: Math.max(0.0001, STARTS[i] / END),
}));
