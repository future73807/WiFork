// e2e.js - 端到端流程验证：规则 -> 开启 -> 校验 -> 关闭 -> 校验零残留
// 使用真实系统路由表，但目标使用文档保留地址 203.0.113.0/24，不碰任何业务流量
// 结束时必须保证路由表无残留，否则判失败

const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const { spawnSync } = require('child_process');

const TEST_PREFIX = '203.0.113.77';
const TEST_CONFIG_DIR = path.join(os.tmpdir(), 'wifork-e2e');
// 与应用 userData 保持一致
const DATA_DIR = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'wifork');

let failures = 0;

function step(name, ok, detail) {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
    if (!ok) { failures += 1; }
}

/* ---------------------------------------------------------------- 桥直调 */

function callBridge(action, payload) {
    const resultFile = path.join(TEST_CONFIG_DIR, `bridge-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`);
    const args = [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-File', path.join(ROOT, 'src', 'bridge', 'WiForkBridge.ps1'),
        '-Action', action,
        '-ResultFile', resultFile,
        // 与应用保持一致，备份写到 userData 而不是程序目录
        '-DataDir', DATA_DIR
    ];

    if (payload) {
        args.push('-Payload', Buffer.from(JSON.stringify(payload), 'utf8').toString('base64'));
    }

    const run = spawnSync('powershell.exe', args, { encoding: 'utf8', windowsHide: true });

    let raw = '';
    try {
        raw = fs.readFileSync(resultFile, 'utf8');
        fs.unlinkSync(resultFile);
    }
    catch (e) {
        throw new Error(`桥未产生结果：${action} ${run.stderr || ''}`);
    }

    const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
    if (parsed.ok !== true) {
        throw new Error(`${action} 失败：${parsed.error}`);
    }
    return parsed.data;
}

function getTestRoutes() {
    const all = callBridge('list-routes');
    return all.filter((item) => String(item.destinationPrefix).startsWith(TEST_PREFIX));
}

/* ---------------------------------------------------------------- 流程 */

async function main() {
    fs.mkdirSync(TEST_CONFIG_DIR, { recursive: true });

    console.log('--- WiFork 端到端验证 ---');

    // 0. 起点必须干净
    const before = getTestRoutes();
    step('起点无测试路由', before.length === 0, `${before.length} 条`);

    // 1. 找一张可用网卡
    const adapters = callBridge('list-adapters');
    const target = adapters.find((item) => item.usable && item.category === 'physical');
    if (!target) {
        step('找到可用目标网卡', false, '没有已连接的物理网卡');
        return finish();
    }
    step('找到可用目标网卡', true, `${target.name} idx=${target.index} gw=${target.gateways[0] || 'On-link'}`);

    // 2. 备份
    const backup = callBridge('backup', { reason: 'manual' });
    step('创建路由备份', Boolean(backup.file) && backup.count > 0, `${backup.file} ${backup.count} 条`);

    // 3. 加路由（文档保留地址，不影响任何真实流量）
    const addResult = callBridge('add-routes', {
        force: true,
        routes: [{ prefix: `${TEST_PREFIX}/32`, interfaceIndex: target.index, nextHop: target.gateways[0] || '', metric: 1 }]
    });
    step('添加测试路由', addResult.added.length === 1, JSON.stringify(addResult.added));

    // 4. 确认路由确实存在且指向目标网卡
    const after = getTestRoutes();
    const created = after.find((item) => item.interfaceIndex === target.index);
    step('路由已写入且指向目标网卡', Boolean(created), `共 ${after.length} 条`);

    // 5. 重复添加应跳过而不是报错
    const again = callBridge('add-routes', {
        force: true,
        routes: [{ prefix: `${TEST_PREFIX}/32`, interfaceIndex: target.index, nextHop: target.gateways[0] || '', metric: 1 }]
    });
    step('重复添加被跳过', again.added.length === 0 && again.skipped.length === 1, JSON.stringify(again.skipped));

    // 6. 备份列表能读到刚才的备份
    const backups = callBridge('list-backups');
    step('备份列表可读', backups.some((item) => item.file === backup.file), `${backups.length} 个`);

    // 7. 删除
    const removeResult = callBridge('remove-routes', {
        routes: [{ prefix: `${TEST_PREFIX}/32`, interfaceIndex: target.index }]
    });
    step('删除测试路由', removeResult.removed.length === 1, JSON.stringify(removeResult.removed));

    // 8. 关键：必须零残留
    const final = getTestRoutes();
    step('删除后零残留', final.length === 0, `${final.length} 条`);

    return finish();
}

function finish() {
    // 兜底：无论如何都把测试路由清一遍
    try {
        const leftovers = getTestRoutes();
        if (leftovers.length > 0) {
            callBridge('remove-routes', {
                routes: leftovers.map((item) => ({
                    prefix: item.destinationPrefix,
                    interfaceIndex: item.interfaceIndex
                }))
            });
            const recheck = getTestRoutes();
            step('兜底清理生效', recheck.length === 0, `清理前 ${leftovers.length} 条`);
        }
    }
    catch (e) {
        step('兜底清理生效', false, e.message);
    }

    if (failures > 0) {
        console.error(`\n端到端验证失败：${failures} 项`);
        process.exit(1);
    }
    console.log('\n端到端验证通过，路由表已恢复干净');
    process.exit(0);
}

main().catch((e) => {
    console.error('端到端验证异常：', e.message);
    finish();
});
