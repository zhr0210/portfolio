# Kilian Zhou · 一个圆 9.0

主站使用 React 19、Vite 与 TypeScript。开场动画、英雄页和作品全景保留，其余页面围绕同一个对象展开：一个圆。英雄页的光斑收成自我介绍里的那个「圆」字；它飞起来变成一盏灯，绕着一件从正面看是「设」、从侧面看是「计」的雕塑走；它撑满屏幕，成了一面海报墙的第一张；它换上果冻、毛球、水银、陶土、石头五种脾气；石头成了月亮，AI 从它联想出三十样东西，最后剩下一张空白的圆；白光拆成所有颜色，像素再拼成七件还没发生的设计，从 2028 排到 2060；最后像素收成结尾标题的句号，点它写信。真实作品只放在作品全景里。

项目已统一到 `G:\zuopingji\Portfolio\`：这里就是 Git 仓库和 npm 工作目录，不再进入 `Editorial Vanguard/code/`。主站、独立实验、历史参考、创作工程和验收资料的归属及备份恢复见 [目录说明](docs/PROJECT_STRUCTURE.md)。

## 本地运行

需要 Node.js 22.12+，推荐当前 LTS。首次安装后运行：

```powershell
npm ci
npm run dev
```

浏览 http://127.0.0.1:4173/。修改源码会更新预览。开发依赖在 `node_modules/`，不提交、不上传到网站。

```powershell
npm test
npm run build
npm run preview
```

`build` 先检查 TypeScript 再生成 `dist/`；仅发布 `dist/`。默认使用相对资源路径，适用于域名根目录和 `/portfolio/` 子目录。指定部署路径时设置环境变量 `PORTFOLIO_BASE` 再构建。路由采用 hash，无需服务器重写。

Windows 与 macOS 使用相同的 npm 命令，主站不再依赖 Python 构建。

## 浏览路径

- 首页向下滚动，或用 MENU 选择章节。菜单里停在哪一项，身后的画面就走到哪一章。可用 `#me`、`#form`、`#poster`、`#matter`、`#dream`、`#light`、`#later`、`#contact` 打开对应章节；`#profile`、`#method`、`#type`、`#grade`、`#ai`、`#pieces`、`#footer` 等旧地址仍然有效。
- 滚轮、触控和顶部六个圆点共用一条双向路径，往回滚就原路返回。
- 我：句子里的小画面一直在换，点它直接去联想。
- 换个角度：拖动雕塑转着看，正面和侧面各是一个字；墙上的两个光圈是它的影子。输入框里换上任意两个字，雕塑当场重做。
- 海报墙：每张海报只有一条规矩，版面全由圆的位置现算现画。动指针或手指，整面墙一起重排；点一张拿出来玩，再点一下定住，可以存成 1200×1680 的 PNG。
- 脾气：按一下、划一下，五种材质各有反应。陶土会记住每个坑，石头不理人。
- 联想：按住画面连续翻，松手停下。圆的位置和大小始终不变。
- 白光：空白的圆拆成一颗色球，可以拖着转。
- 以后：七件想象中的设计，由同一批像素依次拼成。按住画面炸开，松手拼回去；「拆开再拼」给键盘用。
- 联系：点句号或「写一封邀约」。内容只留在本页，不会发送。
- 切换到「作品」或进入 `#works`。桌面拖动探索全景，手机横拖或长按后平移。左下角切换到「长图索引」，七张长图先是七颗圆，指到哪颗，哪颗拉开成一条由四段预览接成的片子，指针上下移动可以扫过，点开看完整长图。两种视图共用分类。
- 在全景向下滚动、按 PageDown 或点击「滚动影像（测试版）」进入播放器。首帧向上滚动、下拉或点击左上角返回原位。影像菜单可以选片，六段 DEMO 均由封面制作。

## 编辑与代码同步

远程仓库为 `https://github.com/zhr0210/portfolio`，当前协作分支为 `master`。每次完成修改并验证后，提交相关文件并推送到 GitHub；开始编辑前先检查远程更新。后续编辑遵循根目录 `AGENTS.md` 的同步规则。

代码推送不代表网站已经发布；网站发布结果需单独确认。

## 修改内容和参数

