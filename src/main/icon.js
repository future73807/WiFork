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

// 任务栏与窗口图标：关闭灰、开启绿，与托盘保持同一套状态色
function setWindowIcon(win, active) {
    if (!win || win.isDestroyed()) { return; }

    const file = resolveAsset(active ? 'icon-on.ico' : 'icon-off.ico');
    if (file) {
        win.setIcon(file);
    }
}

module.exports = { resolveAsset, setWindowIcon };
