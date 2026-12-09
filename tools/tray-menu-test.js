// tray-menu-test.js - 验证托盘菜单浮层能真正弹出并渲染
// 不依赖鼠标操作：直接调用 showMenu，再用假托盘位置截图

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, ipcMain } = require('electron');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'logs', 'shots');
const CHANNELS = require('../src/shared/protocol').CHANNELS;

app.on('window-all-closed', () => { /* 由脚本自己控制 */ });

const actions = [];
ipcMain.handle(CHANNELS.TRAY_MENU_ACTION, async (event, name) => {
    actions.push(String(name));
    return { ok: true };
});
ipcMain.handle(CHANNELS.TRAY_MENU_HIDE, async () => ({ ok: true }));

function check(name, ok, detail) {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ${detail}` : ''}`);
    return ok;
}

app.whenReady().then(async () => {
    fs.mkdirSync(OUT_DIR, { recursive: true });

    const menuModule = require('../src/main/tray-menu.js');
    menuModule.setDeps({
        showWindow: () => {},
        onStart: () => {},
        onStop: () => {},
        onEmergency: () => {}
    });

    let ok = true;

    // 模拟任务栏右下角的托盘图标位置
    menuModule.showMenu({ x: 1600, y: 1040, width: 24, height: 24 }, {
        active: false, adminOk: true, theme: 'light'
    });

    await new Promise((resolve) => setTimeout(resolve, 900));

    const wins = BrowserWindow.getAllWindows().filter((win) => !win.isDestroyed());
    ok = check('菜单窗口已创建', wins.length === 1, `共 ${wins.length} 个`) && ok;

    if (wins.length === 0) {
        app.exit(1);
        return;
    }

    const menuWin = wins[0];
    ok = check('菜单窗口可见', menuWin.isVisible()) && ok;

    const bounds = menuWin.getBounds();
    ok = check('菜单尺寸接近 280 宽', Math.abs(bounds.width - 280) <= 2, `${bounds.width}x${bounds.height}`) && ok;
    ok = check('菜单贴近托盘上方', bounds.y < 1040 && bounds.y + bounds.height <= 1040, `y=${bounds.y}`) && ok;

    // 检查菜单项文案
    const labels = await menuWin.webContents.executeJavaScript(
        'Array.from(document.querySelectorAll(".menu-item-label")).map(n => n.textContent)'
    );
    ok = check('菜单项文案正确', JSON.stringify(labels) === JSON.stringify(['显示主界面', '开启分流', '急救重置', '退出']), labels.join(' / ')) && ok;

    // 切换到开启状态，文案应变成关闭分流
    menuModule.hideMenu();
    menuModule.showMenu({ x: 1600, y: 1040, width: 24, height: 24 }, {
        active: true, adminOk: true, theme: 'light'
    });
    await new Promise((resolve) => setTimeout(resolve, 700));

    const labels2 = await menuWin.webContents.executeJavaScript(
        'Array.from(document.querySelectorAll(".menu-item-label")).map(n => n.textContent)'
    );
    ok = check('开启状态显示关闭分流', labels2.includes('关闭分流') && !labels2.includes('开启分流'), labels2.join(' / ')) && ok;

    // 点击第二项（关闭分流）应把动作回传主进程并收起菜单
    await menuWin.webContents.executeJavaScript(
        'document.querySelectorAll(".menu-item")[1].click()'
    );
    await new Promise((resolve) => setTimeout(resolve, 400));

    ok = check('点击菜单项回传动作', actions.includes('stop'), actions.join(' / ') || '无') && ok;
    ok = check('点击后菜单自动收起', menuWin.isVisible() === false) && ok;

    menuModule.destroyMenu();
    await new Promise((resolve) => setTimeout(resolve, 300));

    ok = check('销毁后无残留窗口', BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed()).length === 0) && ok;

    console.log(ok ? '托盘菜单验证通过' : '托盘菜单验证失败');
    app.exit(ok ? 0 : 1);
});