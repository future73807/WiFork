// smoke.js - 冒烟测试：不需要 Electron，直接验证桥与核心模块
// 覆盖权限查询、网卡枚举、规则展开、备份列表

const path = require('path');
const assert = require('assert');

// 桥模块不依赖 electron，但 store 依赖，这里直接使用桥与规则模块
const bridge = require('../src/main/bridge');
const rules = require('../src/main/rules');

const results = [];

function record(name, ok, detail) {
    results.push({ name, ok, detail });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
}

async function checkAdmin() {
    try {
        const data = await bridge.invoke('is-admin');
        const ok = typeof data.admin === 'boolean';
        record('is-admin 返回布尔值', ok, `admin=${data.admin}`);
    }
    catch (e) {
        record('is-admin 返回布尔值', false, e.message);
    }
}

async function checkAdapters() {
    try {
        const adapters = await bridge.invoke('list-adapters');
        const ok = Array.isArray(adapters) && adapters.length > 0
            && adapters.every((item) => typeof item.index === 'number' && typeof item.name === 'string' && typeof item.kind === 'string');

        const kinds = {};
        for (const adapter of adapters) {
            kinds[adapter.kind] = (kinds[adapter.kind] || 0) + 1;
        }
        record('list-adapters 返回网卡数组', ok, `共 ${adapters.length} 张：${JSON.stringify(kinds)}`);

        const usable = adapters.filter((item) => item.usable);
        record('至少一张网卡可作为分流目标', usable.length > 0, usable.map((item) => item.name).join(', ') || '无');

        const hasGateway = adapters.some((item) => item.gateways && item.gateways.length > 0);
        record('能读到网关信息', hasGateway, '');
    }
    catch (e) {
        record('list-adapters 返回网卡数组', false, e.message);
        record('至少一张网卡可作为分流目标', false, '上游失败');
        record('能读到网关信息', false, '上游失败');
    }
}

async function checkRoutes() {
    try {
        const routes = await bridge.invoke('list-routes');
        const ok = Array.isArray(routes) && routes.length > 0;
        record('list-routes 返回路由表', ok, `${routes.length} 条`);
    }
    catch (e) {
        record('list-routes 返回路由表', false, e.message);
    }
}

async function checkBackups() {
    try {
        const backups = await bridge.invoke('list-backups');
        record('list-backups 返回数组', Array.isArray(backups), `${backups.length} 个备份`);
    }
    catch (e) {
        record('list-backups 返回数组', false, e.message);
    }
}

function checkRuleExpansion() {
    return (async () => {
        const ipRule = { enabled: true, type: 'ip', targets: ['203.0.113.10', '203.0.113.11:8080'], adapterIndex: 1, metric: 1 };
        const ipResult = await rules.expandRule(ipRule);
        const ipOk = ipResult.length === 2
            && ipResult.some((item) => item.prefix === '203.0.113.10/32')
            && ipResult.some((item) => item.prefix === '203.0.113.11/32' && item.port === 8080);
        record('ip 目标展开为 /32 并识别端口', ipOk, JSON.stringify(ipResult));

        const cidrRule = { enabled: true, type: 'cidr', targets: ['198.51.100.0/24'], adapterIndex: 1 };
        const cidrResult = await rules.expandRule(cidrRule);
        record('cidr 目标原样保留', cidrResult.length === 1 && cidrResult[0].prefix === '198.51.100.0/24', JSON.stringify(cidrResult));

        const badRule = { name: 'x', targets: ['not-an-address'], type: 'ip', adapterIndex: 1 };
        const problems = rules.validateRule(badRule, []);
        record('非法目标被拒绝', problems.length > 0, problems.join('; '));
    })();
}

async function main() {
    console.log('--- WiFork 冒烟测试 ---');

    await checkAdmin();
    await checkAdapters();
    await checkRoutes();
    await checkBackups();
    await checkRuleExpansion();

    const failed = results.filter((item) => !item.ok);
    if (failed.length > 0) {
        console.error(`\n冒烟测试失败：${failed.length} 项`);
        process.exit(1);
    }
    console.log(`\n冒烟测试通过：${results.length} 项`);
}

main().catch((e) => {
    console.error('冒烟测试异常：', e);
    process.exit(1);
});
