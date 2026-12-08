// preload.js - 渲染进程可用的受控 API
// 只暴露白名单方法，禁止直接接触 Node 或 Electron 模块

const { contextBridge, ipcRenderer } = require('electron');
const { CHANNELS } = require('./shared/protocol');

function invoke(channel, payload) {
    return ipcRenderer.invoke(channel, payload);
}

const api = {
    adapters: {
        list: () => invoke(CHANNELS.ADAPTERS_LIST)
    },
    rules: {
        get: () => invoke(CHANNELS.RULES_GET),
        save: (config) => invoke(CHANNELS.RULES_SAVE, config)
    },
    routes: {
        list: () => invoke(CHANNELS.ROUTES_LIST)
    },
    split: {
        start: () => invoke(CHANNELS.SPLIT_START),
        stop: () => invoke(CHANNELS.SPLIT_STOP),
        status: () => invoke(CHANNELS.SPLIT_STATUS)
    },
    backups: {
        list: () => invoke(CHANNELS.BACKUPS_LIST),
        create: (reason) => invoke(CHANNELS.BACKUPS_CREATE, reason),
        restore: (file) => invoke(CHANNELS.BACKUPS_RESTORE, file)
    },
    emergency: {
        reset: () => invoke(CHANNELS.EMERGENCY_RESET)
    },
    probe: {
        targets: (targets) => invoke(CHANNELS.PROBE_TARGETS, targets)
    },
    app: {
        isAdmin: () => invoke(CHANNELS.APP_IS_ADMIN),
        relaunchAsAdmin: () => invoke(CHANNELS.APP_RELAUNCH_ADMIN),
        getLog: (lines) => invoke(CHANNELS.APP_GET_LOG, lines),
        quit: () => invoke(CHANNELS.APP_QUIT),
        openExternal: (url) => invoke('shell:openExternal', url),
        openBackupFolder: () => invoke('folder:openBackups')
    },
    window: {
        minimize: () => invoke('window:minimize'),
        maximize: () => invoke('window:maximize'),
        close: () => invoke('window:close'),
        isMaximized: () => invoke('window:isMaximized')
    },
    events: {
        onThemeSystem: (cb) => ipcRenderer.on('theme:system', (event, payload) => cb(payload)),
        onTrayResult: (cb) => ipcRenderer.on('tray:result', (event, payload) => cb(payload)),
        onStateChanged: (cb) => ipcRenderer.on(CHANNELS.STATE_CHANGED, (event, payload) => cb(payload))
    },
    meta: {
        platforms: process.platform,
        versions: {
            electron: process.versions.electron,
            node: process.versions.node,
            chrome: process.versions.chrome
        }
    }
};

contextBridge.exposeInMainWorld('wifork', api);
