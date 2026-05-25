const { contextBridge } = require("electron");

// 预加载脚本：在不开放 Node 权限的情况下，向前端暴露最小信息
// 赛题不依赖本地文件读写，因此无需暴露更多能力
contextBridge.exposeInMainWorld("sim", {
  version: "1.0.0",
});
