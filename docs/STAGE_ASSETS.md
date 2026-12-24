# 舞台素材的来源

`public/images/round/` 是首页舞台用图，都是事先做好的静态文件，网页运行时不调用任何模型。

| 用途             | 来源                                                                    |
| ---------------- | ----------------------------------------------------------------------- |
| 30 张联想图      | Codex 内置的图像生成，2026-12-23                                        |
| 照片的深度图     | Depth-Anything-V2-Small（Apache-2.0），本机推算                         |
| 照片、片盘、盘子 | 从 `public/images/` 里七件作品的长图裁出，没有重绘                      |
| 标题字体         | Noto Sans SC 可变字体，子集。SIL OFL 1.1，全文见 `public/fonts/OFL.txt` |

## 每个文件是什么

- `moon.webp`、`egg.webp` 等 30 张：一张图里只有一个主角，它是圆的。生成时附了一张定位参考图，出图后逐张量出圆心和半径，再平移、缩放，让圆正好在画面正中、半径为 300 像素。方图 1024×1024，竖图 1024×1400，横图 1400×1024。`m/` 里是一半大小的手机版。
- `plate.webp`：《春馔》里的潮式鱼饭卷，盘子裁成正圆。
- `shot.webp` / `shot-depth.webp`：《启幕大促》里的炭烤画面和它的深度图，越亮越近。镜头一章用深度图决定哪里虚。
- `reel.webp` / `m/reel.webp`：24 格画面，6 列 4 行。每格出自第几件作品，写在 `src/features/round/assets.ts` 的 `REEL.from`。

## 换一张联想图

1. 准备一张圆形主角的图，把圆对准正中，半径为短边的 300/1024，导出到 `public/images/round/` 和 `m/`。
2. 在 `assets.ts` 的 `CARDS` 里改 `id`、`name` 和 `shape`（`s` 方、`t` 竖、`w` 横）。
3. 新名字里若有字体没收的字，`npm test` 会列出来，补字方法见 [调参说明](CUSTOMIZATION.md)。

`public/reel/` 中的影像生成过程是另一套素材，说明见 [AI_DENOISE_RESEARCH.md](AI_DENOISE_RESEARCH.md)。
