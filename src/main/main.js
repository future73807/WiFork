// main.js - 应用入口
// 负责生命周期、窗口、托盘、IPC 注册与退出清理

const { app, dialog, nativeTheme } = require('electron');
const path = require('path');

const store = require('./store');
const ipc = require('./ipc');
const windowModule = require('./window');
const menuModule = require('./menu');
const trayModule = require('./tray');
const split = require('./split');
const bridge = require('./bridge');

const isDev = process.argv.includes('--dev');

let mainWindow = null;
let quittingAfterCleanup = false;

function getWindow() {
    return mainWindow;
}

function showWindow() {
    if (!mainWindow || mainWindow.isDestroyed()) {
        mainWindow = windowModule.createWindow({ dev: isDev });
        attachWindowEvents();
        return;
    }
    if (mainWindow.isMinimized()) { mainWindow.restore(); }
    mainWindow.show();
    mainWindow.focus();
}

function attachWindowEvents() {
    if (!mainWindow) { return; }

    mainWindow.on('close', async (event) => {
        if (app.isQuitting) { return; }

        const config = store.loadConfig();
        const state = store.loadState();

        // 分流开启时关闭窗口视为最小化到托盘，防止孤儿路由
        if (config.settings.minimizeToTray && trayModule && state.active) {
            event.preventDefault();
            mainWindow.hide();
            return;
        }

        if (config.settings.minimizeToTray) {
            event.preventDefault();
            mainWindow.hide();
            return;
        }
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

function notifyRenderer(channel, payload) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, payload);
    }
}

// 托盘快捷操作：复用与 UI 相同的编排，并把结果推回界面
async function trayStart() {
    try {
        const data = await split.start();
        syncTray(true);
        notifyRenderer('tray:result', { action: 'start', ok: true, data });
    } catch (e) {
        syncTray(false);
        notifyRenderer('tray:result', { action: 'start', ok: false, error: e.message, code: e.code });
    }
}

async function trayStop() {
    try {
        const data = await split.stop();
        syncTray(false);
        notifyRenderer('tray:result', { action: 'stop', ok: true, data });
    } catch (e) {
        notifyRenderer('tray:result', { action: 'stop', ok: false, error: e.message, code: e.code });
    }
}

async function trayEmergency() {
    try {
        const data = await split.emergencyReset();
        syncTray(false);
        notifyRenderer('tray:result', { action: 'emergency', ok: true, data });
    } catch (e) {
        notifyRenderer('tray:result', { action: 'emergency', ok: false, error: e.message, code: e.code });
    }
}

// 托盘与任务栏图标同步：颜色都与分流状态一致
let adminState = null;

async function syncTray(active) {
    // 任务栏图标：关闭灰、开启绿
    windowModule.setWindowIcon(getWindow(), active);

    try {
        if (adminState === null) {
            const data = await bridge.invoke('is-admin');
            adminState = data.admin === true;
        }
        trayModule.updateTray(active, adminState);
    }
    catch (e) {
        trayModule.setActive(active);
    }
}

// 退出前清理路由：有 state 记录就删掉，超时兜底强制退出
async function cleanupOnQuit() {
    try {
        const state = store.loadState();
        if (state.active && state.routes.length > 0) {
            store.appendLog('退出前清理路由');
            await bridge.invoke('remove-routes', { routes: state.routes });
            store.clearState();
        }
    } catch (e) {
        store.appendLog(`退出清理失败：${e.message}`);
    }
}

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.isQuitting = true;
        app.quit();
    }
});

app.on('before-quit', async (event) => {
    if (quittingAfterCleanup) { return; }

    event.preventDefault();
    quittingAfterCleanup = true;

    try {
        await cleanupOnQuit();
    } finally {
        trayModule.destroyTray();
        app.exit(0);
    }
});

app.on('activate', () => {
    showWindow();
});

// 单实例：第二次启动时唤起已运行窗口
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
    app.quit();
}
else {
    app.on('second-instance', () => {
        showWindow();
    });

    app.whenReady().then(() => {
        nativeTheme.themeSource = 'system';

        store.appendLog(`应用启动 pid=${process.pid} dev=${isDev}`);

        ipc.register(getWindow);
        menuModule.buildMenu(getWindow);

        mainWindow = windowModule.createWindow({ dev: isDev });
        attachWindowEvents();

        trayModule.createTray({
            showWindow,
            onStart: trayStart,
            onStop: trayStop,
            onEmergency: trayEmergency
        });

        // 启动时同步托盘状态与业务状态
        split.status().then((status) => {
            syncTray(status.active);
        }).catch(() => { /* 状态读取失败不影响启动 */ });

        // 无管理员权限时给出提示，但不阻塞界面
        bridge.invoke('is-admin').then((data) => {
            if (!data.admin) {
                dialog.showMessageBox(mainWindow, {
                    type: 'warning',
                    title: '权限不足',
                    message: '当前不是管理员权限',
                    detail: '开启或关闭分流需要管理员权限。你可以点击界面上的「以管理员身份重启」，或右键程序选择以管理员身份运行。',
                    buttons: ['我知道了']
                });
            }
        }).catch(() => { /* 权限查询失败时静默 */ });
    });
}
