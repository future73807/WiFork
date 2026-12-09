// window.js - 主窗口创建与 WinUI 外观
// 无边框自绘标题栏，深色偏好交由 CSS 的 prefers-color-scheme 处理

const path = require('path');
const fs = require('fs');
const { BrowserWindow, nativeTheme } = require('electron');

const MIN_WIDTH = 1040;
const MIN_HEIGHT = 680;

// 开发态用 build/icon.ico；打包后由可执行文件自带的图标接管
function resolveAppIcon() {
    const root = path.join(__dirname, '..', '..');
    const base = root.includes('app.asar') ? root.replace('app.asar', 'app.asar.unpacked') : root;
    const candidates = [
        path.join(base, 'build', 'icon.ico'),
        path.join(__dirname, '..', '..', 'build', 'icon.ico')
    ];
    for (const item of candidates) {
        if (fs.existsSync(item)) { return item; }
    }
    return undefined;
}

function createWindow(options) {
    const opts = options || {};

    const win = new BrowserWindow({
        width: 1180,
        height: 760,
        minWidth: MIN_WIDTH,
        minHeight: MIN_HEIGHT,
        show: false,
        frame: false,
        icon: resolveAppIcon(),
        backgroundColor: '#f3f3f3',
        titleBarStyle: 'hidden',
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, '..', 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
            spellcheck: false
        }
    });

    win.setMenuBarVisibility(false);
    win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

    // 首帧就绪后再显示，避免白屏闪烁
    win.once('ready-to-show', () => {
        win.show();
        if (opts.dev) {
            win.webContents.openDevTools({ mode: 'detach' });
        }
    });

    // 启动时把当前主题同步给渲染进程
    win.webContents.on('did-finish-load', () => {
        const dark = nativeTheme.shouldUseDarkColors;
        win.webContents.send('theme:system', { dark });
    });

    nativeTheme.on('updated', () => {
        if (win.isDestroyed()) { return; }
        win.webContents.send('theme:system', { dark: nativeTheme.shouldUseDarkColors });
    });

    return win;
}

module.exports = { createWindow };
