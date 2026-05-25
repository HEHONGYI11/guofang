# 科技守卫家园 - 055型南昌舰指挥模拟器（Electron）

本仓库提供一个可执行的桌面程序：**“科技守卫家园 - 055型南昌舰防空反导指挥模拟器”**（面向“青少年国防科技素养大赛”创意设计赛的数字设计/软件程序方向）。

一句话总结：**南昌舰作为航母编队区域防空与反导的核心节点，依托双波段雷达与多层防空体系，为“守卫家园”提供远中近结合的立体防护。**

## 运行方式

前置：已安装 Node.js（建议 18+，本项目在 Node 24 环境验证）

```bash
npm install
npm run start
```

启动后：
- 按 S 开始任务（BEGIN）
- 鼠标点击雷达屏内目标：选择目标
- 按 1：发射海红旗-9B（拦截空中目标/来袭导弹）
- 按 2：发射鹰击-18（打击海面目标）
- 失败次数 > 3 或 HP 归零：游戏结束；按 R 重开

## 打包为可执行文件（推荐 electron-builder）

```bash
npm run dist
```

输出目录：`dist/`
- Windows：NSIS 安装包
- Linux：AppImage

> 如需 macOS 产物，可在 macOS 环境执行 `npm run dist`。

## 文件结构与说明

- [main.js](file:///workspace/src/main.js)：Electron 主进程，创建 1024×768 窗口并加载前端
- [preload.js](file:///workspace/src/preload.js)：预加载脚本（安全隔离），向前端暴露最小接口
- [index.html](file:///workspace/src/renderer/index.html)：界面骨架（Canvas + HUD/按钮/简报面板）
- [style.css](file:///workspace/src/renderer/style.css)：界面布局与配色
- [renderer.js](file:///workspace/src/renderer/renderer.js)：核心逻辑（雷达扫描/锁定/武器/近防炮/编队/波次/计分）
- [ASSETS.md](file:///workspace/assets/ASSETS.md)：资产清单（全部为程序内绘制与WebAudio合成，无外部图片/音频依赖）

## 资产清单（简易）

本项目遵循“无需外部图片”的要求，全部资产为代码绘制/合成：
- 画面：Canvas 绘制雷达、扫描线、目标点、锁定框、导弹曳光、爆炸粒子、编队态势、主场景示意
- 字体：系统默认字体（含 Microsoft YaHei 回退）
- 音频：WebAudio 合成（背景音序 + 发射/爆炸/警报）
