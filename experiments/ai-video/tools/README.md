# 导出网页设备动画

## AI 生成序列的光流烘焙

默认生成效果已经改为 `ai-denoise-solver.js` 和 Worker 实时计算 50 次条件重构，不使用本节的图片或 Python 工具。下面保留旧版图集的可恢复烘焙方式及可选序列接口，只有作品显式配置 `generationSequence` 时才会加载。

`build-denoise-flow.py` 使用 OpenCV Farneback 计算每对预测图的正向、反向位移。生成图集与原作品均只读，末张预测替换为原作品封面；脚本输出用于 GLSL 的无损 RGBA 向量数据，并更新元数据中的尺寸、版本与运动量。网页只读取纹理，不依赖 Python 或 OpenCV。

在安装了 `opencv-python-headless` 与 NumPy 的 Python 环境中运行：

```powershell
python experiments/ai-video/tools/build-denoise-flow.py --metadata experiments/ai-video/assets/atonement-generation.metadata.json
```

使用单独的包目录时可加 `--opencv-path`。当前在 Codex 缓存目录中安装 OpenCV，不向项目、网页构建或 Git 加入 Python 依赖。图集使用内置 image_gen 生成，完整提示和参考图裁切记录保存在元数据中；它是艺术化预测素材，不是 FLUX 的真实内部推理帧。

光流每格为 512×276：R/G 编码正向 XY，B/A 编码反向 XY，Y 轴翻转至纹理坐标；向量归一化后限制在 ±0.16，编码为 `128 + vector / 0.16 × 96`。因此 A 通道是数据，加载时使用 `NoColorSpace`、关闭预乘透明度与 mipmap；Shader 解码后按当前步与固定种子重算，不积累上一帧。

## Blender 设备导出

使用 Blender 5.2，在独立后台进程读取已保存文件；不在用户正在编辑的 Blender 会话中执行。脚本不覆盖原 .blend，可另存包含完整场景的材质修复副本。

```powershell
& 'F:\blender\blender.exe' --background --disable-autoexec 'C:\Users\kilian\Downloads\camera 无人机-pocket3-reference.blend' --python 'experiments\ai-video\tools\export-capture-devices.py' -- --extend-animation --output 'public\reel\capture-devices.glb' --metadata 'experiments\ai-video\assets\capture-devices.metadata.json' --save-blend-copy 'C:\Users\kilian\Downloads\camera 无人机-inertia-216.blend'
```

按本机位置修改 Blender 和源文件路径。不需要更新作者文件时，省略 --save-blend-copy；该参数必须指向另一个 .blend。所有贴图保留原始尺寸，内嵌无损 PNG：Sony 主体／镜筒 4096px，Pocket 2048px，原有 128px 小贴图保持原样。DDS 从已有像素解码，不额外降采样或使用有损 WebP / JPEG。

默认 --material-profile matte 保持 Sony 的 portfolio-matte-v2 处理，并应用 pocket3-reference-v1 分零件修复。需要对照原材质时，从原文件导出并加 --material-profile source，不要加 --save-blend-copy。从修复副本再次导出时，通过自定义属性识别已应用的 profile，不重复调整颜色或粗糙度。旧 Sony profile 升级需重新读取原 .blend。

## Sony 材质

Sony 源 Specular IOR Level 为 0.5，Coat 为 0。机身 ORM 粗糙度最低约 0.024，强环境和面积光突出这些反光区域。复制机身／镜筒材质和 ORM：金属通道 < 0.5 的像素，粗糙度改为 max(0.64, 原值 × 0.9 + 0.14)，上限 1；金属像素、颜色、法线和 AO 原样保留。Specular IOR Level 设为 0.35，Coat 为 0。镜片、取景器、独立金属材料不改。

## Pocket 3 按参考图修复

参考用户提供的 bin-render-04.webp，配置集中在 pocket_materials.py 的 SURFACES 和 PARTS。原材质名不能直接当作零件类型：mat_0.002_0.005 同时用于镜头附近的大零件和摇杆微小防滑颗粒；部分无贴图白色材料还是金属，原塑料 ORM 也混入大量金属像素。

