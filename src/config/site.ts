/**
 * 作品集调参入口。时间单位为毫秒。
 * CSS 长度写成带单位的字符串。修改保存后 Vite 会更新预览。
 */
export const siteConfig = {
  typography: {
    display: 'clamp(46px, 7.6vw, 148px)', // 章节大标题
    displayMobile: '13.2vw',
    body: 'clamp(15px, 1.12vw, 19px)',
    bodyMobile: '15px',
  },
  layout: {
    edge: '5vw', // 与英雄页文字左缘对齐
    chapterDistance: 165, // 相邻章节的滚动距离，单位 svh
  },
  motion: {
    openingDuration: 7160,
    cameraDamping: 120, // 方块墙跟随滚轮的时间常数，单位毫秒
    filmDamping: 95, // 影像转场跟随滚动的时间常数
    filmTravel: 62, // 从全景到影像的滚动长度，单位 dvh
    spaceDuration: 900, // 关于我 / 作品切换时长
    screenBoot: 1550, // 全景作品显现时长
  },
  reader: {
    speed: 46, // 自动阅读速度，像素 / 秒
  },
  gallery: {
    lensCore: 0.26, // 中心清晰区域，须大于 0
    lensHorizontal: 0.87, // 水平方向的镜头弯曲比例
    curve: 2.55,
    pressCurve: 1.65,
    initialPan: { x: 6.15, y: 4.48 },
    desktopColumnsVisible: 5.65,
    mobileColumnsVisible: 2.23,
    damping: 14,
    dragDamping: 26,
    inertiaDecay: 7.5,
    maxPixelRatio: 2.5,
    maxRenderPixels: 8_500_000,
    desktopAtlasTile: 768,
    mobileAtlasTile: 512, // 手机降低图集占用，桌面保留原清晰度
  },
};

export function applySiteConfig(): void {
  const root = document.documentElement;
  const t = siteConfig.typography;
  const variables: Record<string, string> = {
    '--film-travel': siteConfig.motion.filmTravel + 'dvh',
    '--display-wide': t.display,
    '--display-phone': t.displayMobile,
    '--body-wide': t.body,
    '--body-phone': t.bodyMobile,
    '--edge-wide': siteConfig.layout.edge,
    '--take-gap': siteConfig.layout.chapterDistance + 'svh',
  };
  for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value);
}
