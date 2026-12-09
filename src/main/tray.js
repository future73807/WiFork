// tray.js - 托盘图标与右键菜单
// 图标随分流状态变色（关闭灰色、开启绿色）；右键用系统原生菜单，行为与 Windows 一致

const { Tray, Menu, nativeImage, app } = require('electron');

let tray = null;
let menuDeps = null;
let currentActive = false;
let currentAdminOk = true;

/* ---------------------------------------------------------------- 图标 */

// 与界面里的 routing 图标同一形状：两端点 + 一条折线（24x24 坐标系）
const ROUTE = {
    circles: [
        { cx: 6.5, cy: 17.5, r: 2.6 },
        { cx: 17.5, cy: 6.5, r: 2.6 }
    ],
    line: [
        [8.9, 15.1],
        [10.9, 13.1],
        [13.1, 13.1],
        [15.1, 10.9]
    ]
};

// 手工光栅化：形状简单，省掉引入图像库
function buildIcon(active) {
    const size = 32;
    const scale = size / 24;
    const canvas = Buffer.alloc(size * size * 4, 0);

    // 开启为绿色，关闭为中性灰
    const rgb = active ? { r: 16, g: 124, b: 16 } : { r: 96, g: 96, b: 96 };

    const setPixel = (x, y, alpha) => {
        if (x < 0 || y < 0 || x >= size || y >= size) { return; }

        const offset = (y * size + x) * 4;
        const nextA = Math.min(1, alpha);
        const prevA = canvas[offset + 3] / 255;
        const outA = nextA + prevA * (1 - nextA);
        if (outA <= 0) { return; }

        canvas[offset] = rgb.b;
        canvas[offset + 1] = rgb.g;
        canvas[offset + 2] = rgb.r;
        canvas[offset + 3] = Math.round(outA * 255);
    };

    // 带 1px 软边的实心圆
    const drawCircle = (circle) => {
        const cx = circle.cx * scale;
        const cy = circle.cy * scale;
        const r = circle.r * scale;
        const minX = Math.floor(cx - r - 1);
        const maxX = Math.ceil(cx + r + 1);
        const minY = Math.floor(cy - r - 1);
        const maxY = Math.ceil(cy + r + 1);

        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                const dx = x + 0.5 - cx;
                const dy = y + 0.5 - cy;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist > r + 1) { continue; }
                setPixel(x, y, dist <= r ? 1 : Math.max(0, 1 - (dist - r)));
            }
        }
    };

    // 带软边的线段
    const drawLine = (a, b) => {
        const ax = a[0] * scale;
        const ay = a[1] * scale;
        const bx = b[0] * scale;
        const by = b[1] * scale;
        const half = 0.9 * scale;

        const minX = Math.floor(Math.min(ax, bx) - half - 1);
        const maxX = Math.ceil(Math.max(ax, bx) + half + 1);
        const minY = Math.floor(Math.min(ay, by) - half - 1);
        const maxY = Math.ceil(Math.max(ay, by) + half + 1);

        const vx = bx - ax;
        const vy = by - ay;
        const len2 = vx * vx + vy * vy;

        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                const px = x + 0.5;
                const py = y + 0.5;
                const wx = px - ax;
                const wy = py - ay;
                let t = len2 === 0 ? 0 : (wx * vx + wy * vy) / len2;
                t = Math.max(0, Math.min(1, t));

                const dx = px - (ax + t * vx);
                const dy = py - (ay + t * vy);
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist > half + 1) { continue; }
                setPixel(x, y, dist <= half ? 1 : Math.max(0, 1 - (dist - half)));
            }
        }
    };

    for (const circle of ROUTE.circles) {
        drawCircle(circle);
    }

    for (let i = 0; i < ROUTE.line.length - 1; i++) {
        drawLine(ROUTE.line[i], ROUTE.line[i + 1]);
    }

    return nativeImage.createFromBuffer(canvas, { width: size, height: size });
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

    tray.setImage(buildIcon(active));
    tray.setToolTip(active ? 'WiFork 分流路由（已开启）' : 'WiFork 分流路由（已关闭）');
    tray.setContextMenu(Menu.buildFromTemplate(buildMenuTemplate(active, adminOk)));
}

/* ---------------------------------------------------------------- 对外接口 */

function initTray(deps) {
    menuDeps = deps;

    if (tray && !tray.isDestroyed()) { return tray; }

    tray = new Tray(buildIcon(false));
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
