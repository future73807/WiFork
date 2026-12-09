// shoot-form.js - 抓取规则弹窗（下拉展开态），验证控件统一样式
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'logs', 'shots');

const ipc = require('../src/main/ipc');

let win = null;

function getWindow() {
    return win;
}

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function shot(name) {
    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(OUT_DIR, `${name}.png`), image.toPNG());
    const size = image.getSize();
    console.log('SHOT  ' + name + '  ' + size.width + 'x' + size.height);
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

    await win.webContents.executeJavaScript('document.querySelector(\'.nav-item[data-page="rules"]\').click()');
    await delay(600);

    const opened = await win.webContents.executeJavaScript(`
        (() => {
            const buttons = Array.from(document.querySelectorAll('#rulesRoot fluent-button'));
            const add = buttons.find((node) => node.textContent.includes('新增规则'));
            if (!add) { return false; }
            add.click();
            return true;
        })()
    `);
    console.log('OPENED  ' + opened);
    await delay(1200);
    await shot('form-closed');

    const expanded = await win.webContents.executeJavaScript(`
        (() => {
            const triggers = document.querySelectorAll('#dialogBody .select-trigger');
            if (!triggers.length) { return 0; }
            triggers[1].click();
            return triggers.length;
        })()
    `);
    console.log('TRIGGERS  ' + expanded);
    await delay(500);
    await shot('form-select-open');

    const popupState = await win.webContents.executeJavaScript(`
        (() => {
            const list = Array.from(document.querySelectorAll('.select-popup')).map((node) => {
                const rect = node.getBoundingClientRect();
                return { hidden: node.hidden, x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.width), h: Math.round(rect.height) };
            });
            const dialog = document.getElementById('dialog');
            return { total: list.length, list, dialogOpacity: getComputedStyle(dialog).opacity };
        })()
    `);
    console.log('POPUPS ' + JSON.stringify(popupState));

    const geometry = await win.webContents.executeJavaScript(`
        (() => {
            const fields = document.querySelectorAll('#dialogBody fluent-text-input, #dialogBody fluent-textarea, #dialogBody .select-trigger');
            return Array.from(fields).map((node) => {
                const rect = node.getBoundingClientRect();
                return { tag: node.tagName.toLowerCase(), w: Math.round(rect.width), h: Math.round(rect.height) };
            });
        })()
    `);
    console.log('GEOMETRY ' + JSON.stringify(geometry));

    app.exit(0);
}

app.on('window-all-closed', () => { /* 由脚本控制 */ });

main();