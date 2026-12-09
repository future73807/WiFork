// icon.js - 应用图标路径与任务栏状态图标
// 打包后资源在 app.asar 内，setIcon 需要真实文件路径，因此先解到 unpacked

const path = require('path');
const fs = require('fs');

// 开发态与打包态都能定位到 src/assets
function resolveAsset(file) {
    const root = path.join(__dirname, '..', '..');
    const base = root.includes('app.asar') ? root.replace('app.asar', 'app.asar.unpacked') : root;
    const candidates = [
        path.join(base, 'src', 'assets', file),
        path.join(__dirname, '..', 'assets', file),
        path.join(root, 'src', 'assets', file)
    ];
    for (const item of candidates) {
        if (fs.existsSync(item)) { return item; }
    }
    return null;
}

// 任务栏与窗口图标：关闭时与主程序图标完全一致，开启时变绿
// 关闭态不另做一套灰色，否则任务栏会和资源管理器里的程序图标长得不一样
function setWindowIcon(win, active) {
    if (!win || win.isDestroyed()) { return; }

    const file = resolveAsset(active ? 'icon-on.ico' : 'icon.ico');
    if (file) {
        win.setIcon(file);
    }
}

module.exports = { resolveAsset, setWindowIcon };
