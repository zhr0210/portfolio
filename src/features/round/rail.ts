import { END, laterStop, STOPS, type SceneId } from './score.ts';

/** React 与舞台之间的线。舞台启动后接管这些动作；WebGL 不可用时仍能滚动。 */
export function createRail() {
  return {
    onFlat: () => {},
    onLater: (_index: number) => {},
    onCard: (_index: number) => {},
    onMatter: (_kind: number) => {},
    /** 选中了一张海报，或把它放回墙上（-1）。 */
    onPoster: (_id: number) => {},
    onPalette: (_index: number, _colors: string[]) => {},
    to: (_p: number, _instant?: boolean) => {},
    /** 换两个字，做一件新的雕塑。 */
    spell: (_pair: string[]) => {},
    /** 转到某一面：0 正面，0.5 墙角，1 侧面。 */
    turn: (_side: number) => {},
    /** 换一墙海报。 */
    reprint: () => {},
    /** 放大第几张；传 -1 放回去，不传就随手拿一张。 */
    pick: (_id?: number) => {},
    /** 把正在看的那一张画成大图。 */
    save: (): Promise<Blob | null> => Promise.resolve(null),
    matter: (_kind: number) => {},
    /** 把当前画面拆散再拼回去。 */
    burst: () => {},
    collect: () => {},
    request: () => {},
  };
}
export type Rail = ReturnType<typeof createRail>;

/** 顶部的圆点等距排开，章节长短不一，所以拖动位置要分段换算。 */
const MARKS: SceneId[] = ['hero', 'me', 'form', 'dream', 'later', 'contact'];
const STARTS = MARKS.map((id) => (id === 'later' ? laterStop(0) : STOPS[id]));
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
