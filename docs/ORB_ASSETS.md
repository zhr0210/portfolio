# 舞台素材的来源

`public/images/orb/` 中的画面在本机离线生成，网页运行时不调用任何模型。

## 模型与许可

| 用途 | 模型 | 许可 |
| --- | --- | --- |
| 主画面、图层候选 | Lykon/dreamshaper-8（Stable Diffusion 1.5 系） | CreativeML OpenRAIL-M |
| 图层补全、全景外扩 | Lykon/dreamshaper-8-inpainting | CreativeML OpenRAIL-M |
| 深度图 | Depth-Anything-V2-Small | Apache-2.0 |
| 抠图 | BiRefNet_lite | MIT |
| 标题字体 | Noto Sans SC 可变字体，子集 | SIL OFL 1.1，全文见 `public/fonts/OFL.txt` |

## 每个文件是什么

- `steps.webp` / `steps-m.webp`：同一次采样的 33 个状态，从初始噪声到第 32 步。640×640，种子 6，DPM++ 2M Karras。每张都是采样器在该步的真实潜变量解码所得，没有插值。成图阶段去掉了残余色偏，噪声保留原色。
- `master.webp`：第 32 步的画面以低强度重绘放大到 1024×1024，因此细节比切片里的最后一张多。第 32 片显示采样器的真实输出，合拢时才换成这张。
- `sky-0`、`mid-0`、`front-0`：由主画面按深度图和人像遮罩拆出，遮挡处用邻近色调补平。
- `sky-1..3`、`mid-1..3`、`front-1..3`：各层单独生成，抠图后调到同一明暗。
- `world.webp` / `world-m.webp`：主画面按垂直视角 78°、俯角 0.41 弧度投到球面，其余方向逐面补全。`src/features/orb/pose.ts` 的 `PICTURE` 使用同一组数值，两者须一致。
- `planet.webp`：舞台在星球章节的截图，只在没有 WebGL 2 时使用。
- `portrait-relief.webp`：英雄页人像的起伏。红绿通道是压缩后的横纵坡度，蓝通道是深度。
- `roll-1..7.webp`：七张公众号长图，512 像素宽，等分四段并排。

`public/reel/` 中的影像生成过程是另一套素材，说明见 [AI_DENOISE_RESEARCH.md](AI_DENOISE_RESEARCH.md)。
