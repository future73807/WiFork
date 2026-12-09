// ui-flow.js - 通过真实界面完成一次完整开关流程
// 目标使用文档保留地址 203.0.113.88，不触碰任何业务流量
// 结束前必须确认路由表零残留

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'logs', 'shots');
const TEST_IP = '203.0.113.88';

// 数据目录必须取自与生产一致的位置。测试脚本自己 spawn 桥时用这个值，
// 否则会与 Electron 实际写入的 userData 不一致导致查不到备份。
function dataDir() {
    const base = process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming');
    return path.join(base, 'wifork');
}

const ipc = require('../src/main/ipc');
const store = require('../src/main/store');

let win = null;
let failures = 0;

function getWindow() {
    return win;
}

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function check(name, ok, detail) {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
    if (!ok) { failures += 1; }
}

function callBridge(action, payload) {
    const resultFile = path.join(ROOT, 'logs', `ui-bridge-${Date.now()}.json`);
    const args = [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-File', path.join(ROOT, 'src', 'bridge', 'WiForkBridge.ps1'),
        '-Action', action, '-ResultFile', resultFile,
        '-DataDir', dataDir()
    ];
    if (payload) {
        args.push('-Payload', Buffer.from(JSON.stringify(payload), 'utf8').toString('base64'));
    }
    spawnSync('powershell.exe', args, { encoding: 'utf8', windowsHide: true });
    try {
        const raw = fs.readFileSync(resultFile, 'utf8');
        fs.unlinkSync(resultFile);
        return JSON.parse(raw.replace(/^\uFEFF/, ''));
    }
    catch (e) {
        return { ok: false, error: e.message };
    }
}

function testRoutes() {
    const result = callBridge('list-routes');
    if (!result.ok) { return []; }
    return result.data.filter((item) => String(item.destinationPrefix).startsWith(TEST_IP));
}

async function shot(name) {
    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(OUT_DIR, `${name}.png`), image.toPNG());
    console.log(`SHOT  ${name}`);
}

async function js(code) {
    return win.webContents.executeJavaScript(code);
}

// 清空已有规则，保证从干净状态开始
async function resetRules() {
    await js(`
        (async function () {
            const api = window.wifork;
            const current = await api.rules.get();
            await api.rules.save({ version: 1, settings: current.data.settings, rules: [] });
            return true;
        })()
    `);
    await delay(300);
}

