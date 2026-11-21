import { app, BrowserWindow, desktopCapturer, ipcMain, screen } from "electron";
import path from "node:path";

// Transparent, click-through, always-on-top dimmer over the primary display.
app.whenReady().then(() => {
  const { bounds } = screen.getPrimaryDisplay();
  const win = new BrowserWindow({
    ...bounds, transparent: true, frame: false, alwaysOnTop: true, focusable: false, skipTaskbar: true, hasShadow: false,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.session.setPermissionRequestHandler((_w, perm, cb) => cb(perm === "media"));
  win.setIgnoreMouseEvents(true);
  win.setAlwaysOnTop(true, "screen-saver");
  win.setContentProtection(true); // keep our own dimmer out of the capture, or it would feed back into detection
  ipcMain.handle("source", async (e) => {
    if (e.senderFrame?.url !== win.webContents.getURL()) return null;
    const all = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: 0, height: 0 } });
    const pid = String(screen.getPrimaryDisplay().id);
    return (all.find((x) => x.display_id === pid) ?? all[0])?.id ?? null;
  });
  void win.loadFile(path.join(__dirname, "overlay.html"));
});
app.on("window-all-closed", () => app.quit());
