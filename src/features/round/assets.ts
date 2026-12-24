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
/** 拆开白光时用到的颜色，取自这几张联想图。 */
export const PRISM = [
  'bubble',
  'umbrella',
  'orange',
  'sun',
  'clock',
  'onsen',
  'jelly',
  'window',
  'wheel',
  'lantern',
  'tunnel',
  'pearl',
];

/** 还没发生的设计。画面由 AI 生成，想法不是任何客户的项目。 */
export const LATER_LIST = [
  {
    id: 'poster',
    year: '2028',
    name: '会谢的海报',
    text: '展览开幕那天它开花，闭幕那天谢掉。不用派人去撕。',
  },
  {
    id: 'peel',
    year: '2031',
    name: '剥开就是说明书',
    text: '说明书印在橘子皮上，剥完刚好读完。没有盒子，也没有要扔的东西。',
  },
  {
    id: 'moon',
    year: '2035',
    name: '月球航站楼',
    text: '那里的一个白天有地球上两个星期长，影子走得很慢，正好拿来指路。',
  },
  {
    id: 'dusk',
    year: '2039',
    name: '瓶装的傍晚',
    text: '日落后第七分钟的那种蓝，装瓶，当晚用完。',
  },
  {
    id: 'chair',
    year: '2043',
    name: '自己去晒太阳的椅子',
    text: '你坐不坐，它都要去。',
  },
  {
    id: 'cat',
    year: '2047',
    name: '给猫用的界面',
    text: '只有一个按钮，按了什么也不会发生。试用的猫都很满意。',
  },
  {
    id: 'phone',
    year: '2060',
    name: '最后一块屏幕',
    text: '展签上写着：从前的人，每天低头看它好几个小时。',
  },
] as const;
/** 五种材质，各有各的反应。 */
export const MATTERS = [
  { name: '果冻', text: '碰一下，要晃很久。' },
  { name: '毛球', text: '怕生，手一靠近就躲。' },
  { name: '水银', text: '黏人，你去哪儿它鼓到哪儿。' },
  { name: '陶土', text: '记仇，按过的坑都留着。' },
  { name: '石头', text: '不理你。' },
];
