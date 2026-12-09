// preflight.js - 结构性门禁：入口、通道一致性、桥动作、渲染资源
// 比 lint 更关注"各部分能否真的接上"

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const errors = [];

function fail(message) {
    errors.push(message);
}

function readText(relative) {
    const full = path.join(ROOT, relative);
    if (!fs.existsSync(full)) {
        fail(`缺少文件：${relative}`);
        return '';
    }
    return fs.readFileSync(full, 'utf8');
}

/* ---------------- 入口 ---------------- */

function checkEntry() {
    const pkg = JSON.parse(readText('package.json'));
    if (!pkg.main) {
        fail('package.json 缺少 main 字段');
        return;
    }
    if (!fs.existsSync(path.join(ROOT, pkg.main))) {
        fail(`package.json 的 main 指向不存在的文件：${pkg.main}`);
    }

    if (!pkg.devDependencies || !pkg.devDependencies.electron) {
        fail('package.json 未声明 electron 依赖');
    }

    for (const script of ['start', 'lint', 'preflight']) {
        if (!pkg.scripts || !pkg.scripts[script]) {
            fail(`package.json 缺少 npm script：${script}`);
        }
    }
}

/* ---------------- 通道一致性 ---------------- */

function extractChannels() {
    const text = readText('src/shared/protocol.js');
    const match = /const CHANNELS = \{([\s\S]*?)\};/.exec(text);
    if (!match) {
        fail('src/shared/protocol.js 中找不到 CHANNELS 定义');
        return { keys: [], values: [] };
    }

    const keys = [];
    const values = [];
    for (const line of match[1].split(/\r?\n/)) {
        const item = /^\s*([A-Z0-9_]+)\s*:\s*'([^']+)'/.exec(line);
        if (!item) { continue; }
        keys.push(item[1]);
        values.push(item[2]);
    }

    if (keys.length === 0) {
        fail('CHANNELS 中没有任何通道');
    }
    return { keys, values };
}

function checkChannelUsage() {
    const { keys, values } = extractChannels();
    const preload = readText('src/preload.js');
    const preloadTray = readText('src/preload-tray.js');
    const ipc = readText('src/main/ipc.js');
    const app = readText('src/renderer/app.js');

    // 主窗口与托盘菜单各自有一份 preload，通道可分布在两边
    const preloads = `${preload}\n${preloadTray}`;

    // preload 必须引用通道常量，而不是硬编码字符串
    for (const key of keys) {
        if (!preloads.includes(`CHANNELS.${key}`)) {
            fail(`preload 未使用通道 ${key}`);
        }
    }

    // 主进程必须为每个 invoke 通道注册处理器
    const invokeKeys = keys.filter((key) => key !== 'STATE_CHANGED' && key !== 'TRAY_MENU_STATE');
    for (const key of invokeKeys) {
        if (!ipc.includes(`CHANNELS.${key}`)) {
            fail(`ipc.js 未注册通道 ${key}`);
        }
    }

    // 渲染进程不得硬编码主进程通道名
    for (const value of values) {
        if (value === 'theme:system' || value === 'tray:result') { continue; }
        if (app.includes(`'${value}'`) || app.includes(`"${value}"`)) {
            fail(`app.js 硬编码了 IPC 通道名：${value}，应通过 preload 暴露的方法`);
        }
    }
}

/* ---------------- 桥动作 ---------------- */

function checkBridge() {
    const bridgePath = 'bridge/WiForkBridge.ps1';
    const text = readText(bridgePath);

    const required = [
        'is-admin',
        'list-adapters',
        'list-routes',
        'add-routes',
        'remove-routes',
        'backup',
        'list-backups',
        'restore-backup',
        'probe'
    ];

    for (const action of required) {
        if (!text.includes(`'${action}'`)) {
            fail(`桥未实现动作：${action}`);
        }
    }

    // 桥必须带 BOM，否则 PS 5.1 读中文会失败
    const buffer = fs.readFileSync(path.join(ROOT, bridgePath));
    const hasBom = buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF;
    if (!hasBom) {
        fail('bridge/WiForkBridge.ps1 缺少 UTF-8 BOM');
    }

    // 桥不应把结果写到 stdout 之外的地方作为唯一通路
    if (!text.includes('ResultFile')) {
        fail('桥未支持 -ResultFile，主进程可能拿不到结果');
    }
}

