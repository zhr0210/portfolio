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
/** 点按缩图：让该处落在视口中央，不越过长图首尾。 */
export function seekFrom(ratio: number, view: number, top: number, height: number) {
  return Math.max(
    0,
    top + Math.min(Math.max(0, clamp(ratio) * height - view / 2), Math.max(0, height - view)),
  );
}
/** 标题过长时断成两行，保持超大字号，也不留单字。 */
export function splitTitle(title: string) {
  if (title.length <= 3) return [title];
  const at = title.length > 5 ? 3 : 2;
  return [title.slice(0, at), title.slice(at)];
}
