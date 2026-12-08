// menu.js - 简单应用菜单（快捷键与开发者工具）
// 无边框窗口下菜单不显示，仅提供快捷键

const { Menu, app, shell } = require('electron');

function buildMenu(getWindow) {
    const template = [
        {
            label: '文件',
            submenu: [
                {
                    label: '重新加载界面',
                    accelerator: 'CmdOrCtrl+R',
                    click: () => {
                        const win = getWindow();
                        if (win) { win.webContents.reload(); }
                    }
                },
                { type: 'separator' },
                {
                    label: '退出',
                    accelerator: 'CmdOrCtrl+Q',
                    click: () => { app.quit(); }
                }
            ]
        },
        {
            label: '视图',
            submenu: [
                { role: 'toggleDevTools', label: '开发者工具' },
                { role: 'zoomIn', label: '放大' },
                { role: 'zoomOut', label: '缩小' },
                { role: 'resetZoom', label: '实际大小' }
            ]
        },
        {
            label: '帮助',
            submenu: [
                {
                    label: '打开日志目录',
                    click: () => { shell.openPath(app.getPath('userData')); }
                }
            ]
        }
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
    return menu;
}

module.exports = { buildMenu };
