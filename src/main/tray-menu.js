// tray-menu.js - 托盘右键菜单浮层
// 系统原生 Menu 无法加图标与自定义样式，这里用无边框窗口自绘 Win11 风格菜单

const path = require('path');
const os = require('os');
const { BrowserWindow, nativeTheme, screen } = require('electron');
const { CHANNELS } = require('../shared/protocol');

// 菜单内容宽与窗口四周留白（留白用来自绘阴影，透明窗口自带阴影会是方形）
const CONTENT_WIDTH = 260;
const PADDING = 10;
const WIDTH = CONTENT_WIDTH + PADDING * 2;

let menuWindow = null;
let currentState = { active: false, adminOk: true, theme: 'light' };
let menuDeps = null;
let closing = false;

// 与主窗口一致的 Win11 判定
function supportsAcrylic() {
    if (process.platform !== 'win32') { return false; }
    const build = Number(os.release().split('.')[2] || 0);
    return build >= 22000;
}

function createMenuWindow() {
    if (menuWindow && !menuWindow.isDestroyed()) { return menuWindow; }

    const options = {
        width: WIDTH,
        height: 220,
        show: false,
        frame: false,
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        focusable: true,
        transparent: true,
        backgroundColor: '#00000000',
        hasShadow: false,
        webPreferences: {
            preload: path.join(__dirname, '..', 'preload-tray.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
            spellcheck: false
        }
    };

    if (!supportsAcrylic()) {
        // 不支持亚克力时用不透明底色，避免全透明读不清
        options.transparent = false;
        options.backgroundColor = nativeTheme.shouldUseDarkColors ? '#2b2b2b' : '#f9f9f9';
    }

    menuWindow = new BrowserWindow(options);
    menuWindow.setMenuBarVisibility(false);
    menuWindow.loadFile(path.join(__dirname, '..', 'renderer', 'tray-menu.html'));

    menuWindow.webContents.on('did-finish-load', () => {
        menuWindow.webContents.send(CHANNELS.TRAY_MENU_STATE, currentState);
    });

    // 失去焦点即收起，与系统菜单行为一致
    menuWindow.on('blur', () => {
        if (!closing) { hideMenu(); }
    });

    menuWindow.on('closed', () => {
        menuWindow = null;
    });

    return menuWindow;
}

// 依据托盘图标位置摆放，并保证不超出工作区
function computePosition(trayBounds) {
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursor);
    const area = display.workArea;

    const anchor = trayBounds && trayBounds.width > 0 ? trayBounds : { x: cursor.x, y: cursor.y, width: 0, height: 0 };
    const anchorCenterX = anchor.x + anchor.width / 2;
    const anchorTop = anchor.y;

    // 托盘在任务栏时，菜单从中线向上展开
    const estimatedHeight = estimateHeight();
    let x = Math.round(anchorCenterX - WIDTH / 2);
    let y = Math.round(anchorTop - estimatedHeight - 6);

    if (y < area.y) {
        // 托盘在顶部时改为向下展开
        y = Math.round(anchor.y + anchor.height + 6);
    }

    x = Math.min(Math.max(x, area.x + 6), area.x + area.width - WIDTH - 6);
    return { x, y };
}

// 行高 34、上下留白 6、分隔 11，菜单固定 4 项（开启或关闭二选一）
function estimateHeight() {
    return 6 * 2 + 4 * 34 + 11 * 2 + PADDING * 2;
}

function showMenu(trayBounds, state) {
    currentState = state;
    const win = createMenuWindow();

    const points = computePosition(trayBounds);
    win.setBounds({ x: points.x, y: points.y, width: WIDTH, height: estimateHeight() });

    // state 可能早于页面就绪，did-finish-load 也会推一次
    if (!win.webContents.isLoading()) {
        win.webContents.send(CHANNELS.TRAY_MENU_STATE, currentState);
    }

    // 压在任务栏之上，但不能抢走焦点以外的行为
    win.setAlwaysOnTop(true, 'pop-up-menu');
    win.show();
    win.focus();
}

function hideMenu() {
    if (!menuWindow || menuWindow.isDestroyed()) { return; }
    closing = true;
    menuWindow.hide();
    closing = false;
}

function setDeps(deps) {
    menuDeps = deps;
}

function getDeps() {
    return menuDeps;
}

function destroyMenu() {
    if (menuWindow && !menuWindow.isDestroyed()) {
        closing = true;
        menuWindow.destroy();
        menuWindow = null;
        closing = false;
    }
}

module.exports = {
    showMenu,
    hideMenu,
    setDeps,
    getDeps,
    destroyMenu,
    WIDTH
};