| 表面                   | 处理                                                                          |
| ---------------------- | ----------------------------------------------------------------------------- |
| 机身                   | 石墨灰塑料，粗糙度 0.82，金属度 0；2048px 修正颜色图保留 OSMO / POCKET 3 字样 |
| 防滑板                 | 灰色塑料，粗糙度 0.91，保留原法线纹理和现有斜纹几何                           |
| 云台／电机盖           | 分别使用缎光黑与灰色；粗糙度 0.57 / 0.66                                      |
| 镜头框／镜片           | 分开绑定；镜片恢复原 atlas 中的摄影镜片，选用原 UVMap.001                     |
| 光学保护窗             | 低透明度玻璃，避免白色表面遮住真实镜片                                        |
| 屏幕／屏幕框           | 黑色非金属玻璃与深色外框，保留少量适合玻璃的高光                              |
| 摇杆／功能按钮／微颗粒 | 深灰橡胶，粗糙度 0.88，修正原白色缺材质                                       |
| 快门                   | 恢复原颜色 atlas 的深色中心与细橙环；不把整个按钮染橙                         |
| 状态灯／接口           | 柔和绿灯、暗色接口；接口保留少量金属响应                                      |
| 背面 DJI 印刷          | 在现有 191 个文字面上绑定浅色印刷，不新增贴花或几何                           |

原法线图的颜色空间误设为 sRGB，修复副本改为 Non-Color，并按表面分别设置法线强度。原 Pocket 网格的 custom_normal（CORNER / INT16_2D）属性损坏，导致正常灰色 PBR 也出现异常黑色受光；在复制的 110 个网格上删除此属性，让 Blender / glTF 根据原面和平滑边生成有效法线。保留顶点、拓扑、UV、平滑标记、层级、变换与全部动画曲线。修正颜色图和法线图均保持 2048px；原 atlas 的镜片与快门像素保留。

完整作者副本在 UV 清理、更改相机名和时间轴导出设置之前保存，保留原场景中的无人机及其他未选物体。源图片、未选材质绑定不改，当前编辑器的未保存修改不受影响。设备根节点的 portfolio_web_display_scale = 1.12 是显示偏好，不改变模型变换；网页配置应用一次。

## 导出和验证

`--extend-animation` 调用 `device_inertia.py`：Sony 主控制器 0–108 延长至 216 帧，Pocket 主控制器 36–144 延长至 252 帧。保留原三个关键姿态，沿末段 X、Z 递减与 Y 递增的方向计算新的中段、尾段。终点采用起始 Euler 角加整圈，Sony 为 −315°／390°／−500°，Pocket 为 −257°／66°／−448°；与起始朝向相同。旧尾帧切线改为连续的惯性速度，新增曲线单向并在终点减速，不使用起始／中间帧复制或四元数短路径返回。升降父级的关键帧和手柄时间加倍，保持距离与 36 帧错峰；三个云台动作原样保留。作者副本保存完整场景与原灯光，无人机及其动画不改。副本通过场景 profile 识别已延长动画，再次导出不重复加倍；没有此选项且源文件没有 profile 时仍可导出原 0–144 帧动画。

脚本选取两台设备的正确根节点与原 35 mm 相机，按 24 fps、一帧一步采样，延长版共同时间轴为 0–252 帧。各对象轨道合入 CaptureDevices。仅在网页导出过程清理未使用 UV；每个材质指定的原 UV 坐标保留并映射到 TEXCOORD_0。未完成无人机、未绑定的 Pocket 静态残留及 AREA 灯不进入 GLB。

图片复制时传递当前像素，保存 PNG 后重新载入并打包，避免 Image.copy() / 旧 packed file 回退成源 DDS。export_image_format=AUTO 保留 PNG；Blender 5.2 不接受 PNG 枚举。颜色乘数使用现代 ShaderNodeMix（RGBA / MULTIPLY），保证 Blender 与 glTF 一致。

自动校验实际 PNG 签名、MIME 和原尺寸，Pocket 各零件绑定、颜色因子、粗糙度、金属度及必需纹理；检查源根节点、相机、无新增约束／驱动、无无人机、延长版共同动画持续 10.5 秒。`tests/device-animation.test.mjs` 对照实际 GLB 的每个新增旋转样本，验证单向 Euler 延伸、首尾同朝向、连接速度连续、尾段减速及倒放。`tests/device-asset.test.mjs` 解码真实 Sony ORM 与 Pocket 快门 atlas 像素，验证哑光掩码、暗中心和橙环；检查镜片 UV、关键零件表面、文字绑定及有限动画往返。

