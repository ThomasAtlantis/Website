# 清川首页 · 街景源工程

在另一台电脑上克隆仓库后，用 Blender 5.1 打开 `清川.blend` 即可继续编辑。它是定稿，不需要先运行脚本，也不需要 `ref/` 中的历史草稿。模型使用普通 Git 存储，公开仓库的访问者也能下载。

## 网页与源工程

- 正式网页只使用 `public/town/` 中的文件。入口是 `src/pages/Home.tsx`，街景页面和动画交互分别维护在 `public/town/index.html` 和 `public/town/motion.js`。只改交互、文案时不用渲染。
- `design/` 不在 Vite 静态目录中，网站构建不运行 Blender。不要在网站代码中直接引用这里的文件。
- `assets/street-base.blend` 是生成街道前的底模，仅用于重新运行 `scripts/street.py`，不含之后手动编辑的内容。`assets/hotspots.json` 保存六栋建筑的选区和原始灯光裁切范围。改变相机或建筑位置后要重新核对选区、灯光、车辆和行人坐标。

## 重新出图

以下命令从仓库根目录执行。使用 Blender 5.1 自带的 Python 渲染；深度计算和导出另用系统 Python（已用 Python 3.9、NumPy 1.22、OpenCV 4.6、Pillow 10.0 测试）。建议在虚拟环境中安装依赖。将 `blender` 换成本机可执行文件路径即可。

```sh
python -m pip install numpy opencv-python-headless Pillow
blender --factory-startup -b --disable-autoexec --python-exit-code 1 -P design/homepage/scripts/render.py
python design/homepage/scripts/depth.py
python design/homepage/scripts/export.py
```

默认用 CPU。支持 NVIDIA OptiX 的设备可在渲染命令末尾加 `-- optix`；只看草图加 `-- draft`，草图不用于后两步。场景使用 1920×1080、135 mm 相机，第 1 帧为底图、第 2～7 帧为各栏目亮灯状态。渲染脚本还输出前景、窗灯、车辆、相机矩阵和遮挡计算所需的网格。

中间文件在 `tmp/homepage/render/`，导出结果在 `tmp/homepage/town/`。导出还读取 `public/images/homepage/` 的旧照片和二维码、`public/data/literature/poems.json` 的诗歌。不同设备和编码库可能造成像素或压缩差异。核对后只将导出的 WebP 和 `assets.js` 复制至 `public/town/`，保留现有 HTML 和动画脚本。运行 `npm run build`、`npm run preview` 验证首页。

## 可选：从底模重新生成街道

```sh
blender --factory-startup -b --disable-autoexec --python-exit-code 1 -P design/homepage/scripts/street.py
```

只输出 `tmp/homepage/street.blend`。检查结果后再决定是否替换定稿。上述脚本均不会自动覆盖定稿或正式网页资源。