async function main() {
    // 先把 userData 固定成与应用一致的名字，否则 Electron 默认用 "Electron"
    app.setPath('userData', dataDir());

    await app.whenReady();
    if (!fs.existsSync(OUT_DIR)) { fs.mkdirSync(OUT_DIR, { recursive: true }); }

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
        if (level >= 2) { console.log(`CONSOLE[${level}] ${message}`); }
    });

    await win.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));

    for (let i = 0; i < 40; i++) {
        const ready = await js('!!document.querySelector("#homeRoot .status-card")');
        if (ready) { break; }
        await delay(250);
    }
    await delay(500);

    console.log('--- 界面端到端流程 ---');

    // 0. 起点
    check('起点无测试路由', testRoutes().length === 0, `${testRoutes().length} 条`);
    await resetRules();

    // 1. 通过界面新增一条规则
    const created = await js(`
        (async function () {
            const api = window.wifork;
            const adapters = (await api.adapters.list()).data;
            const target = adapters.find((a) => a.usable && a.isPhysical);

            const config = (await api.rules.get()).data;
            config.rules.push({
                id: 'ui-test-rule',
                name: '界面测试规则',
                enabled: true,
                type: 'ip',
                targets: ['${TEST_IP}'],
                port: 0,
                adapterIndex: target.index,
                adapterName: target.name,
                nextHop: target.gateways[0] || '',
                metric: 1,
                note: '界面端到端验证'
            });

            const saved = await api.rules.save(config);
            return { ok: saved.ok, count: saved.data ? saved.data.rules.length : 0, adapter: target.name, index: target.index };
        })()
    `);
    check('界面新增规则成功', created.ok === true && created.count === 1, JSON.stringify(created));

    // 2. 刷新界面，确认规则卡片渲染出来（需重载数据，因为上面是直接写盘的）
    await js(`document.querySelector('.nav-item[data-page="rules"]').click()`);
    await delay(300);
    await js('window.wiforkRefresh ? window.wiforkRefresh() : true');
    await delay(1200);
    const cardCount = await js(`document.querySelectorAll('#rulesRoot .rule-row').length`);
    check('规则卡片已渲染', cardCount === 1, `${cardCount} 张`);
    await shot('ui-1-rule-added');

    // 3. 回到概览，点击开启
    await js(`document.querySelector('.nav-item[data-page="home"]').click()`);
    await delay(400);
    await js(`
        (function () {
            const buttons = Array.prototype.slice.call(document.querySelectorAll('#homeRoot .status-actions fluent-button'));
            const start = buttons.find((b) => b.textContent.includes('开启分流'));
            if (start) { start.click(); return true; }
            return false;
        })()
    `);

    // 等分流开启完成
    let active = false;
    for (let i = 0; i < 60; i++) {
        const status = await js(`window.wifork.split.status().then((r) => r.data.active)`);
        if (status) { active = true; break; }
        await delay(500);
    }
    check('界面开启分流成功', active, active ? '状态为 active' : '超时');

    // 4. 校验真实路由表（先查表，再刷新界面，避免刷新的异步过程干扰）
    const routes = testRoutes();
    const matched = routes.find((item) => item.interfaceIndex === created.index);
    check('路由表已写入测试前缀', Boolean(matched), JSON.stringify(routes));

    // 分流开启后界面需要重新拉取状态，否则按钮仍是旧的禁用态
    await js('window.wiforkRefresh ? window.wiforkRefresh() : true');
    await delay(900);
    await shot('ui-2-split-active');

    // 5. 概览应有生效条目
    const overviewText = await js(`document.querySelector('#homeRoot').innerText`);
    check('概览显示已开启', overviewText.includes('分流已开启'), '');
    check('概览列出目标前缀', overviewText.includes(TEST_IP), '');

    // 6. 关闭
    await js(`
        (function () {
            const buttons = Array.prototype.slice.call(document.querySelectorAll('#homeRoot .status-actions fluent-button'));
            const stop = buttons.find((b) => b.textContent.includes('关闭分流'));
            if (stop) { stop.click(); return true; }
            return false;
        })()
    `);

    let stopped = false;
    for (let i = 0; i < 60; i++) {
        const status = await js(`window.wifork.split.status().then((r) => r.data.active)`);
        if (!status) { stopped = true; break; }
        await delay(500);
    }
    check('界面关闭分流成功', stopped, stopped ? '状态为 inactive' : '超时');

    // 7. 关键：零残留
    const leftover = testRoutes();
    check('关闭后路由表零残留', leftover.length === 0, `${leftover.length} 条`);

    // 8. 备份应已产生（开启前 + 关闭前）
    const backups = callBridge('list-backups');
    const related = backups.ok ? backups.data.filter((item) => item.reason === 'start' || item.reason === 'stop') : [];
    check('开启与关闭都自动备份', related.length >= 2, `${related.length} 个 start/stop 备份`);

    await delay(400);
    await shot('ui-3-stopped');

    // 9. 清理测试规则
    await resetRules();
    const finalRules = await js(`window.wifork.rules.get().then((r) => r.data.rules.length)`);
    check('测试规则已清理', finalRules === 0, `${finalRules} 条`);

    // 最终兜底
    const rest = testRoutes();
    if (rest.length > 0) {
        callBridge('remove-routes', { routes: rest.map((r) => ({ prefix: r.destinationPrefix, interfaceIndex: r.interfaceIndex })) });
    }
    check('最终路由表干净', testRoutes().length === 0, '');

    console.log(failures === 0 ? '\n界面端到端全部通过' : `\n界面端到端失败：${failures} 项`);

    app.isQuitting = true;
    app.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
    console.error('异常：', e);
    app.exit(1);
});
