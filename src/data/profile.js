// Only add verified personal details here. Empty values are never replaced with invented data.
const profile = {
  name: 'Kilian Zhou',
  title: '平面设计师 & 摄影摄像师 & 剪辑师',
  email: '',
  resumeUrl: '',
  // e.g. '/resume.pdf' after you supply the real document
  siteUrl: '',
  socials: [],
  // { label: 'Behance', url: 'https://...' }
  skills: ['品牌与平面设计', '摄影与摄像', '剪辑与专业调色', 'AI 创意工作流'],
};
/** 每项能力的具体范围。键与 skills 一致。 */
const NOTES = {
  品牌与平面设计: '长图、活动视觉、版式系统',
  摄影与摄像: '建筑、空间、餐饮与现场',
  剪辑与专业调色: '叙事节奏、镜头衔接、色彩',
  'AI 创意工作流': '图像习作与影像实验',
};
export { profile, NOTES };
const archiveItems = [
  {
    id: 'sonic',
    year: '2023',
    title: '声学字体探索',
    en: 'Sonic Typography Exploration',
    type: '交互设计',
    tag: 'INTERACTIVE',
    image: '/images/optimized/flight-3.webp',
    context: '探索声音波形与动态排版之间的同步性。通过生成算法，将声学参数转化为流动的视觉构架。',
    work: ['实时音频响应排版引擎', '视觉系统与数字界面的整合'],
  },
  {
    id: 'identity',
    year: '2022',
    title: '柏林时装周形象识别',
    en: 'Berlin Fashion Week Identity',
    type: '品牌设计',
    tag: 'IDENTITY',
    image: '/images/optimized/flight-0.webp',
    context: '原站收录的品牌系统探索：平衡工业感与现代时尚的精致。',
    work: ['品牌视觉系统', '形象识别与视觉语言'],
  },
];
export { archiveItems };
