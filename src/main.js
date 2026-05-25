const path = require("path");
const { app, BrowserWindow } = require("electron");

// Electron 主进程入口
// - 固定窗口 1024×768（与赛题要求一致）
// - 标题为“科技守卫家园 - 055型南昌舰指挥模拟器”
// - 关闭菜单栏，避免比赛现场误触
// - 开启 contextIsolation + sandbox，保持更安全的渲染进程环境
function createWindow() {
  const win = new BrowserWindow({
    width: 1024,
    height: 768,
    resizable: false,
    title: "科技守卫家园 - 055型南昌舰指挥模拟器",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, "renderer", "index.html"));
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