当前资产为 50,099,584 字节，172 个网格、109,938 个三角形、12 条动画通道。修复作者副本重复导出得到相同 GLB SHA-256。同名 .metadata.json 记录源 SHA-256、无损策略、时序、灯光和材质修复，不包含本机绝对路径。运行时 GLB 在 `public/reel/`，来源记录在 `experiments/ai-video/assets/`。

重新导出后运行 npm test、npm run build、npm run build:video，检查桌面／手机、滚动往返与各姿态。新增约束、骨骼、不同 UV 或调整起止帧时，先审查导出脚本。

## 生图关键帧与 51 帧素材

`bake-authored-sequence.py` 将 image_gen 的 14 张关键图与原封面对齐，使用有界双向 Farneback 光流计算过渡，离线导出 0…50 的 51 张 PNG 和一张无损图集。它是动画素材装配，不运行 RF-Inversion、FLUX 或任何学习模型。原图只读；PNG 的压缩只减少文件编码大小，不使用有损压缩。素材记录保留每个生图提示词、原始文件 SHA-256、图集 SHA-256 与每个步骤的像素 SHA-256。

生成原图、`checkpoint-manifest.json`、逐帧 PNG 与预览保存在本机 `output/ai-generation/atonement-v2/`，通过 `.gitignore` 排除；当前网页使用 `public/reel/atonement-generation-50-v4.png`。Python / OpenCV / Pillow 都不是网页依赖。原 9 图例及光流保留且不进入默认构建。

在仓库根目录、已安装 numpy / Pillow / OpenCV 的 Python 中运行：

```powershell
python experiments/ai-video/tools/bake-authored-sequence.py --checkpoints output/ai-generation/atonement-v2/checkpoint-manifest.json --assets experiments/ai-video/assets --media public/reel --output output/ai-generation/atonement-v2
```

脚本拒绝覆盖已有版本的图集；重新加工时在脚本中使用新版本名，先保留原版。生成完检查 51 个不同状态、原封面保留、末态一致和固定裁切。`tests/ai-authored-assets.test.mjs` 实际解码已提交的 PNG，验证每个格子的像素校验值及顺序。

## 用户自制无人机与桨叶控制器

无人机工具将 GLB 和来源记录写到同一目录。核对新版本后，只把 GLB 移到 `public/reel/`，来源记录留在 `experiments/ai-video/assets/`。

`export-authored-drone.py` 使用独立后台 Blender 读取用户提供的 `.blend1` 备份，仅导出“无人机”根的 Mesh／Empty 子树；Sony、Pocket、灯光、相机不进入资产，不覆盖源文件。保留原层级、控制器轴心、零件变换和材质，贴图保留原尺寸并内嵌无损 PNG。不要再调用旧版轴心重建、装配下移或 deck 压缩逻辑。

```powershell
& 'F:\blender\blender.exe' --background --disable-autoexec 'C:\Users\kilian\Downloads\camera 无人机.blend1' --python 'experiments\ai-video\tools\export-authored-drone.py' -- --output 'experiments\ai-video\assets\mavic-3-pro.glb'
```

源动画为 1–252 帧／24 fps，四个控制器分别为右前、右后、左前、左后“桨叶自转”，均沿 Blender 局部 Z 轴增加角度。导出为 glTF 的局部 Y 轴；完整动作合并为 `AuthoredPropellers`，起始时间归零。保留用户设定的四个旋转方向，不擅自添加对角反转。GLB 可在其他查看器中播放原动作。

网页读取控制器 extras 中原 F-curve 的未取模 Euler 样本，完整动作播放后按末端角速度继续旋转。源动作累计约 33⅓ 圈，直接重置 Quaternion clip 会跳约 120°；不能靠普通 LoopRepeat 重播。`rotorPlaybackRate` 默认 1，仅调整桨叶动画速度，机身继续由原 `drone-motion.js` 控制。

metadata 记录源文件／资产 SHA-256、原贴图尺寸、四个动作以及六个 Blender 时间点下全部 147 个网格的代表顶点。`tests/drone-rig.test.mjs` 对比实际导出矩阵与源顶点位置，并逐帧核对 GLB 旋转轨道与网页采样；另用生产 GLTFLoader 解析真实几何与层级，对照构图居中、父级飞行动作下的源顶点位置（仅替代 Node 中不可用的 GPU 图片解码）；检查装配关系以及连续旋转不会重置相位。重新导出后应检查终端成功标记、实际页面及单元测试，Blender 退出码本身不能证明 Python 脚本成功。
