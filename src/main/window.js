// window.js - 主窗口创建与 Win11 外观
// 用系统亚克力材质让窗口背后的内容模糊，而不是模糊窗口自身内容

const os = require('os');
const path = require('path');
const { BrowserWindow, nativeTheme } = require('electron');
const iconModule = require('./icon');

const MIN_WIDTH = 1040;
const MIN_HEIGHT = 680;

// 亚克力 / Mica 需要 Windows 11（内部版本 22000 起）
function supportsMica() {
    if (process.platform !== 'win32') { return false; }
    const parts = os.release().split('.');
    const build = Number(parts[2] || 0);
    return build >= 22000;
}

// 开发态用 src/assets/icon.ico；打包后由可执行文件自带的图标接管
function resolveAppIcon() {
    return iconModule.resolveAsset('icon.ico') || undefined;
}

function createWindow(options) {
    const opts = options || {};
    const mica = supportsMica();

    const winOptions = {
        width: 1180,
        height: 760,
        minWidth: MIN_WIDTH,
        minHeight: MIN_HEIGHT,
        show: false,
        frame: false,
        icon: resolveAppIcon(),
        titleBarStyle: 'hidden',
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, '..', 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
            spellcheck: false
        }
    };

    // 不透明纯色背景：Win11 会自行画圆角与阴影，既不糊也不透桌面
    winOptions.backgroundColor = nativeTheme.shouldUseDarkColors ? '#202020' : '#f3f3f3';
    winOptions.transparent = false;

    const win = new BrowserWindow(winOptions);

    win.setMenuBarVisibility(false);
    win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

    // 首帧就绪后再显示，避免白屏闪烁
    win.once('ready-to-show', () => {
        win.show();
        if (opts.dev) {
            win.webContents.openDevTools({ mode: 'detach' });
        }
    });

    // 启动时把当前主题与材质能力同步给渲染进程
    win.webContents.on('did-finish-load', () => {
        const dark = nativeTheme.shouldUseDarkColors;
        win.webContents.send('theme:system', { dark, mica });
    });

    nativeTheme.on('updated', () => {
        if (win.isDestroyed()) { return; }
        win.webContents.send('theme:system', { dark: nativeTheme.shouldUseDarkColors, mica });
    });

    return win;
}

module.exports = { createWindow, setWindowIcon: iconModule.setWindowIcon };
