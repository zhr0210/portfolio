# 调整作品集

打开 `src/config/site.ts`，修改数值并保存。开发服务会更新页面；涉及镜头、阅读器或开场时长时，刷新页面确认完整过程。可先复制一份该文件，便于还原。

## 常见修改

| 想调整什么 | 参数 | 写法 |
| --- | --- | --- |
| 章节大标题 | `typography.display` / `displayMobile` | CSS 长度，如 `'clamp(46px, 7.6vw, 148px)'` / `'13.2vw'` |
| 正文 | `typography.body` / `bodyMobile` | CSS 长度 |
| 页面左右边距 | `layout.edge` | 默认 `'5vw'`，与英雄页文字左缘对齐 |
| 相邻章节的滚动距离 | `layout.chapterDistance` | 默认 `165`，单位为 svh |
| 方块墙跟随速度 | `motion.cameraDamping` | 默认 `120` 毫秒，数值越小越快 |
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

## 方块墙

首页保留原生滚动，滚动位置决定每一帧的姿态、镜头、光和文字。方块只改变位置、朝向和所带的画面，不新建也不隐藏。静止、离开首页、打开弹窗和页面隐藏时停止绘制。

- `src/features/movable/score.ts` 的 `STOPS` 给出每章位置，`WORK_STEP` 是每件作品占用的滚动长度，`WORK_READ` 是其中用来读长图的比例。菜单、地址和标尺都读这份数据。
- `grid.ts` 的列数须为 7 的倍数，行数须为 4 的倍数，这样整面墙才能裂成七座长碑、每座四段切片。
- `shaders.ts` 的 `pose(id)` 依次是英雄页、浮雕、剪辑、造字、走廊、重排、长碑、联系。改一章只改对应分支；相邻姿态的过渡由 `stage.ts` 的 `MOVES` 控制翻面方向、腾空幅度和先后错开的程度。
- `paint.ts` 从英雄页的真实 DOM 读取文字和人像位置，画成与页面对齐的贴图。改动英雄页的滤镜或光斑后，须核对刚开始滚动时有没有跳变。
- `PHOTOS` 列出剪辑与重排使用的图片。重排只交换方块次序，`tests/movable.test.mjs` 会检查它是一个完整排列。
- 没有 WebGL 2 时改用静态照片，文字与入口不变。启用减少动态效果后，墙停在各章姿态上，用明暗切换。

影像在 `src/features/reel/video-reel.config.js` 配置。替换 DEMO 时同步更新海报、演示标记和素材记录。独立验证见[影像实验说明](../experiments/ai-video/README.md)。

## 添加作品与联系方式

作品在 `src/data/projects.js`：`title` 为中文标题，`en` 为英文标题，`decision` 是精选作品下的设计取舍，`description` 为详情介绍，`image` 为完整作品，`cover` 为预览图。素材放入 `public/images/`，路径从 `/images/` 开始。`frames` 是全景使用的预览片段，ID 从 0 连续排列，当前图集最多容纳 32 个片段。

联系方式和简历在 `src/data/profile.js`。填写真实的邮箱和简历地址；联系表单生成邀约文字或邮件草稿，不自动发送。

## 旧参数在哪里

旧版原配置在 `archive/legacy-parameters/detail.js` 和 `works.js`。本次继承集中调参的方式，将适用参数接到新版界面；旧滚筒、手风琴列表的取值没有覆盖新版排版。需要恢复完整旧界面时，使用 README 中的本地副本。

## 保存修改

改好后运行 `npm test` 和 `npm run build`。检查首页、菜单、章节跳转、各章互动、全景拖动、分类、长图索引、作品详情进入和返回，以及滚动影像的双向衔接。发布 `dist/`；源码与素材保存在 Git，依赖通过 `npm ci` 重装。
