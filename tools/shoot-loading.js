// shoot-loading.js - 截取首屏读取中状态
// 用延迟响应的 IPC 处理器代替真实桥，让加载态停留足够久

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, ipcMain } = require('electron');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'logs', 'shots');
const DELAY = 5000;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.on('window-all-closed', () => { /* 由脚本控制 */ });

// 每个通道都慢一拍返回，界面就会停在读取中
const HANDLERS = {
    'app:isAdmin': { admin: true },
    'adapters:list': [],
    'rules:get': { rules: [], settings: {} },
    'split:status': { active: false, routes: [], enabledRules: 0, totalRules: 0 },
    'backups:list': [],
    'app:getLog': []
};

for (const channel of Object.keys(HANDLERS)) {
    ipcMain.handle(channel, async () => {
        await delay(DELAY);
        return { ok: true, data: HANDLERS[channel] };
    });
}

app.whenReady().then(async () => {
    fs.mkdirSync(OUT_DIR, { recursive: true });

    const win = new BrowserWindow({
        width: 1180,
        height: 760,
        show: false,
        frame: false,
        backgroundColor: '#f3f3f3',
        webPreferences: {
            preload: path.join(ROOT, 'src', 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false
        }
    });

    await win.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));
    win.showInactive();

    await delay(1500);

    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(OUT_DIR, 'loading.png'), image.toPNG());
    console.log('SHOT  loading  ' + image.getSize().width + 'x' + image.getSize().height);

    const info = await win.webContents.executeJavaScript(`
        (() => {
            const pill = document.querySelector('.loading-pill');
            const shell = document.querySelector('.app-shell');
            const chip = document.getElementById('permChip');
            const shellRect = shell.getBoundingClientRect();
            return {
                pill: pill ? {
                    text: pill.textContent.trim(),
                    color: getComputedStyle(pill).color
                } : null,
                chipHidden: chip ? chip.hidden : null,
                chipDisplay: chip ? getComputedStyle(chip).display : null,
                shell: {
                    x: Math.round(shellRect.x),
                    y: Math.round(shellRect.y),
                    radius: getComputedStyle(shell).borderRadius
                }
            };
        })()
    `);
    console.log('INFO ' + JSON.stringify(info));

    app.exit(0);
});