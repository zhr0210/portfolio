const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** 视口在整张长图里占的位置，用于右侧全长缩图的取景框。 */
export function frameWindow(scroll: number, view: number, top: number, height: number) {
  const from = clamp((scroll - top) / height),
    to = clamp((scroll + view - top) / height);
  return {
    top: from,
    size: Math.max(0, to - from),
    progress: clamp((scroll - top + view / 2) / height),
    end: clamp((scroll + view - (top + height)) / view),
  };
}
/**
 * 指针绕圆心的角度换成阅读位置，正上方为起点，顺时针走满一圈是全长。
 * 传入上一次的位置时，越过起点不会从尾跳回头。
 */
export function dialRatio(
  box: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
  before?: number,
) {
  const angle = Math.atan2(x - box.left - box.width / 2, box.top + box.height / 2 - y);
  const ratio = (angle / (Math.PI * 2) + 1) % 1;
  if (before === undefined || Math.abs(ratio - before) <= 0.5) return ratio;
  return before > 0.5 ? 1 : 0;
}
/** 标题过长时断成两行，保持超大字号，也不留单字。 */
export function splitTitle(title: string) {
  if (title.length <= 3) return [title];
  const at = title.length > 5 ? 3 : 2;
  return [title.slice(0, at), title.slice(at)];
}
