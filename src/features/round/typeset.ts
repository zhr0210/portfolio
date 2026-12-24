/**
 * 排版：一段文字绕开一个圆。
 * 只做计算，不碰画布。坐标单位是 CSS 像素，圆可以在任何位置。
 */
export type Circle = { x: number; y: number; r: number };
export type Page = { left: number; right: number; top: number; bottom: number };
export type Slot = { x: number; y: number; size: number };

const LEAD = 1.34;
const HEAD = 2.1;
/** 不能出现在行首的标点。 */
const HANG = new Set('，。、；：？！」』》）');

/** 圆在一行里占掉的横向范围。行的上下两边都不许碰到圆。 */
function blocked(circle: Circle, top: number, bottom: number) {
  const dy = circle.y < top ? top - circle.y : circle.y > bottom ? circle.y - bottom : 0;
  if (dy >= circle.r) return null;
  const half = Math.sqrt(circle.r * circle.r - dy * dy);
  return [circle.x - half, circle.x + half] as const;
}

/**
 * 逐行填字。head 个字用大号排在最前面，其余用 size。
 * 放不下时返回的数组比 text 短。
 */
export function flow(text: string, head: number, page: Page, size: number, circle: Circle) {
  const out: Slot[] = [];
  let i = 0,
    y = page.top;
  while (i < text.length) {
    const big = i < head,
      em = big ? size * HEAD : size,
      line = em * (big ? 1.18 : LEAD);
    if (y + em > page.bottom + 0.5) break;
    const wall = blocked(circle, y, y + em);
    const spans: [number, number][] = wall
      ? [
          [page.left, Math.min(page.right, wall[0])],
          [Math.max(page.left, wall[1]), page.right],
        ]
      : [[page.left, page.right]];
    const last = big ? head : text.length;
    for (const [from, to] of spans) {
      const room = Math.floor((to - from + 0.01) / em);
      // 太窄的缝不放字，免得圆边上挂着孤零零的一个。
      if (room < 2) continue;
      // 圆左边的字贴着圆，右边的字也贴着圆：余量留在版心外侧。
      const lean = wall && to < page.right - 1 ? to - room * em : from;
      let n = 0;
      while (n < room && i < last) {
        out.push({ x: lean + n * em, y, size: em });
        n++;
        i++;
      }
      // 行首标点挂到这一行末尾外面。
      if (i < last && n && HANG.has(text[i])) {
        out.push({ x: lean + n * em, y, size: em });
        i++;
      }
    }
    y += line;
  }
  return out;
}

/** 找到圆无论停在哪里都放得下全文的最大字号。 */
export function fit(text: string, head: number, page: Page, radius: number, max = 72) {
  const spots = [0.12, 0.5, 0.88].flatMap((u) =>
    [0.15, 0.5, 0.85].map((v) => ({
      x: page.left + (page.right - page.left) * u,
      y: page.top + (page.bottom - page.top) * v,
      r: radius,
    })),
  );
  for (let size = max; size > 11; size -= 0.5)
    if (spots.every((c) => flow(text, head, page, size, c).length === text.length)) return size;
  return 11;
}
