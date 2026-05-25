# 科技守卫家园 - 055型南昌舰指挥模拟器（Pygame）

本项目为“青少年国防科技素养大赛”创意设计赛提供一个可运行的 055 型南昌舰防空反导指挥模拟器程序（Python + Pygame）。

## 1. 运行方式

### 1) 安装依赖（Python 3.10+）

```bash
pip install pygame numpy
```

### 2) 启动游戏

```bash
python main.py
```

按键与操作：
- S：开始任务（BEGIN）
- 鼠标左键：在雷达上单击红点选择目标
- 1：发射海红旗-9B（HHQ-9B）拦截空中/来袭导弹目标
- 2：发射鹰击-18（YJ-18）打击海面目标（演示用）
- R：重开（在任意状态均可）

## 2. 核心功能对应检查项

- 雷达扫描线动画：左上 300×300 圆形雷达屏，绿色扫描线连续扫掠
- 跟踪显示黄色锁定框：S波段发现后进入X波段精确跟踪（黄框）
- 鼠标交互 + 导弹发射：鼠标点选目标 + 1/2键发射
- 命中爆炸效果：命中后橙/红色粒子爆炸扩散
- 1130近防炮自动拦截逻辑：目标近距高速触发，80%概率拦截，20%报警
- 编队指挥示意图：右侧编队态势面板，点击“编队命令”显示/隐藏并绘制威胁方向箭头

## 3. 代码结构（答辩展示用）

- [main.py](file:///workspace/main.py)：主游戏循环（事件处理/更新/渲染/波次/胜负）
- [config.py](file:///workspace/config.py)：窗口/布局/颜色/计分/055真实参数（必须嵌入项）
- [radar.py](file:///workspace/radar.py)：RadarSystem（扫描线/S波段发现/X波段锁定/目标轨迹）
- [weapons.py](file:///workspace/weapons.py)：WeaponSystem（导弹发射/追踪/命中判定/爆炸粒子/计分弹药）
- [defense.py](file:///workspace/defense.py)：CIWSSystem（1130近防炮自动末端拦截演示）
- [ui.py](file:///workspace/ui.py)：DefenseUI（界面绘制/按钮/工具提示/编队态势）
- [audio.py](file:///workspace/audio.py)：不依赖外部音频文件的简易音效生成（pygame.mixer + numpy）

## 4. 资产清单（尽量“零外部资源”）

- 图片：无（全部使用 pygame.draw 绘制）
- 字体：使用系统字体自动匹配（若没有中文字体，会自动回退）
- 音效/背景音：无外部 .wav/.mid 文件，运行时用 numpy 生成哔声（若环境无音频设备也可正常运行）

如需替换为国防主题旋律，可自行添加 `assets/sounds/` 下的 .wav，然后在 `audio.py` 中改为加载文件。

## 5. Windows 打包为独立可执行文件（PyInstaller）

建议环境：
- Windows 10/11
- Python 3.10+
- PyInstaller 6.x

安装：

```bash
pip install pyinstaller
```

打包（单文件、无控制台窗口）：

```bash
pyinstaller --noconsole --onefile --name "Nanchang_055_Simulator" main.py
```

如你新增了 `assets/images` 或 `assets/sounds` 资源，需要显式包含（Windows 的分隔符为 `;`）：

```bash
pyinstaller --noconsole --onefile --name "Nanchang_055_Simulator" ^
  --add-data "assets;assets" ^
  main.py
```

注意事项：
- 在 Windows 上打包出的 exe 只能保证在同平台运行（不要在 Linux 打包 Windows exe）
- 若运行时提示缺少字体或音频设备，属于系统环境问题，可关闭背景音或更换字体

## 6. 一句话总结

南昌舰以双波段相控阵雷达为“眼”、以区域防空导弹与1130近防炮为“盾”，在科技守卫家园任务中承担编队防空反导的核心指挥与末端拦截角色。
