// form-test.js - 验证规则表单能正常填报保存，不出现 trim 报错
const path = require('path');
const fs = require('fs');
const { app, BrowserWindow } = require('electron');

const ROOT = path.resolve(__dirname, '..');
const ipc = require('../src/main/ipc');
const store = require('../src/main/store');

const OUT = path.join(ROOT, 'logs', 'shots');
let win = null;
let failures = 0;

function check(name, ok, detail) {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
    if (!ok) { failures += 1; }
}

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function js(code) {
    return win.webContents.executeJavaScript(code);
}

async function main() {
    app.setPath('userData', path.join(process.env.APPDATA || '', 'wifork'));
    await app.whenReady();
    if (!fs.existsSync(OUT)) { fs.mkdirSync(OUT, { recursive: true }); }

    ipc.register(() => win);

    win = new BrowserWindow({
        width: 1180,
        height: 760,
        show: false,
        frame: false,
        webPreferences: {
            preload: path.join(ROOT, 'src', 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false
        }
    });

    const messages = [];
    win.webContents.on('console-message', (event, level, message) => {
        if (level >= 2) { messages.push(message); }
    });

    await win.loadFile(path.join(ROOT, 'src', 'renderer', 'index.html'));
    for (let i = 0; i < 40; i++) {
        if (await js('!!document.querySelector("#homeRoot .status-card")')) { break; }
        await delay(250);
    }

    // 清空已有规则，从零开始
    await js(`(async () => {
        const api = window.wifork;
        const cur = await api.rules.get();
        await api.rules.save({ version: 1, settings: cur.data.settings, rules: [] });
        return true;
    })()`);
    await delay(300);

    // 进规则页并打开新建表单
    await js(`window.wiforkGo('rules')`);
    await delay(500);
    await js(`(() => {
        const btn = Array.from(document.querySelectorAll('#rulesRoot fluent-button'))
            .find((b) => b.textContent.includes('新增规则'));
        if (btn) { btn.click(); return true; }
        return false;
    })()`);
    await delay(900);

    const formOpened = await js('!!document.querySelector("#dialogBackdrop:not([hidden]) .form-body")');
    check('新建规则弹窗已打开', formOpened);

    // 填报名称与目标，模拟真实输入事件
    const filled = await js(`(() => {
        const body = document.querySelector('.form-body');
        if (!body) { return { ok: false, reason: 'no form body' }; }

        const nameNode = body.querySelector('fluent-text-input');
        if (nameNode) {
            nameNode.value = '测试规则';
            nameNode.dispatchEvent(new Event('input', { bubbles: true }));
        }

        const area = body.querySelector('fluent-textarea');
        if (area) {
            area.value = '198.51.100.20';
            area.dispatchEvent(new Event('input', { bubbles: true }));
        }

        // 自绘下拉：点开第二项（目标网卡）选择第一个可用项
        const triggers = body.querySelectorAll('.select-trigger');
        const adapterTrigger = triggers[1];
        if (adapterTrigger) { adapterTrigger.click(); }

        return { ok: true, triggers: triggers.length };
    })()`);
    check('表单已填报', filled.ok, JSON.stringify(filled));
    await delay(300);

    const picked = await js(`(() => {
        const options = Array.from(document.querySelectorAll('.select-popup:not([hidden]) .select-option'));
        const usable = options.find((node) => node.dataset.value);
        if (!usable) { return { ok: false, count: options.length }; }
        usable.click();
        return { ok: true, value: usable.dataset.value };
    })()`);
    check('网卡下拉已选中', picked.ok, JSON.stringify(picked));
    await delay(200);

    // 点击弹窗里的保存
    await js(`(() => {
        const actions = document.getElementById('dialogActions');
        const btn = Array.from(actions.querySelectorAll('fluent-button'))
            .find((b) => b.textContent.includes('保存'));
        if (btn) { btn.click(); return true; }
        return false;
    })()`);
    await delay(2200);

    const errToasts = await js(`Array.from(document.querySelectorAll('.toast.is-error')).map((n) => n.textContent)`);
    check('保存时无界面错误', errToasts.length === 0, errToasts.join(' | '));

    const saved = await js(`window.wifork.rules.get().then((r) => r.data.rules.length)`);
    check('规则已写入配置', saved === 1, `${saved} 条`);

    const ruleName = await js(`window.wifork.rules.get().then((r) => r.data.rules[0] ? r.data.rules[0].name : '')`);
    check('规则名称保存正确', ruleName === '测试规则', ruleName);

    const ruleTarget = await js(`window.wifork.rules.get().then((r) => r.data.rules[0] ? r.data.rules[0].targets.join(',') : '')`);
    check('目标地址保存正确', ruleTarget === '198.51.100.20', ruleTarget);

    // 清理
    await js(`(async () => {
        const api = window.wifork;
        const cur = await api.rules.get();
        await api.rules.save({ version: 1, settings: cur.data.settings, rules: [] });
        return true;
    })()`);

    console.log(failures === 0 ? '\n表单验证全部通过' : `\n表单验证失败：${failures} 项`);
    if (messages.length > 0) {
        console.log('--- 控制台错误 ---');
        for (const m of messages) { console.log(m); }
    }

    app.isQuitting = true;
    app.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
    console.error(e);
    app.exit(1);
});