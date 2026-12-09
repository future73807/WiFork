// shoot-select.js - 截取自绘下拉在设置页的收起态与展开态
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

    for (let i = 0; i < 40; i++) {
        const ready = await win.webContents.executeJavaScript('!!document.querySelector("#homeRoot .status-card")');
        if (ready) { break; }
        await delay(250);
    }

    // 设置页有主题与日志行数两个下拉
    await win.webContents.executeJavaScript('document.querySelector(\'.nav-item[data-page="about"]\').click()');
    await delay(700);
    await shot('about-select-closed');

    const opened = await win.webContents.executeJavaScript(`
        (() => {
            const trigger = document.querySelector('#aboutRoot .select-trigger');
            if (!trigger) { return false; }
            trigger.click();
            return true;
        })()
    `);
    console.log('OPENED  ' + opened);
    await delay(500);
    await shot('about-select-open');

    const state = await win.webContents.executeJavaScript(`
        (() => {
            const popup = document.querySelector('.select-popup:not([hidden])');
            if (!popup) { return { open: false }; }
            const rect = popup.getBoundingClientRect();
            const options = Array.from(popup.querySelectorAll('.select-option')).map((node) => ({
                text: node.textContent,
                selected: node.classList.contains('is-selected')
            }));
            return {
                open: true,
                width: Math.round(rect.width),
                height: Math.round(rect.height),
                radius: getComputedStyle(popup).borderRadius,
                background: getComputedStyle(popup).backgroundColor,
                options
            };
        })()
    `);
    console.log('POPUP ' + JSON.stringify(state));

    app.exit(0);
}

app.on('window-all-closed', () => { /* 由脚本控制 */ });

main();