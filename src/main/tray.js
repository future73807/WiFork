// tray.js - 托盘图标与右键菜单
// 托盘图标与程序图标同一张图，只有中间字形随状态变色（关闭黑、开启绿）

const fs = require('fs');
const { Tray, Menu, nativeImage, app } = require('electron');
const iconModule = require('./icon');

let tray = null;
let menuDeps = null;
let currentActive = false;
let currentAdminOk = true;

/* ---------------------------------------------------------------- 图标 */

// 托盘位图按系统缩放比例各备一张，避免用单张缩放导致发糊
const TRAY_SCALES = [
    { size: 16, scale: 1 },
    { size: 20, scale: 1.25 },
    { size: 24, scale: 1.5 },
    { size: 32, scale: 2 }
];

const imageCache = new Map();

function buildTrayImage(active) {
    const key = active ? 'active' : 'idle';
    if (imageCache.has(key)) { return imageCache.get(key); }

    const prefix = active ? 'tray-active' : 'tray-idle';
    const image = nativeImage.createEmpty();
    let loaded = 0;

    for (const item of TRAY_SCALES) {
        const file = iconModule.resolveAsset(`${prefix}-${item.size}.png`);
        if (!file) { continue; }
        image.addRepresentation({
            scaleFactor: item.scale,
            width: item.size,
            height: item.size,
            buffer: fs.readFileSync(file)
        });
        loaded += 1;
    }

    // 图标资源缺失时退回 ico，至少不会显示成空白
    if (loaded === 0) {
        const fallback = iconModule.resolveAsset(active ? 'icon-on.ico' : 'icon.ico');
        const fromIco = fallback ? nativeImage.createFromPath(fallback) : image;
        imageCache.set(key, fromIco);
        return fromIco;
    }

    imageCache.set(key, image);
    return image;
}

/* ---------------------------------------------------------------- 菜单 */

// 结构：显示主界面 -> 按状态显示开启或关闭 -> 急救重置 -> 退出
function buildMenuTemplate(active, adminOk) {
    const items = [
        {
            label: '显示主界面',
            click: () => menuDeps.showWindow()
        },
        { type: 'separator' }
    ];

    if (active) {
        items.push({
            label: '关闭分流',
            enabled: adminOk,
            click: () => menuDeps.onStop()
        });
    }
    else {
        items.push({
            label: '开启分流',
            enabled: adminOk,
            click: () => menuDeps.onStart()
        });
    }

    items.push({
        label: '急救重置',
        click: () => menuDeps.onEmergency()
    });

    items.push(
        { type: 'separator' },
        {
            label: '退出',
            click: () => {
                app.isQuitting = true;
                app.quit();
            }
        }
    );

    return items;
}

function applyTrayState(active, adminOk) {
    currentActive = active;
    currentAdminOk = adminOk;

    if (!tray || tray.isDestroyed()) { return; }

    tray.setImage(buildTrayImage(active));
    tray.setToolTip(active ? 'WiFork 分流路由（已开启）' : 'WiFork 分流路由（已关闭）');
    tray.setContextMenu(Menu.buildFromTemplate(buildMenuTemplate(active, adminOk)));
}

/* ---------------------------------------------------------------- 对外接口 */

function initTray(deps) {
    menuDeps = deps;

    if (tray && !tray.isDestroyed()) { return tray; }

    tray = new Tray(buildTrayImage(false));
    tray.setToolTip('WiFork 分流路由（已关闭）');

    tray.on('click', () => deps.showWindow());

    applyTrayState(currentActive, currentAdminOk);
    return tray;
}

function updateTray(active, adminOk) {
    applyTrayState(active, adminOk);
}

// 只传状态时沿用上次的权限结果
function setActive(active) {
    applyTrayState(active, currentAdminOk);
}

function destroyTray() {
    if (tray && !tray.isDestroyed()) {
        tray.destroy();
    }
    tray = null;
}

module.exports = {
    createTray: initTray,
    initTray,
    setActive,
    updateTray,
    destroyTray
};
