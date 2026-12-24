# 调整作品集

打开 `src/config/site.ts`，修改数值并保存。开发服务会更新页面；涉及镜头、阅读器或开场时长时，刷新页面确认完整过程。可先复制一份该文件，便于还原。

## 常见修改

| 想调整什么 | 参数 | 写法 |
| --- | --- | --- |
| 章节大标题 | `typography.display` / `displayMobile` | CSS 长度，如 `'clamp(46px, 7.4vw, 150px)'` / `'13.4vw'` |
| 结尾标题 | `typography.displayEnd` / `displayEndMobile` | CSS 长度；句号大小随它变化 |
| 正文 | `typography.body` / `bodyMobile` | CSS 长度 |
| 页面左右边距 | `layout.edge` | 默认 `'5vw'`，与英雄页文字左缘对齐 |
| 滚动节奏 | `layout.chapterDistance` | 总谱上每一拍的滚动距离，默认 `104`，单位为 svh；数值越大整段越慢 |
| 画面跟随滚轮的速度 | `motion.cameraDamping` | 默认 `120` 毫秒，数值越小越快 |
| 开场、页面切换、全景出现速度 | `motion.openingDuration` / `spaceDuration` / `screenBoot` | 毫秒，数值越大越慢 |
| 全景到影像的滚动距离 | `motion.filmTravel` | 默认 `62`，单位为 dvh |
| 影像转场跟随速度 | `motion.filmDamping` | 默认 `95` 毫秒，数值越小跟随越快 |
| 长图自动阅读速度 | `reader.speed` | 像素 / 秒；数值越大越快 |
| 全景镜头弯曲程度 | `gallery.curve` / `pressCurve` | 基础弯曲 / 按压时增加的弯曲 |
| 全景初始位置 | `gallery.initialPan` | 作品格坐标 `{ x: 6.15, y: 4.48 }` |
| 全景作品显示大小 | `desktopColumnsVisible` / `mobileColumnsVisible` | 数值越小，作品通常越大；桌面还受高度限制 |
| 拖动跟随与惯性 | `damping` / `dragDamping` / `inertiaDecay` | 跟随值越大越直接；衰减越大惯性越短 |
| 全景清晰度与占用 | `maxPixelRatio` / `maxRenderPixels` / 两个 `AtlasTile` 参数 | 默认保留桌面清晰度，手机减少图集占用 |

`clamp(最小值,随屏幕变化的值,最大值)` 可适配不同屏幕；`px` 是像素，`vw` 是视口宽度百分比。时间和物理参数保持正数；镜头核心和水平比例保持大于零。

小屏、竖屏平板和矮屏另有布局，规则写在各 CSS 文件末尾的 `@media` 中。调整后需同时检查桌面和手机。

## 一个圆

首页保留原生滚动，滚动位置决定每一帧里圆、画面和文字的状态，往回滚沿原路返回。停止滚动和操作、离开首页、打开弹窗、页面隐藏时停止绘制。

- `src/features/round/score.ts` 的 `STOPS` 给出每章位置，`LATER_STEP` 是每件「以后」占用的滚动长度。菜单、地址和顶部圆点都读这份数据。
- `pose.ts` 的 `layout()` 集中了圆在每一章的位置与大小，`HANG` 是七张「以后」画面各自的位置。画面半高为 1，横向以画幅比为界。`tests/round.test.mjs` 会检查圆有没有跳动或出画。
- 标题逐字变粗由 `stage.ts` 的 `letters()` 控制，离圆越近越粗。标题用到的汉字来自 `public/fonts/moon-sans.woff2`，这是 Noto Sans SC 可变字体的子集，字表在同目录 `moon-sans.txt`。改标题后若出现字体里没有的字，`npm test` 会列出缺字。补字分三步：把缺字加到 `moon-sans.txt` 末尾；从 [google/fonts 的 notosanssc 目录](https://github.com/google/fonts/tree/main/ofl/notosanssc)下载可变字体 `NotoSansSC[wght].ttf` 放到项目根目录（不要提交）；用 fonttools 重新生成：

  ```sh
  pip install fonttools brotli
  pyftsubset 'NotoSansSC[wght].ttf' --text-file=public/fonts/moon-sans.txt --flavor=woff2 --layout-features= --no-hinting --desubroutinize --output-file=public/fonts/moon-sans.woff2
  ```

- 联想图、五种材质的说明和七件「以后」都写在 `assets.ts`，更换方法见 [舞台素材说明](STAGE_ASSETS.md)。
- 雕塑默认的两个字在 `stage.ts` 的 `sculpt.pair` 和 `Story.tsx` 的初始值里，两处一起改。
- 海报的配色在 `poster.ts` 的 `INKS`，版面规矩在 `RULES`。加一条规矩，就是写一个只拿到纸、墨和圆的画图函数，墙上会自动用到。
- 五种材质的形状与皮肤在 `glsl.ts` 的 `matter`，手碰到时的反应在 `stage.ts` 的 `feel()` 和 `poke()`。
- 「以后」换一件：在 `assets.ts` 的 `LATER_LIST` 改年份、名字和说明，并替换 `public/images/later/` 里同名的图。竖图 1024×1280，横图 1280×1024，`m/` 是一半大小；横竖由 `pose.ts` 的 `HANG` 决定。增减件数时同步修改 `score.ts` 的 `LATER`。
- 没有 WebGL 2 时改用静态图片，文字与入口不变。启用减少动态效果后，画面停在各章姿态上，用明暗切换。

影像在 `src/features/reel/video-reel.config.js` 配置。替换 DEMO 时同步更新海报、演示标记和素材记录。独立验证见[影像实验说明](../experiments/ai-video/README.md)。

## 添加作品与联系方式

作品在 `src/data/projects.js`：`title` 为中文标题，`en` 为英文标题，`decision` 是设计取舍，`description` 为详情介绍，`image` 为完整作品，`cover` 为预览图。素材放入 `public/images/`，路径从 `/images/` 开始。`frames` 是全景使用的预览片段，ID 从 0 连续排列，当前图集最多容纳 32 个片段，已用 28 个。

作品只在作品全景和长图索引里展示，首页不读这份数据。

联系方式和简历在 `src/data/profile.js`。填写真实的邮箱和简历地址；联系表单生成邀约文字或邮件草稿，不自动发送。

## 旧参数在哪里

旧版原配置在 `archive/legacy-parameters/detail.js` 和 `works.js`。本次继承集中调参的方式，将适用参数接到新版界面；旧滚筒、手风琴列表的取值没有覆盖新版排版。需要恢复完整旧界面时，使用 README 中的本地副本。

## 保存修改

改好后运行 `npm test` 和 `npm run build`。检查首页、菜单、章节跳转、各章互动、全景拖动、分类、长图索引、作品详情进入和返回，以及滚动影像的双向衔接。发布 `dist/`；源码与素材保存在 Git，依赖通过 `npm ci` 重装。