/* ---------------- 渲染资源 ---------------- */

function checkRenderer() {
    const html = readText('src/renderer/index.html');
    const css = readText('src/renderer/styles.css');
    const preload = readText('src/preload.js');

    const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
    for (const src of scripts) {
        const full = path.join(ROOT, 'src/renderer', src);
        if (!fs.existsSync(full)) {
            fail(`index.html 引用了不存在的脚本：${src}`);
        }
    }

    const styles = [...html.matchAll(/<link[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    for (const href of styles) {
        const full = path.join(ROOT, 'src/renderer', href);
        if (!fs.existsSync(full)) {
            fail(`index.html 引用了不存在的样式：${href}`);
        }
    }

    // 安全检查
    if (!preload.includes('contextBridge.exposeInMainWorld')) {
        fail('preload.js 未通过 contextBridge 暴露 API');
    }
    if (!preload.includes('contextIsolation')) {
        // 该开关在主进程设置，这里只确认 preload 不直接导出 ipcRenderer
        if (/exposeInMainWorld\([^)]*ipcRenderer/.test(preload)) {
            fail('preload.js 直接暴露了 ipcRenderer，存在安全风险');
        }
    }

    // 托盘菜单浮层的独立 preload 同样受约束
    const preloadTray = readText('src/preload-tray.js');
    if (!preloadTray.includes('contextBridge.exposeInMainWorld')) {
        fail('preload-tray.js 未通过 contextBridge 暴露 API');
    }
    if (/exposeInMainWorld\([^)]*ipcRenderer/.test(preloadTray)) {
        fail('preload-tray.js 直接暴露了 ipcRenderer，存在安全风险');
    }

    // 托盘菜单浮层的页面资源必须齐备，否则菜单白屏
    for (const item of ['tray-menu.html', 'tray-menu.css', 'tray-menu.js']) {
        const full = path.join(ROOT, 'src/renderer', item);
        if (!fs.existsSync(full)) {
            fail(`托盘菜单缺少资源：${item}`);
        }
    }

    const mainWindow = readText('src/main/window.js');
    if (!mainWindow.includes('contextIsolation: true')) {
        fail('window.js 未开启 contextIsolation');
    }
    if (/nodeIntegration:\s*true/.test(mainWindow)) {
        fail('window.js 开启了 nodeIntegration，存在安全风险');
    }

    // 界面要素检查：控件由 Fluent 提供，这里只校验布局与主题令牌
    if (!html.includes('styles.css')) {
        fail('index.html 未引入 styles.css');
    }
    const styleTokens = ['--tint', '--layer', '--accent', 'card', 'rule-row', 'adapter-grid', 'toast', 'dialog', 'disclosure'];
    for (const token of styleTokens) {
        if (!css.includes(token)) {
            fail(`styles.css 缺少布局要素：${token}`);
        }
    }

    // Fluent 组件必须可用：打包产物存在且被页面引用
    const fluentEntry = path.join(ROOT, 'src/renderer/components/ui.js');
    if (!fs.existsSync(fluentEntry)) {
        fail('缺少 src/renderer/components/ui.js（Fluent 组件封装）');
    }
    else {
        const uiText = fs.readFileSync(fluentEntry, 'utf8');
        if (!uiText.includes("../vendor/fluent.js")) {
            fail('ui.js 未引入打包后的 Fluent 组件');
        }
        // 按钮、开关、输入框使用 Fluent 组件；下拉、多行文本使用原生元素（Fluent 下拉在当前版本不可用）
        for (const tag of ['fluent-button', 'fluent-switch', 'fluent-text-input']) {
            if (!uiText.includes(`'${tag}'`)) {
                fail(`ui.js 未封装 Fluent 组件：${tag}`);
            }
        }
        for (const cls of ['native-select', 'native-textarea']) {
            if (!uiText.includes(cls)) {
                fail(`ui.js 缺少原生控件样式类：${cls}`);
            }
        }
    }

    const vendorFile = path.join(ROOT, 'src/renderer/vendor/fluent.js');
    if (!fs.existsSync(vendorFile)) {
        fail('缺少 src/renderer/vendor/fluent.js，请先执行 npm run build:vendor');
    }
    else if (fs.statSync(vendorFile).size < 100000) {
        fail('vendor/fluent.js 体积异常，可能打包失败');
    }

    // 图标：必须是官方 Fluent System Icons 生成的模块
    const iconFile = path.join(ROOT, 'src/renderer/components/icons.js');
    if (!fs.existsSync(iconFile)) {
        fail('缺少 src/renderer/components/icons.js，请先执行 npm run build:icons');
    }
    else {
        const iconText = fs.readFileSync(iconFile, 'utf8');
        if (!iconText.includes('Fluent System Icons')) {
            fail('icons.js 不是由 tools/build-icons.js 生成');
        }
        // 页面实际用到的图标都要在模块里
        const requiredIcons = ['shield', 'wifi', 'plug', 'network', 'flash', 'save', 'dismiss', 'checkmark', 'warning', 'info', 'play', 'stop', 'add', 'delete', 'edit', 'folder', 'refresh', 'settings', 'routing', 'branch', 'globe', 'bluetooth'];
        for (const name of requiredIcons) {
            if (!iconText.includes(`${name}: {`)) {
                fail(`icons.js 缺少图标：${name}`);
            }
        }
    }

    // 页面结构：四个页面
    for (const page of ['home', 'rules', 'backups', 'about']) {
        if (!html.includes(`id="page-${page}"`)) {
            fail(`index.html 缺少页面容器：page-${page}`);
        }
    }
    for (const fn of ['renderHome', 'renderRules', 'renderBackups', 'renderAbout']) {
        if (!html.includes('app.js') || !fs.readFileSync(path.join(ROOT, 'src/renderer/app.js'), 'utf8').includes(fn)) {
            fail(`app.js 未使用页面渲染函数：${fn}`);
        }
    }

    // 渲染进程不得 require 主进程模块
    const rendererFiles = [];
    (function walk(dir) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) { walk(full); }
            else if (/\.js$/.test(entry.name)) { rendererFiles.push(full); }
        }
    })(path.join(ROOT, 'src/renderer'));

    for (const file of rendererFiles) {
        const text = fs.readFileSync(file, 'utf8');
        if (/require\(['"]\.\.?\/(main|shared)\//.test(text)) {
            fail(`渲染进程不得 require 主进程模块：${path.relative(ROOT, file)}`);
        }
        if (/require\(['"]electron['"]\)/.test(text)) {
            fail(`渲染进程不得直接 require electron：${path.relative(ROOT, file)}`);
        }
    }
}

/* ---------------- 主进程一致性 ---------------- */

function checkMainProcess() {
    const main = readText('src/main/main.js');
    const files = ['window', 'tray', 'ipc', 'store', 'bridge', 'split'];

    for (const name of files) {
        if (!fs.existsSync(path.join(ROOT, 'src/main', `${name}.js`))) {
            fail(`缺少主进程模块：src/main/${name}.js`);
        }
    }

    if (!main.includes('requestSingleInstanceLock')) {
        fail('main.js 未处理单实例');
    }
    if (!main.includes('before-quit')) {
        fail('main.js 未在退出前清理路由');
    }
}

/* ---------------- 运行 ---------------- */

checkEntry();
checkChannelUsage();
checkBridge();
checkRenderer();
checkMainProcess();

if (errors.length > 0) {
    console.error(`preflight 失败，共 ${errors.length} 个问题：`);
    for (const item of errors) { console.error(`  ${item}`); }
    process.exit(1);
}

console.log('preflight 通过：入口、通道、桥、渲染、主进程检查完成');
