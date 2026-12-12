/**
 * 作品集调参入口。时间单位为毫秒。
 * CSS 长度写成带单位的字符串。修改保存后 Vite 会更新预览。
 */
export const siteConfig = {
  typography: {
    shotTitle: 'min(18.2vw, 29svh)',
    shotTitleMobile: '21vw',
    shotText: 'clamp(14px, 1.1vw, 21px)',
    shotTextMobile: 'clamp(13px, 3.6vw, 17px)',
    detailTitleCompact: '23px',
    detailBodyCompact: '10px',
    detailBodyWeight: 400,
    detailBodyTracking: '.025em',
    detailBodyColor: '#f1eeebd6',
    detailTitle: 'clamp(24px,2.2vw,32px)',
    detailTitleMobile: '25px',
    detailBody: '12px',
    detailBodyMobile: '11px',
    detailLineHeight: 1.95,
  },
  layout: {
    shotDistance: 134, // 标准镜头间距，单位 svh
    detailRadius: '36px',
    detailGap: '24px',
    detailPadding: '20px',
  },
  motion: {
    openingDuration: 7160,
    cameraDamping: 106, // 胶片跟随滚轮的时间常数，单位毫秒
    filmDamping: 95, // 影像转场跟随滚动的时间常数
    filmTravel: 62, // 从全景到影像的滚动长度，单位 dvh
    spaceDuration: 580, // 关于我 / 作品切换时长
    screenBoot: 1550, // 全景作品显现时长
    detailClose: 250,
  },
  reader: {
    speed: 14, // 长图自动阅读速度，像素 / 秒
    startDelay: 1500,
    resumeDelay: 3000,
    bottomHold: 1000,
    returnDuration: 850,
    topHold: 1000,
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
  const variables: Record<string, string | number> = {
    '--film-travel': siteConfig.motion.filmTravel + 'dvh',
    '--take-heading': t.shotTitle,
    '--take-heading-phone': t.shotTitleMobile,
    '--take-text': t.shotText,
    '--take-text-phone': t.shotTextMobile,
    '--design-detail-title-compact': t.detailTitleCompact,
    '--design-detail-body-compact': t.detailBodyCompact,
    '--design-detail-body-weight': t.detailBodyWeight,
    '--design-detail-body-tracking': t.detailBodyTracking,
    '--design-detail-body-color': t.detailBodyColor,
    '--design-detail-gap': siteConfig.layout.detailGap,
    '--design-detail-padding': siteConfig.layout.detailPadding,
    '--design-detail-close': `${siteConfig.motion.detailClose}ms`,
    '--design-detail-title': t.detailTitle,
    '--design-detail-title-mobile': t.detailTitleMobile,
    '--design-detail-body': t.detailBody,
    '--design-detail-body-mobile': t.detailBodyMobile,
    '--design-detail-line-height': t.detailLineHeight,
    '--take-gap': siteConfig.layout.shotDistance + 'svh',
    '--design-detail-radius': siteConfig.layout.detailRadius,
  };
  for (const [name, value] of Object.entries(variables))
    root.style.setProperty(name, String(value));
}
