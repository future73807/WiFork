// ipc.js - 主进程 IPC 处理器注册
// 每个处理器统一返回 {ok, data} 或 {ok:false, error, code}，渲染进程无需 try/catch

const { ipcMain, app, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { CHANNELS } = require('../shared/protocol');
const bridge = require('./bridge');
const store = require('./store');
const split = require('./split');
const rules = require('./rules');
const trayModule = require('./tray');
const trayMenuModule = require('./tray-menu');

function serializeError(err) {
    return {
        ok: false,
        error: err && err.message ? err.message : String(err),
        code: (err && err.code) || 'ERROR'
    };
}

function handle(channel, handler) {
    ipcMain.handle(channel, async (event, payload) => {
        try {
            const data = await handler(payload);
            return { ok: true, data };
        } catch (err) {
            store.appendLog(`IPC ${channel} 失败：${err && err.message}`);
            return serializeError(err);
        }
    });
}

function register(getWindow) {
    handle(CHANNELS.APP_IS_ADMIN, async () => {
        const data = await bridge.invoke('is-admin');
        return data;
    });

    handle(CHANNELS.ADAPTERS_LIST, async () => {
        return bridge.invoke('list-adapters');
    });

    handle(CHANNELS.ROUTES_LIST, async () => {
        return bridge.invoke('list-routes');
    });

    handle(CHANNELS.RULES_GET, async () => {
        return store.loadConfig();
    });

    handle(CHANNELS.RULES_SAVE, async (config) => {
        const saved = store.saveConfig(config);
        store.appendLog(`保存配置：${saved.rules.length} 条规则`);
        return saved;
    });

    handle(CHANNELS.SPLIT_START, async () => {
        return split.start();
    });

    handle(CHANNELS.SPLIT_STOP, async () => {
        return split.stop();
    });

    handle(CHANNELS.SPLIT_STATUS, async () => {
        return split.status();
    });

    handle(CHANNELS.BACKUPS_LIST, async () => {
        return split.listBackups();
    });

    handle(CHANNELS.BACKUPS_CREATE, async (reason) => {
        return split.createBackup(reason || 'manual');
    });

    handle(CHANNELS.BACKUPS_RESTORE, async (fileName) => {
        await split.ensureAdmin();
        const data = await bridge.invoke('restore-backup', { file: fileName });
        store.appendLog(`恢复备份：${fileName}，恢复 ${data.restored.length} 条`);
        return data;
    });

    handle(CHANNELS.EMERGENCY_RESET, async () => {
        return split.emergencyReset();
    });

    handle(CHANNELS.PROBE_TARGETS, async (targets) => {
        return bridge.invoke('probe', { targets: targets || [] });
    });

    handle(CHANNELS.APP_GET_LOG, async (lines) => {
        return store.readLog(lines);
    });

    handle(CHANNELS.APP_RELAUNCH_ADMIN, async () => {
        relaunchAsAdmin();
        return { relaunching: true };
    });

    handle(CHANNELS.APP_QUIT, async () => {
        const win = getWindow();
        if (win) { win.close(); }
        return { quitting: true };
    });

    // 打开外部链接走系统浏览器，避免应用内导航
    ipcMain.handle('shell:openExternal', async (event, url) => {
        if (typeof url === 'string' && /^https?:\/\//.test(url)) {
            await shell.openExternal(url);
            return { ok: true };
        }
        return { ok: false, error: 'invalid url' };
    });

    // 无边框窗口的自绘标题栏按钮
    ipcMain.handle('window:minimize', async () => {
        const win = getWindow();
        if (win) { win.minimize(); }
        return { ok: true };
    });

    ipcMain.handle('window:maximize', async () => {
        const win = getWindow();
        if (!win) { return { ok: false }; }
        if (win.isMaximized()) {
            win.unmaximize();
        }
        else {
            win.maximize();
        }
        return { ok: true, maximized: win.isMaximized() };
    });

    ipcMain.handle('window:close', async () => {
        const win = getWindow();
        if (win) { win.close(); }
        return { ok: true };
    });

    ipcMain.handle('window:isMaximized', async () => {
        const win = getWindow();
        return { ok: true, maximized: win ? win.isMaximized() : false };
    });

    // 托盘菜单浮层：动作分发给托盘模块，由其调用与界面相同的编排
    ipcMain.handle(CHANNELS.TRAY_MENU_ACTION, async (event, name) => {
        await trayModule.runAction(String(name));
        return { ok: true };
    });

    ipcMain.handle(CHANNELS.TRAY_MENU_HIDE, async () => {
        trayMenuModule.hideMenu();
        return { ok: true };
    });

    // 打开备份目录，若不存在则先创建
    ipcMain.handle('folder:openBackups', async () => {
        const target = path.join(app.getPath('userData'), 'backups');
        if (!fs.existsSync(target)) {
            fs.mkdirSync(target, { recursive: true });
        }
        const error = await shell.openPath(target);
        return { ok: !error, error };
    });
}

// 以管理员身份重启：用 PowerShell 拉起自身，然后退出当前实例
function relaunchAsAdmin() {
    const { spawn } = require('child_process');
    const exePath = app.getPath('exe');
    const args = process.argv.slice(1).filter((arg) => arg !== '--dev');

    const quotedExe = `"${exePath}"`;
    const quotedArgs = args.map((arg) => `"${arg}"`).join(' ');

    const command = quotedArgs
        ? `Start-Process -FilePath ${quotedExe} -ArgumentList '${args.map((a) => `"${a}"`).join(' ')}' -Verb RunAs`
        : `Start-Process -FilePath ${quotedExe} -Verb RunAs`;

    store.appendLog('请求以管理员身份重启');

    spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', command], {
        windowsHide: true,
        detached: true,
        stdio: 'ignore'
    }).unref();

    setTimeout(() => {
        app.isQuitting = true;
        app.quit();
    }, 400);
}

module.exports = { register, relaunchAsAdmin };
