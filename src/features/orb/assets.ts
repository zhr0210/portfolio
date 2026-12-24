/** 三张图层各有四个候选。第 0 个是原图拆出来的，其余在本机逐张重画。 */
export const LAYERS = [
  {
    name: '天',
    options: [
      { name: '天光', src: '/images/orb/sky-0.webp' },
      { name: '银河', src: '/images/orb/sky-1.webp' },
      { name: '极光', src: '/images/orb/sky-2.webp' },
      { name: '雷云', src: '/images/orb/sky-3.webp' },
    ],
  },
  {
    name: '山',
    options: [
      { name: '孤峰', src: '/images/orb/mid-0.webp' },
      { name: '巨浪', src: '/images/orb/mid-1.webp' },
      { name: '城市', src: '/images/orb/mid-2.webp' },
      { name: '沙丘', src: '/images/orb/mid-3.webp' },
    ],
  },
  {
    name: '人',
    options: [
      { name: '人', src: '/images/orb/front-0.webp' },
      { name: '枯树', src: '/images/orb/front-1.webp' },
      { name: '白马', src: '/images/orb/front-2.webp' },
      { name: '石碑', src: '/images/orb/front-3.webp' },
    ],
  },
] as const;

/** 七张长图压成的贴图：等分四段并排，绕开显卡的贴图高度上限。tone 是贴图到达前的底色。 */
export const STRIPS: { src: string; ratio: number; tone: [number, number, number] }[] = [
  { src: '/images/orb/roll-1.webp', ratio: 18.7889, tone: [0.79, 0.75, 0.7] },
  { src: '/images/orb/roll-2.webp', ratio: 15.2333, tone: [0.72, 0.64, 0.57] },
  { src: '/images/orb/roll-3.webp', ratio: 20.5583, tone: [0.8, 0.74, 0.67] },
  { src: '/images/orb/roll-4.webp', ratio: 13.4847, tone: [0.6, 0.71, 0.65] },
  { src: '/images/orb/roll-5.webp', ratio: 15.9625, tone: [0.49, 0.16, 0.14] },
  { src: '/images/orb/roll-6.webp', ratio: 16.2583, tone: [0.77, 0.8, 0.74] },
  { src: '/images/orb/roll-7.webp', ratio: 20.3708, tone: [0.8, 0.84, 0.73] },
];
