// shoot-tray-menu.js - 截取托盘右键菜单浮层（浅色与深色、开启与关闭）
// 输出到 logs/shots/，不参与打包

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, nativeTheme, ipcMain } = require('electron');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'logs', 'shots');
const WIDTH = 280;
const CONTENT_HEIGHT = 170;
const PADDING = 10;

const CHANNELS = require('../src/shared/protocol').CHANNELS;

// 页面加载前先注册响应，避免 invoke 拿不到处理器
ipcMain.handle(CHANNELS.TRAY_MENU_ACTION, async () => ({ ok: true }));
ipcMain.handle(CHANNELS.TRAY_MENU_HIDE, async () => ({ ok: true }));

// 截图脚本会反复销毁窗口，这里取消默认的退出行为
app.on('window-all-closed', () => { /* 由脚本自己控制生命周期 */ });

function heightFor() {
    return CONTENT_HEIGHT + PADDING * 2;
}

async function shoot(name, state) {
    nativeTheme.themeSource = state.theme === 'dark' ? 'dark' : 'light';

    const win = new BrowserWindow({
        width: WIDTH,
        height: heightFor(),
        show: false,
        frame: false,
        transparent: false,
        backgroundColor: state.theme === 'dark' ? '#2b2b2b' : '#fcfcfc',
        webPreferences: {
            preload: path.join(ROOT, 'src', 'preload-tray.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false
        }
    });
    win.setMenuBarVisibility(false);

    await win.loadFile(path.join(ROOT, 'src', 'renderer', 'tray-menu.html'));
    win.webContents.send(CHANNELS.TRAY_MENU_STATE, state);

    await new Promise((resolve) => setTimeout(resolve, 400));

    const image = await win.capturePage();
    fs.writeFileSync(path.join(OUT_DIR, `${name}.png`), image.toPNG());
    console.log('SHOT  ' + name + '  ' + image.getSize().width + 'x' + image.getSize().height);

    win.destroy();

    // 等一帧再建下一个窗口，避免连续销毁/创建时加载被中断
    await new Promise((resolve) => setTimeout(resolve, 250));
}

app.whenReady().then(async () => {
    fs.mkdirSync(OUT_DIR, { recursive: true });

    await shoot('tray-menu-idle-light', { active: false, adminOk: true, theme: 'light' });
    await shoot('tray-menu-active-light', { active: true, adminOk: true, theme: 'light' });
    await shoot('tray-menu-active-dark', { active: true, adminOk: true, theme: 'dark' });
    await shoot('tray-menu-idle-noadmin', { active: false, adminOk: false, theme: 'light' });

    app.exit(0);
});
