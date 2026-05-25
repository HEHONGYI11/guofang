本项目不使用外部图片资源，全部图形由 Canvas 绘制。

音频资源同样不依赖外部文件：
- 背景“任务氛围音乐”使用 WebAudio 的简单音序合成
- 发射/爆炸/警报等音效使用 WebAudio 的振荡器与噪声合成

如需替换为 .wav 文件，可在本目录放置 wav，并在 renderer.js 中用 <audio> 或 WebAudio 加载播放。

