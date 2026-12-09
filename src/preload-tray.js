// preload-tray.js - 托盘菜单浮层的受控桥
// 只允许读取状态、回传动作、关闭菜单

const { contextBridge, ipcRenderer } = require('electron');
const { CHANNELS } = require('./shared/protocol');

contextBridge.exposeInMainWorld('trayMenu', {
    onState: (cb) => {
        ipcRenderer.on(CHANNELS.TRAY_MENU_STATE, (event, payload) => cb(payload));
    },
    action: (name) => ipcRenderer.invoke(CHANNELS.TRAY_MENU_ACTION, name),
    hide: () => ipcRenderer.invoke(CHANNELS.TRAY_MENU_HIDE)
});
