# GraduationGirl Desktop Pet

基于 `assets/girl.png` 制作的 Windows 透明桌宠。原始角色图会被直接显示；本项目不会替换、重绘或修改该角色资源。呼吸、浮动、走路与互动均为轻量的程序化窗口动画，并预留了以后接入 Live2D、Spine 或 PNG 序列帧动画适配器的位置。

## 功能

- 透明、无边框、置顶、无任务栏窗口；透明区域可鼠标穿透。
- 点击（开心/挥手）、双击（庆祝）与拖拽；右键托盘可显示、隐藏、暂停、继续、设置和退出。
- 右键点击角色可打开同一快捷菜单；可立即让角色说一句话或开始散步。
- 透明区域现在按原图的实际 Alpha 通道精确穿透，避免角色周围的空白区域拦截鼠标。
- 人物尺寸变化会同步调整窗口边界并保持在当前显示器工作区内，不再因为放大而被裁切。
- 连续点击会依次触发开心、飞吻和害羞反应，并伴随表情、爱心和花瓣粒子。
- 拖拽时角色会悬空摇晃，释放后会播放拍拍衣服和灰尘粒子效果。
- 新增左右摇摆、整理头发、小碎步、睡觉呼吸、Z 字睡眠提示、通知灯泡和庆祝粒子等程序化动画。
- 已接入 PNG 序列帧播放器：走路时按帧率循环显示原始 PNG，而不是对人物图像做变形补帧。
- 新增“趴在窗口看看”互动，会使用 `assets/趴在窗口.png` 并自动将透明窗口切换为宽屏比例。
- 拖拽桌宠靠近当前显示器任意边缘 64px 内并松开时，会自动触发“趴在窗口”状态；这能模拟靠近桌面窗口边缘的互动。
- Idle、Walk、Blink、Happy、Wave、Think、Sleep、Sit、Jump、Fall、Drag、Look Mouse、Celebrate 状态名已集中在渲染状态机中；当前无额外帧素材的状态回退至 Idle 程序化动画。
- 30–90 秒随机自主动作、4 秒随机气泡和鼠标朝向反馈。
- 设置保存在 `%APPDATA%/GraduationGirl Desktop Pet/config.json`（Electron `userData` 目录）。
- 设置大小、透明度、移动速度、气泡、开机启动与 30/60 FPS 偏好。

## 开发环境

- Windows 10 / 11
- Node.js 20 或更高版本
- npm

## 安装与运行

```powershell
npm install
npm run dev
```

`npm run dev` 会先编译 TypeScript 和 renderer，再打开 Electron。

## 校验

```powershell
npm run lint
npm run build
```

## Windows 打包

```powershell
npm run dist
```

构建产物位于 `release/`，其中包含 NSIS 安装包、便携版可执行文件和 `win-unpacked/` 目录。electron-builder 会根据当前版本号命名生成的 `Setup.exe`。

## 项目结构

```text
assets/                 原始角色立绘（唯一人物素材）
src/main/               Electron 主进程、托盘、配置持久化
src/preload/            受限 IPC 桥接
src/shared/             设置类型与校验
renderer/               HTML/CSS/TypeScript 状态机与 UI
```

## 扩展正式动画素材

保持 `assets/girl.png` 为默认静态立绘。走路 PNG 序列帧可直接放入以下目录，构建时会自动生成清单；每个目录有至少两张 PNG 时，应用会自动替换内置的两关键帧回退序列：

```text
assets/frames/
├── walk-left/
│   ├── 000.png
│   ├── 001.png
│   └── ...
└── walk-right/
    ├── 000.png
    ├── 001.png
    └── ...
```

建议每个方向提供 6–12 张**连续绘制、相同画布尺寸、按文件名升序编号**的原始 PNG。程序会以 8 FPS 循环播放；后续也可按同样模式增加坐下挥手或睡觉的帧序列。不要虚构不存在的动作贴图。
