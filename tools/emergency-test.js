// emergency-test.js - 急救功能演练
// 流程：备份 -> 加两条测试路由 -> 急救 -> 校验路由被删且备份被还原

const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TEST_A = '203.0.113.91';
const TEST_B = '203.0.113.92';
// 与应用 userData 保持一致
const DATA_DIR = path.join(process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming'), 'wifork');

let failures = 0;

function check(name, ok, detail) {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
    if (!ok) { failures += 1; }
}

function callBridge(action, payload) {
    const resultFile = path.join(ROOT, 'logs', `em-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.json`);
    const args = [
        '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
        '-File', path.join(ROOT, 'src', 'bridge', 'WiForkBridge.ps1'),
        '-Action', action, '-ResultFile', resultFile,
        '-DataDir', DATA_DIR
    ];
    if (payload) {
        args.push('-Payload', Buffer.from(JSON.stringify(payload), 'utf8').toString('base64'));
    }
    spawnSync('powershell.exe', args, { encoding: 'utf8', windowsHide: true });
    try {
        const raw = fs.readFileSync(resultFile, 'utf8');
        fs.unlinkSync(resultFile);
        const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
        if (parsed.ok !== true) { throw new Error(parsed.error); }
        return parsed.data;
    }
    catch (e) {
        throw new Error(`${action}: ${e.message}`);
    }
}

function routesFor(ip) {
    return callBridge('list-routes').filter((item) => String(item.destinationPrefix).startsWith(ip));
}

// 复刻 split.emergencyReset 的编排，验证桥这一层能支撑急救
function emergency(adapterIndex, reasonFile) {
    const steps = [];

    const leftoversA = routesFor(TEST_A);
    const leftoversB = routesFor(TEST_B);
    const all = leftoversA.concat(leftoversB);

    if (all.length > 0) {
        const removed = callBridge('remove-routes', {
            routes: all.map((item) => ({ prefix: item.destinationPrefix, interfaceIndex: item.interfaceIndex }))
        });
        steps.push({ step: 'remove', ok: true, count: removed.removed.length });
    }

    const restored = callBridge('restore-backup', { file: reasonFile });
    steps.push({ step: 'restore', ok: true, count: restored.restored.length });

    return steps;
}

function main() {
    console.log('--- 急救功能演练 ---');

    const adapters = callBridge('list-adapters');
    const target = adapters.find((item) => item.usable && item.isPhysical);
    if (!target) {
        check('找到目标网卡', false, '无可用物理网卡');
        process.exit(1);
    }
    check('找到目标网卡', true, `${target.name} idx=${target.index}`);

    // 起点干净
    check('起点无测试路由', routesFor(TEST_A).length === 0 && routesFor(TEST_B).length === 0, '');

    // 1. 备份（模拟开启前的快照）
    const backup = callBridge('backup', { reason: 'start' });
    check('创建开启前备份', Boolean(backup.file), `${backup.file} ${backup.count} 条`);

    // 2. 加两条测试路由
    const added = callBridge('add-routes', {
        force: true,
        routes: [
            { prefix: `${TEST_A}/32`, interfaceIndex: target.index, nextHop: target.gateways[0] || '', metric: 1 },
            { prefix: `${TEST_B}/32`, interfaceIndex: target.index, nextHop: target.gateways[0] || '', metric: 1 }
        ]
    });
    check('添加两条测试路由', added.added.length === 2, String(added.added.length));
    check('路由确已生效', routesFor(TEST_A).length === 1 && routesFor(TEST_B).length === 1, '');

    // 3. 备份列表应能看到快照
    const backups = callBridge('list-backups');
    const found = backups.find((item) => item.file === backup.file);
    check('备份列表可查到快照', Boolean(found), `${backups.length} 个备份`);

    // 4. 执行急救
    const steps = emergency(target.index, backup.file);
    check('急救执行完成', steps.length >= 1, JSON.stringify(steps));

    // 5. 关键校验
    check('急救后测试路由已清除', routesFor(TEST_A).length === 0 && routesFor(TEST_B).length === 0, '');

    // 6. 恢复备份不应破坏现有路由
    const routesAfter = callBridge('list-routes');
    check('恢复后路由表规模正常', routesAfter.length > 100, `${routesAfter.length} 条`);

    console.log(failures === 0 ? '\n急救功能演练通过' : `\n急救功能演练失败：${failures} 项`);
    process.exit(failures === 0 ? 0 : 1);
}

try {
    main();
}
catch (e) {
    console.error('演练异常：', e.message);
    // 兜底清理
    try {
        const all = routesFor(TEST_A).concat(routesFor(TEST_B));
        if (all.length > 0) {
            callBridge('remove-routes', {
                routes: all.map((item) => ({ prefix: item.destinationPrefix, interfaceIndex: item.interfaceIndex }))
            });
        }
    }
    catch (ignored) { /* 尽力而为 */ }
    process.exit(1);
}
