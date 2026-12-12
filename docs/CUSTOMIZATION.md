# 调整作品集

打开 `src/config/site.ts`，修改数值并保存。开发服务会更新页面；涉及镜头、阅读器或开场时长时，刷新页面确认完整过程。可先复制一份该文件，便于还原。

## 常见修改

| 想调整什么 | 参数 | 写法 |
| --- | --- | --- |
| 胶片背景字 | `typography.shotTitle` / `shotTitleMobile` | `'min(18.2vw, 29svh)'` / `'21vw'` |
| 镜头说明 | `typography.shotText` / `shotTextMobile` | CSS 长度，手机可用 `'clamp(13px, 3.6vw, 17px)'` |
| 作品详情标题和正文 | `detailTitle` / `detailBody` 与对应 `Mobile`、`Compact` 字段 | Compact 对应窄屏竖向详情 |
| 详情正文字重、字间距、颜色 | `detailBodyWeight` / `detailBodyTracking` / `detailBodyColor` | `400` / `'.025em'` / `'#f1eeebd6'` |
| 详情圆角、间隔、内边距 | `layout.detailRadius` / `detailGap` / `detailPadding` | 如 `'36px'`；桌面主体布局 |
| 首页相邻镜头距离 | `layout.shotDistance` | 默认 `134`，单位为 svh |
| 首页镜头跟随速度 | `motion.cameraDamping` | 默认 `106` 毫秒，数值越小越快 |
| 开场、页面切换、全景出现、详情退出速度 | `motion` 中的字段 | 毫秒，数值越大越慢 |
| 全景到影像的滚动距离 | `motion.filmTravel` | 默认 `62`，单位为 dvh |
| 影像转场跟随速度 | `motion.filmDamping` | 默认 `95` 毫秒，数值越小跟随越快 |
| 长图自动阅读速度 | `reader.speed` | 像素 / 秒；数值越大越快 |
| 操作后多久恢复阅读 | `reader.resumeDelay` | 毫秒 |
| 全景镜头弯曲程度 | `gallery.curve` / `pressCurve` | 基础弯曲 / 按压时增加的弯曲 |
| 全景初始位置 | `gallery.initialPan` | 作品格坐标 `{ x: 6.15, y: 4.48 }` |
| 全景作品显示大小 | `desktopColumnsVisible` / `mobileColumnsVisible` | 数值越小，作品通常越大；桌面还受高度限制 |
| 拖动跟随与惯性 | `damping` / `dragDamping` / `inertiaDecay` | 跟随值越大越直接；衰减越大惯性越短 |
| 全景清晰度与占用 | `maxPixelRatio` / `maxRenderPixels` / 两个 `AtlasTile` 参数 | 默认保留桌面清晰度，手机减少图集占用 |

`clamp(最小值,随屏幕变化的值,最大值)` 可适配不同屏幕；`px` 是像素，`vw` 是视口宽度百分比。时间和物理参数保持正数；镜头核心和水平比例保持大于零。

响应式规则保留新版的小屏和矮屏适配：例如矮屏桌面标题、横向作品详情、窄屏详情的圆角与间距使用原有专门规则。参数不强行覆盖所有布局，调整后需同时检查桌面和手机。

## 章节与实验

首页保留原生滚动。主视觉位于一个随视口停留的取景框内，滚动位置决定每帧的镜头、背景光、文字和互动范围。右侧进度尺支持拖动、方向键、PageUp、PageDown、Home 和 End。启用减少动态效果后，跟随阻尼和自动旋转停用，仍可手动操作。

- `src/features/continuum/timeline.ts` 的 `STOPS` 给出每个镜头的位置，`PRINT_STEP` 控制作品间距。菜单、地址锚点与进度尺都用这组数据。修改镜头顺序时同时校对前后镜头的变形区间。
- `camera.ts` 统一调度帧。用 `useFrame` 读取镜头位置、指针和时间，需要继续动画时返回 `true`。静态画面在状态变化后调用 `rail.request()`。页面隐藏、离开首页或打开弹窗时暂停。每组操作用 `data-control` 指定响应的镜头，说明文字通过 `data-caption` 控制显隐。
- `FilmObject.tsx` 管理取景、六秒剪辑和字带的操作。`ribbon.ts` 计算胶片及字带共用的曲面，`emulsion.ts` 负责光圈、银色反光和字印。`filmStock.ts` 包含 WebGL 2 和 Canvas 两种绘制路径。
- `public/images/studies/` 存放 AI 视觉习作，与七件商业作品分开。`GardenImage.tsx` 读取走廊实景、叶片和植物长廊。`Mixer.tsx` 调整图像比例和光线。`composite.ts` 负责生长权重与五层像素分区，更换素材时须重新校对消失点、地面和树冠。
- `optical.ts` 给出节点端点、图层位置与镜头路径。`cloudMath.ts` 和 `pointRoom.ts` 用透视关系估算深度。平面到空间的投影需同步更新软件绘制和着色器。所有合成和投影在浏览器本地完成，不上传图像，也不调用生成模型。
- `Editions.tsx` 中的 `sequence` 安排作品顺序。每件作品用四张切片，`contactSheet.ts` 将它们从画廊展开为结尾的光圈。新增作品时核对切片数和 `PRINT_END`。作品详情沿用 `WorkPreview`，关闭后焦点回到触发按钮。

影像在 `src/features/reel/video-reel.config.js` 配置。替换 DEMO 时同步更新海报、演示标记和素材记录。独立验证见[影像实验说明](../experiments/ai-video/README.md)。

## 添加作品与联系方式

作品在 `src/data/projects.js`：`title` 为中文标题，`en` 为英文标题，`decision` 是精选作品下的设计取舍，`description` 为详情介绍，`image` 为完整作品，`cover` 为预览图。素材放入 `public/images/`，路径从 `/images/` 开始。`frames` 是全景使用的预览片段，ID 从 0 连续排列，当前图集最多容纳 32 个片段。

联系方式和简历在 `src/data/profile.js`。填写真实的邮箱和简历地址；联系表单生成邀约文字或邮件草稿，不自动发送。

## 旧参数在哪里

旧版原配置在 `archive/legacy-parameters/detail.js` 和 `works.js`。本次继承集中调参的方式，将适用参数接到新版界面；旧滚筒、手风琴列表的取值没有覆盖新版排版。需要恢复完整旧界面时，使用 README 中的本地副本。

## 保存修改

改好后运行 `npm test` 和 `npm run build`。检查首页、菜单、章节跳转、AI 实验、全景拖动、分类、折页、作品详情进入和返回，以及滚动影像的双向衔接。发布 `dist/`；源码与素材保存在 Git，依赖通过 `npm ci` 重装。
