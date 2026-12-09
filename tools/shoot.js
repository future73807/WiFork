// shoot.js - 开发期截图工具：用 Electron 自身的 capturePage
// 用法：npx electron tools/shoot.js [--pages=overview,rules,adapters,backups,settings]
// 输出到 logs/shots/，不参与打包

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'logs', 'shots');

const ipc = require('../src/main/ipc');
const store = require('../src/main/store');

const argPages = process.argv.find((item) => item.startsWith('--pages='));
const PAGES = argPages
    ? argPages.slice('--pages='.length).split(',').map((item) => item.trim()).filter(Boolean)
    : ['home', 'rules', 'backups', 'about'];

app.commandLine.appendSwitch('force-device-scale-factor', '1');

let win = null;

function getWindow() {
    return win;
}

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function capture(name) {
    const image = await win.webContents.capturePage();
    const file = path.join(OUT_DIR, `${name}.png`);
    fs.writeFileSync(file, image.toPNG());
    const size = image.getSize();
    console.log('SHOT  ' + name + '  ' + size.width + 'x' + size.height);
    return file;
}

async function selectPage(page) {
    await win.webContents.executeJavaScript(`
        (function () {
            const target = document.querySelector('.nav-item[data-page="${page}"]');
            if (target) { target.click(); return true; }
            return false;
        })()
    `);
    await delay(450);
}

async function main() {
    await app.whenReady();

    if (!fs.existsSync(OUT_DIR)) {
        fs.mkdirSync(OUT_DIR, { recursive: true });
    }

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

    win.webContents.on('did-fail-load', (event, code, desc) => {
        console.error('LOAD-FAIL ' + code + ' ' + desc);
    });

    win.webContents.on('preload-error', (event, preloadPath, error) => {
        console.error('PRELOAD-ERROR ' + preloadPath + ' ' + error.message);
    });

    await win.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));
    win.showInactive();

    // 等待 bootstrap 完成：overview 根节点渲染出状态卡
    for (let i = 0; i < 40; i++) {
        const ready = await win.webContents.executeJavaScript(`
            !!document.querySelector('#overviewRoot .status-card')
        `);
        if (ready) { break; }
        await delay(250);
    }
    await delay(600);

    // 先造一条备份，否则备份页只能截到空状态
    await win.webContents.executeJavaScript('window.wifork.backups.create("manual")');
    await delay(600);

    for (const page of PAGES) {
        await selectPage(page);
        await capture(page);
    }

    // 额外抓取规则编辑弹窗
    if (PAGES.includes('rules')) {
        await selectPage('rules');
        const clicked = await win.webContents.executeJavaScript(`
            (function () {
                const buttons = Array.prototype.slice.call(document.querySelectorAll('#rulesRoot fluent-button'));
                const add = buttons.find((node) => node.textContent.includes('新增规则'));
                if (add) {
                    add.click();
                    return true;
                }
                return false;
            })()
        `);
        console.log('点击新增规则 = ' + clicked);
        await delay(1400);
        await capture('rules-form');
    }

    const log = store.readLog(20);
    if (log.length > 0) {
        console.log('--- 最近日志 ---');
        for (const line of log) { console.log(line); }
    }

    app.isQuitting = true;
    app.exit(0);
}

main().catch((e) => {
    console.error('截图失败：', e);
    app.exit(1);
});
