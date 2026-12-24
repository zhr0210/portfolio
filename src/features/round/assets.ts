import { projects } from '../../data/projects.js';

/** 联想图：每张图里的圆都在正中，半径是短边的 300/1024。shape 决定图框。 */
export type Shape = 's' | 't' | 'w';
export const CARDS: { id: string; name: string; shape: Shape }[] = [
  { id: 'moon', name: '月亮', shape: 't' },
  { id: 'egg', name: '煎蛋', shape: 's' },
  { id: 'vinyl', name: '唱片', shape: 'w' },
  { id: 'gate', name: '月洞门', shape: 't' },
  { id: 'eye', name: '猫眼', shape: 's' },
  { id: 'porthole', name: '舷窗', shape: 'w' },
  { id: 'orange', name: '血橙', shape: 's' },
  { id: 'tunnel', name: '隧道口', shape: 't' },
  { id: 'bubble', name: '肥皂泡', shape: 'w' },
  { id: 'coffee', name: '拿铁', shape: 's' },
  { id: 'lantern', name: '灯笼', shape: 't' },
  { id: 'eclipse', name: '日食', shape: 'w' },
  { id: 'drum', name: '鼓', shape: 's' },
  { id: 'jelly', name: '水母', shape: 't' },
  { id: 'umbrella', name: '油纸伞', shape: 'w' },
  { id: 'tree', name: '年轮', shape: 's' },
  { id: 'wheel', name: '摩天轮', shape: 't' },
  { id: 'planet', name: '木星', shape: 'w' },
  { id: 'pizza', name: '披萨', shape: 's' },
  { id: 'speaker', name: '喇叭', shape: 't' },
  { id: 'onsen', name: '温泉', shape: 'w' },
  { id: 'clock', name: '挂钟', shape: 's' },
  { id: 'window', name: '玫瑰窗', shape: 't' },
  { id: 'pearl', name: '珍珠', shape: 'w' },
  { id: 'sun', name: '向日葵', shape: 's' },
  { id: 'dandelion', name: '蒲公英', shape: 't' },
  { id: 'well', name: '井口', shape: 's' },
  { id: 'basket', name: '篮球', shape: 't' },
  { id: 'button', name: '纽扣', shape: 's' },
  { id: 'mooncake', name: '月饼', shape: 's' },
];
/** 图框的半宽、半高，以圆的半径为 1。 */
export const HALF: Record<Shape, readonly [number, number]> = {
  s: [512 / 300, 512 / 300],
  t: [512 / 300, 700 / 300],
  w: [700 / 300, 512 / 300],
};
/** 最后一张不是生成的：《春馔》里的潮式鱼饭卷。 */
export const PLATE = { src: '/images/round/plate.webp' };

/** 镜头对着的照片，取自《启幕大促》。focus 是一开始对焦的位置。 */
export const SHOT = {
  src: '/images/round/shot.webp',
  depth: '/images/round/shot-depth.webp',
  focus: [0.62, 0.5] as const,
};
/** 片盘上的二十四格，from 是每一格出自第几件作品。最后一格留给调色。 */
export const REEL = {
  src: '/images/round/reel.webp',
  small: '/images/round/m/reel.webp',
  cols: 6,
  from: [3, 3, 2, 3, 3, 7, 7, 7, 7, 5, 5, 7, 7, 1, 1, 3, 2, 4, 2, 1, 2, 3, 3, 2],
};

/** 排版一章的正文：标题之后，是七件作品各自的设计理由。 */
const HEADLINE = '排版，是让路。';
export const PASSAGE = {
  text: HEADLINE + projects.map((p) => p.decision).join(''),
  head: [...HEADLINE].length,
  headline: HEADLINE,
};