- `src/config/site.ts`：中文注释的调参入口，控制字号、间距、动效、长图阅读、镜头和渲染质量；详见 [调参说明](docs/CUSTOMIZATION.md)。
- `src/data/projects.js`、`profile.js`：作品、分类、介绍、联系方式与简历地址。
- `src/components/`：React 界面。`src/hooks/`：页面切换与全景生命周期。
- `src/features/round/`：一个圆。`score.ts` 是总谱（每段动作的滚动位置），`pose.ts` 计算每个物体的位置与大小，`glyph.ts` 把两个字变成雕塑的底稿，`poster.ts` 是十二条海报规矩，`gallery.ts` 管理海报墙，`pixels.ts` 给像素排位，`glsl.ts` 是全部着色器，`gl.ts` 建立场景，`stage.ts` 把滚动、指针和文字接到舞台，`rail.ts` 连接 React，`assets.ts` 列出素材，`Story.tsx` 是前景内容。
- `src/features/reader/`：长图详情。`gallery/`：全景渲染器与长图索引。`reel/`：滚动转场与影像播放。`src/lib/wipe.ts`：关于我 / 作品之间的日食换页。
- `src/hero.css`：开场、英雄页与全景画布的原有样式。`src/site.css`：全站字体、色彩、导航、全景控件和子页面。
- `public/`：完整作品和预览素材。`public/images/round/` 和 `later/` 是舞台用图，来源见 [舞台素材说明](docs/STAGE_ASSETS.md)；`public/fonts/` 是标题字体的子集。`index.html`：入口。

TypeScript 严格检查新增入口、调参文件和全景生命周期。继承的页面及渲染器已转换为 ES 模块和 JSX，目前仍是 JavaScript；后续可按模块补类型。

## 全景结构与性能

镜头投影提供可无限拖动的二维作品场。CPU 命中检测与 Canvas 渲染共享 `projection.mjs`，逆向公式与 GLSL 一致。替换成通用三维场景会改变现有设计，本次整理渲染结构并保留投影。

全景渲染器进入作品空间后才加载。静止、非作品空间和后台页面停止动画帧；操作、筛选和时间轴变化重新唤醒。桌面图集每格保持 768px，手机为 512px。跨断点重建复用已加载图片，过期异步任务不会覆盖新图集，退出时释放纹理及事件。

## 历史代码与实验

「一个圆」8.0 的源码与素材在 Git 提交 `cbb1dd6`，更早的「一颗光」7.0 在 `746be6d`。`archive/movable-wall-20261223/` 保存「活字墙」源码。`archive/continuum-film-20261223/` 保存更早的 Continuum 的胶片叙事、折页索引和玻璃详情源码，不参与构建。

`archive/legacy-parameters/` 保留旧版详情页和作品列表原始配置。适用的字号、间距、阅读和拖动参数已适配到 `site.ts`，取值保持新版设计。旧滚筒及手风琴列表属于不同设计，其参数保留供后续参考。

`archive/continuum-5-build/` 保存已退休的 Python 打包器、模块表、页面模板和重复 React 运行时，供追溯使用；它们不参与构建。原始可运行源码在 Git 提交 `145625d`，完整迁移前副本在 `G:\zuopingji\Portfolio-before-vite-20260930`。

`experiments/ai-video/` 保留独立入口、工具与素材记录。播放器位于 `src/features/reel/`，必需的媒体位于 `public/reel/`。主站和实验分别构建。主站在全景下滚时按需加载播放器，静态部署需包含 `dist/reel/`。

视频实验运行 `npm run dev:video`（4184）；独立构建为 `npm run build:video`，输出 `dist-experiments/`。Three.js 用于相机与 Pocket 的滚动动画，主站在进入滚动影像时按需加载。原 Blender 文件不作为网页资源或 Git 素材上传。

`experiments/cinematic-portfolio/` 是 AFTERIMAGE「余像」独立设计预览，保留原 Hero 与全景，重设五个叙事章节和附属界面。运行 `npm run dev:design`（4190），整站入口 `/`，单章入口 `/chapters.html?chapter=profile`。独立构建 `npm run build:design` 输出 `dist-design-preview/`，不并入主站 `dist/`，详见实验目录 README。

[三版作品集选稿原型](experiments/portfolio-concepts/README.md) 保留了设计探索过程。运行 `npm run dev:concepts`（4194），在精选作品中按左右键切换折页、长镜与环场。原型沿用旧版样式，所需的旧样式和参数放在它自己的 `shared/` 中，仍可独立构建。

`experiments/mavic-unfold/` 是基于用户提供 Mavic 3 模型的独立展开动画预览，参考 DJI 视频 3:45–3:55 的机械镜头。运行 `npm run dev:drone`（4193），独立构建 `npm run build:drone` 输出 `dist-mavic-preview/`。GLB 含 0–10 秒动画与相机；打包贴图的 Blender 工程保存在本机忽略目录 `working-files/drone-reference/Mavic-3-Unfold.blend`。详见实验目录 README。

旧 `AI-Video-Prototype/` 的独有内容已归入 `archive/ai-video-prototype/`；共享文件通过 SHA-256 清单指向现有副本。完整旧目录和 `code.7z` 保存在项目外 `G:\zuopingji\Portfolio-before-consolidation-20261017`。本机创作工程见 `working-files/`，历次验收资料见 `output/`；两者均不上传 GitHub 或网站。

其他完整本地副本：

- `G:\zuopingji\Portfolio-pre-continuum-20260929\Editorial Vanguard\code`
- `G:\zuopingji\Portfolio-before-optimization-20260911`

保留 `.edgeone/` 和 `.openai/` 项目关联信息。配置、归档与实验源码均不作为网站发布文件。
