// shoot-toast.js - 截取通知卡片，并验证拖动关闭
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'logs', 'shots');

const ipc = require('../src/main/ipc');

let win = null;
const getWindow = () => win;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function shot(name) {
    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(OUT_DIR, `${name}.png`), image.toPNG());
    const size = image.getSize();
    console.log('SHOT  ' + name + '  ' + size.width + 'x' + size.height);
}

// 用真实的指针事件拖动通知卡片
async function drag(dx) {
    const box = await win.webContents.executeJavaScript(`
        (() => {
            const node = document.querySelector('.toast');
            if (!node) { return null; }
            const rect = node.getBoundingClientRect();
            return { x: Math.round(rect.x + rect.width / 2), y: Math.round(rect.y + rect.height / 2) };
        })()
    `);
    if (!box) { return false; }

    win.webContents.sendInputEvent({ type: 'mouseDown', x: box.x, y: box.y, button: 'left', clickCount: 1 });
    await delay(60);

    const steps = 6;
    for (let i = 1; i <= steps; i++) {
        win.webContents.sendInputEvent({
            type: 'mouseMove',
            x: Math.round(box.x + (dx * i) / steps),
            y: box.y,
            button: 'left',
            movementX: Math.round(dx / steps)
        });
        await delay(40);
    }

    win.webContents.sendInputEvent({ type: 'mouseUp', x: Math.round(box.x + dx), y: box.y, button: 'left', clickCount: 1 });
    return true;
}

async function main() {
    await app.whenReady();
    fs.mkdirSync(OUT_DIR, { recursive: true });

    ipc.register(getWindow);

    win = new BrowserWindow({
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

    win.webContents.on('console-message', (event, level, message) => {
        console.log('CONSOLE[' + level + '] ' + message);
    });

    await win.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));
    win.showInactive();

    for (let i = 0; i < 40; i++) {
        if (await win.webContents.executeJavaScript('!!document.querySelector("#homeRoot .status-card")')) { break; }
        await delay(250);
    }

    // 四种级别各来一条，检查配色与图标
    const raised = await win.webContents.executeJavaScript(`
        (async () => {
            const ui = await import('./components/ui.js');
            ui.toast('error', '操作失败', '没有启用的规则，无法开启', { sticky: true });
            ui.toast('success', '已开启分流', '写入 3 条明细路由', { sticky: true });
            ui.toast('warning', '权限不足', '需要以管理员身份运行', { sticky: true });
            ui.toast('info', '已刷新', '共 200 行日志', { sticky: true });
            return document.querySelectorAll('.toast').length;
        })()
    `);
    console.log('TOASTS  ' + raised);
    await delay(500);

    const stackState = await win.webContents.executeJavaScript(`
        (() => {
            const stack = document.getElementById('toastStack');
            const nodes = Array.from(document.querySelectorAll('.toast'));
            const sr = stack.getBoundingClientRect();
            return {
                stackDisplay: getComputedStyle(stack).display,
                stackRect: { x: Math.round(sr.x), y: Math.round(sr.y), w: Math.round(sr.width), h: Math.round(sr.height) },
                count: nodes.length,
                rects: nodes.map((node) => {
                    const r = node.getBoundingClientRect();
                    return { y: Math.round(r.y), h: Math.round(r.height) };
                })
            };
        })()
    `);
    console.log('STACK ' + JSON.stringify(stackState));

    // 等入场动画与合成器稳定，否则抓到的还是淡出中的旧帧
    await delay(1400);
    await win.webContents.executeJavaScript('document.body.getBoundingClientRect().height');
    await delay(300);
    await shot('toast-all');

    const structure = await win.webContents.executeJavaScript(`
        (() => {
            const node = document.querySelector('.toast');
            const badge = node.querySelector('.toast-badge');
            const rect = badge.getBoundingClientRect();
            return {
                hasClose: Boolean(node.querySelector('.toast-close')),
                badgeShape: getComputedStyle(badge).borderRadius,
                badgeSize: Math.round(rect.width) + 'x' + Math.round(rect.height),
                badgeColor: getComputedStyle(badge).color,
                badgeBg: getComputedStyle(badge).backgroundColor,
                cursor: getComputedStyle(node).cursor
            };
        })()
    `);
    console.log('STRUCT ' + JSON.stringify(structure));

    // 小幅拖动：应回弹，节点仍在
    await drag(40);
    await delay(350);
    const afterSmall = await win.webContents.executeJavaScript(`
        (() => {
            const node = document.querySelector('.toast');
            if (!node) { return { present: false }; }
            return { present: true, transform: getComputedStyle(node).transform, count: document.querySelectorAll('.toast').length };
        })()
    `);
    console.log('SMALL ' + JSON.stringify(afterSmall));

    // 大幅拖动：应滑出并移除
    await drag(-160);
    await delay(400);
    const afterBig = await win.webContents.executeJavaScript(`
        (() => ({ count: document.querySelectorAll('.toast').length }))()
    `);
    console.log('BIG ' + JSON.stringify(afterBig));

    app.exit(0);
}

app.on('window-all-closed', () => { /* 由脚本控制 */ });

main();