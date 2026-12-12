# Kilian Zhou · Continuum 5.1

主站使用 React 19、Vite 与 TypeScript。开场字形、人物首页、双空间导航、全景投影和玻璃详情沿用 Continuum 设计。首页向下滚动时，镜头穿过光圈和山脊，一幅画面拉远成胶片，卷成立体字带，再展开为图像实验。最后，七件作品的 28 张切片围成一道光圈。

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

- 首页向下滚动，或用 MENU 选择章节。可用 `#profile`、`#method`、`#archive`、`#ai`、`#layers`、`#world`、`#evidence`、`#footer` 打开对应章节。
- 滚轮、触控和右侧进度尺共用一条双向路径。取景可以局部放大。剪辑支持六秒播放、逐帧拖动与调换顺序。字形实验可以拖动、暂停和切换 Sonic、Berlin 两种形态。
- 「人工智能」用酒店走廊实景和预生成的叶片、植物长廊做同一组实验。密度和光线会同时改变合成画面、五张透明图层与透视点云。浏览器本地处理，无上传或在线推理。
- 「精选作品」可以用滚轮、横拖和箭头换作品，点缩略图选择片段。点击正面的作品或「阅读长图」打开详情，关闭后回到原位置。继续滚动到「联系合作」可拟一封邀约。
- 切换到「作品」或进入 `#works`。桌面拖动探索全景，手机横拖或长按后平移。左下角切换到「折页」，两种视图共用分类。点击画面查看完整长图，四段进度条能跳到相应切片。左右键切换作品，Esc 关闭。
- 在全景向下滚动、按 PageDown 或点击「滚动影像 β」进入播放器。首帧向上滚动、下拉或点击左上角返回原位。影像菜单可以选片，六段 DEMO 均由封面制作。

## 编辑与代码同步

远程仓库为 `https://github.com/zhr0210/portfolio`，当前协作分支为 `master`。每次完成修改并验证后，提交相关文件并推送到 GitHub；开始编辑前先检查远程更新。后续编辑遵循根目录 `AGENTS.md` 的同步规则。

代码推送不代表网站已经发布；网站发布结果需单独确认。

## 修改内容和参数

- `src/config/site.ts`：中文注释的调参入口，控制字号、间距、动效、长图阅读、镜头和渲染质量；详见 [调参说明](docs/CUSTOMIZATION.md)。
- `src/data/projects.js`、`profile.js`：作品、分类、介绍、联系方式与简历地址。
- `src/components/`：React 界面。`src/hooks/`：页面切换与全景生命周期。
- `src/features/continuum/` 管理滚动叙事和 AI 实验。`gallery/` 包含 WebGL、Canvas 与折页。`detail/` 管理玻璃色场和长图阅读。`reel/` 管理滚动转场与影像播放。
- `src/legacy.css`、`dual-space.css`、`continuum.css`：现有设计的样式与响应式规则；保持它们的加载顺序。
- `public/`：完整作品和预览素材。`index.html`：入口。

TypeScript 严格检查新增入口、调参文件和全景生命周期。继承的页面及渲染器已转换为 ES 模块和 JSX，目前仍是 JavaScript；后续可按模块补类型。

## 全景结构与性能

镜头投影提供可无限拖动的二维作品场。CPU 命中检测与 Canvas 渲染共享 `projection.mjs`，逆向公式与 GLSL 一致。替换成通用三维场景会改变现有设计，本次整理渲染结构并保留投影。

全景渲染器进入作品空间后才加载。静止、非作品空间和后台页面停止动画帧；操作、筛选和时间轴变化重新唤醒。桌面图集每格保持 768px，手机为 512px。跨断点重建复用已加载图片，过期异步任务不会覆盖新图集，退出时释放纹理及事件。

## 历史代码与实验

`archive/legacy-parameters/` 保留旧版详情页和作品列表原始配置。适用的字号、间距、阅读和拖动参数已适配到 `site.ts`，取值保持新版设计。旧滚筒及手风琴列表属于不同设计，其参数保留供后续参考。

`archive/continuum-5-build/` 保存已退休的 Python 打包器、模块表、页面模板和重复 React 运行时，供追溯使用；它们不参与构建。原始可运行源码在 Git 提交 `145625d`，完整迁移前副本在 `G:\zuopingji\Portfolio-before-vite-20260930`。

`experiments/ai-video/` 保留独立入口、工具与素材记录。播放器位于 `src/features/reel/`，必需的媒体位于 `public/reel/`。主站和实验分别构建。主站在全景下滚时按需加载播放器，静态部署需包含 `dist/reel/`。

视频实验运行 `npm run dev:video`（4184）；独立构建为 `npm run build:video`，输出 `dist-experiments/`。Three.js 用于相机与 Pocket 的滚动动画，主站在进入滚动影像时按需加载。原 Blender 文件不作为网页资源或 Git 素材上传。

`experiments/cinematic-portfolio/` 是 AFTERIMAGE「余像」独立设计预览，保留原 Hero 与全景，重设五个叙事章节和附属界面。运行 `npm run dev:design`（4190），整站入口 `/`，单章入口 `/chapters.html?chapter=profile`。独立构建 `npm run build:design` 输出 `dist-design-preview/`，不并入主站 `dist/`，详见实验目录 README。

[三版作品集选稿原型](experiments/portfolio-concepts/README.md) 保留了设计探索过程。运行 `npm run dev:concepts`（4194），在精选作品中按左右键切换折页、长镜与环场。主站采用了折页索引，长图详情沿用原有玻璃面板。原型仍可独立构建。

`experiments/mavic-unfold/` 是基于用户提供 Mavic 3 模型的独立展开动画预览，参考 DJI 视频 3:45–3:55 的机械镜头。运行 `npm run dev:drone`（4193），独立构建 `npm run build:drone` 输出 `dist-mavic-preview/`。GLB 含 0–10 秒动画与相机；打包贴图的 Blender 工程保存在本机忽略目录 `working-files/drone-reference/Mavic-3-Unfold.blend`。详见实验目录 README。

旧 `AI-Video-Prototype/` 的独有内容已归入 `archive/ai-video-prototype/`；共享文件通过 SHA-256 清单指向现有副本。完整旧目录和 `code.7z` 保存在项目外 `G:\zuopingji\Portfolio-before-consolidation-20261017`。本机创作工程见 `working-files/`，历次验收资料见 `output/`；两者均不上传 GitHub 或网站。

其他完整本地副本：

- `G:\zuopingji\Portfolio-pre-continuum-20260929\Editorial Vanguard\code`
- `G:\zuopingji\Portfolio-before-optimization-20260911`

保留 `.edgeone/` 和 `.openai/` 项目关联信息。配置、归档与实验源码均不作为网站发布文件。
