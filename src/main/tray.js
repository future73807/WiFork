// tray.js - 托盘图标与快速开关
// 关闭主窗口时可最小化到托盘，避免误退出导致路由残留

const path = require('path');
const { Tray, Menu, nativeImage, app } = require('electron');

let tray = null;

// 程序内生成 16x16 图标，避免依赖外部资源
function buildIcon(active) {
    const size = 32;
    const canvas = Buffer.alloc(size * size * 4, 0);
    const accent = active ? [0, 103, 192] : [110, 110, 110];

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = x - size / 2 + 0.5;
            const dy = y - size / 2 + 0.5;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const offset = (y * size + x) * 4;

            if (dist > size / 2 - 1) { continue; }
            // 中间画一条水平分隔线，隐喻"分流"
            const inGap = Math.abs(dy) < 1.6;
            if (inGap) {
                canvas[offset] = 0;
                canvas[offset + 1] = 0;
                canvas[offset + 2] = 0;
                canvas[offset + 3] = 255;
                continue;
            }
            canvas[offset] = accent[2];
            canvas[offset + 1] = accent[1];
            canvas[offset + 2] = accent[0];
            canvas[offset + 3] = 255;
        }
    }

    return nativeImage.createFromBuffer(canvas, { width: size, height: size });
}

function createTray(deps) {
    if (tray) { return tray; }

    tray = new Tray(buildIcon(false));
    tray.setToolTip('WiFork 分流路由');

    const rebuild = () => {
        const menu = Menu.buildFromTemplate([
            {
                label: '显示主界面',
                click: () => deps.showWindow()
            },
            { type: 'separator' },
            {
                label: '开启分流',
                click: () => deps.onStart()
            },
            {
                label: '关闭分流',
                click: () => deps.onStop()
            },
            {
                label: '急救重置',
                click: () => deps.onEmergency()
            },
            { type: 'separator' },
            {
                label: '退出',
                click: () => {
                    app.isQuitting = true;
                    app.quit();
                }
            }
        ]);
        tray.setContextMenu(menu);
    };

    rebuild();
    tray.on('click', () => deps.showWindow());

    return tray;
}

function setActive(active) {
    if (!tray || tray.isDestroyed()) { return; }
    tray.setImage(buildIcon(active));
    tray.setToolTip(active ? 'WiFork 分流路由（已开启）' : 'WiFork 分流路由（已关闭）');
}

function destroyTray() {
    if (tray && !tray.isDestroyed()) {
        tray.destroy();
    }
    tray = null;
}

module.exports = { createTray, setActive, destroyTray };
