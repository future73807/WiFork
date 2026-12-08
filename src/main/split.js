// split.js - 分流开关的核心编排：备份、加路由、删路由、急救
// 所有网络操作都经 bridge，本模块只负责流程与状态

const bridge = require('./bridge');
const store = require('./store');
const rules = require('./rules');

// 统一错误对象，便于 IPC 层区分
function makeError(message, code) {
    const err = new Error(message);
    err.code = code || 'SPLIT_ERROR';
    return err;
}

// 建立路由 -> 网卡的对应，补全空网关
function fillNextHop(items, adapters) {
    return items.map((item) => {
        const adapter = adapters.find((a) => a.index === item.adapterIndex);
        const nextHop = item.nextHop || (adapter && adapter.gateways && adapter.gateways[0]) || '';
        return Object.assign({}, item, {
            nextHop,
            adapterName: adapter ? adapter.name : item.adapterName
        });
    });
}

// 备份路由快照，返回备份文件名
async function createBackup(reason) {
    const data = await bridge.invoke('backup', { reason });
    store.appendLog(`备份路由表：${data.file}（${data.count} 条，原因 ${reason}）`);
    return data;
}

async function listBackups() {
    return bridge.invoke('list-backups');
}

async function start(options) {
    const opts = options || {};
    const admin = await ensureAdmin();

    const config = store.loadConfig();
    const state = store.loadState();

    if (state.active) {
        throw makeError('分流已处于开启状态，请先关闭', 'ALREADY_ACTIVE');
    }

    const adapters = await bridge.invoke('list-adapters');
    const enabledRules = config.rules.filter((rule) => rule.enabled);

    if (enabledRules.length === 0) {
        throw makeError('没有启用的规则，无法开启', 'NO_RULES');
    }

    // 逐条校验，全部通过才动手，避免加到一半失败
    const problems = [];
    for (const rule of enabledRules) {
        const issues = rules.validateRule(rule, adapters);
        if (issues.length > 0) {
            problems.push(`${rule.name}：${issues.join('；')}`);
        }
    }
    if (problems.length > 0) {
        throw makeError(problems.join('\n'), 'INVALID_RULES');
    }

    const expanded = await rules.expandRules(enabledRules);

    if (expanded.length === 0) {
        throw makeError('规则未能解析出任何目标地址（域名可能解析失败）', 'NOTHING_TO_APPLY');
    }

    const withHop = fillNextHop(expanded, adapters);

    // 开启前备份，急救时用它还原
    let backup = null;
    if (config.settings.backupBeforeChange !== false) {
        backup = await createBackup('start');
    }

    const payload = {
        force: true,
        routes: withHop.map((item) => ({
            prefix: item.prefix,
            interfaceIndex: item.adapterIndex,
            nextHop: item.nextHop,
            metric: item.metric
        }))
    };

    const result = await bridge.invoke('add-routes', payload);

    // 只记录真正成功或已存在的条目，删的时候按这个清单精确删除
    const applied = [];
    for (const item of result.added) {
        applied.push({ prefix: item.prefix, interfaceIndex: item.interfaceIndex });
    }
    for (const item of result.skipped) {
        applied.push({ prefix: item.prefix, interfaceIndex: item.interfaceIndex });
    }

    if (applied.length === 0) {
        throw makeError(
            result.failed.length > 0
                ? `全部添加失败：${result.failed.map((f) => `${f.prefix} ${f.error}`).join('；')}`
                : '没有任何路由被添加',
            'ADD_FAILED'
        );
    }

    store.saveState({
        active: true,
        routes: applied,
        startedAt: new Date().toISOString(),
        backupFile: backup ? backup.file : null
    });

    store.appendLog(`开启分流：新增 ${result.added.length}，跳过 ${result.skipped.length}，失败 ${result.failed.length}`);

    return {
        admin,
        backup: backup ? backup.file : null,
        added: result.added,
        skipped: result.skipped,
        failed: result.failed,
        applied: withHop
    };
}

async function stop() {
    const config = store.loadConfig();
    const state = store.loadState();

    if (!state.active && state.routes.length === 0) {
        return { removed: [], failed: [], backup: null, alreadyOff: true };
    }

    let backup = null;
    if (config.settings.backupBeforeChange !== false) {
        try {
            backup = await createBackup('stop');
        } catch (e) {
            store.appendLog(`关闭前备份失败：${e.message}`);
        }
    }

    // 优先按开启时记录的清单删除，避免 DNS 变化后删不掉
    const targets = state.routes.slice();
    const keys = new Set(targets.map((item) => `${item.prefix}|${item.interfaceIndex}`));

    // 再用当前配置兜底补齐，处理历史遗留
    try {
        const adapters = await bridge.invoke('list-adapters');
        const expanded = await rules.expandRules(config.rules.filter((rule) => rule.enabled));
        for (const item of expanded) {
            const key = `${item.prefix}|${item.adapterIndex}`;
            if (keys.has(key)) { continue; }
            keys.add(key);
            targets.push({ prefix: item.prefix, interfaceIndex: item.adapterIndex });
        }
        if (adapters.length === 0) {
            store.appendLog('关闭时网卡列表为空，仅按记录清单删除');
        }
    } catch (e) {
        store.appendLog(`关闭时重新解析规则失败，仅按记录清单删除：${e.message}`);
    }

    let result = { removed: [], failed: [] };
    if (targets.length > 0) {
        result = await bridge.invoke('remove-routes', { routes: targets });
    }

    store.clearState();
    store.appendLog(`关闭分流：删除 ${result.removed.length}，失败 ${result.failed.length}`);

    return {
        removed: result.removed,
        failed: result.failed,
        backup: backup ? backup.file : null
    };
}

// 急救：不备份，先删干净再恢复最近一次开启前快照
async function emergencyReset() {
    const state = store.loadState();
    const config = store.loadConfig();
    const steps = [];

    let removed = [];
    if (state.routes.length > 0) {
        try {
            const result = await bridge.invoke('remove-routes', { routes: state.routes });
            removed = result.removed;
            steps.push({ step: 'remove', ok: true, count: result.removed.length });
        } catch (e) {
            steps.push({ step: 'remove', ok: false, error: e.message });
        }
    }
    else {
        steps.push({ step: 'remove', ok: true, count: 0 });
    }

    // 兜底：再按当前配置删一遍，防止 state 丢失
    try {
        const expanded = await rules.expandRules(config.rules.filter((rule) => rule.enabled));
        if (expanded.length > 0) {
            const extra = await bridge.invoke('remove-routes', {
                routes: expanded.map((item) => ({ prefix: item.prefix, interfaceIndex: item.adapterIndex }))
            });
            steps.push({ step: 'remove-config', ok: true, count: extra.removed.length });
        }
    } catch (e) {
        steps.push({ step: 'remove-config', ok: false, error: e.message });
    }

    // 挑选最近一次 start 备份，没有则退回最近一次任意备份
    let restoredFrom = null;
    try {
        const backups = await bridge.invoke('list-backups');
        let candidate = backups.find((item) => item.reason === 'start');
        if (!candidate && backups.length > 0) { candidate = backups[0]; }

        if (candidate) {
            const result = await bridge.invoke('restore-backup', { file: candidate.file });
            restoredFrom = candidate.file;
            steps.push({ step: 'restore', ok: true, file: candidate.file, count: result.restored.length, failed: result.failed.length });
        }
        else {
            steps.push({ step: 'restore', ok: true, skipped: true });
        }
    } catch (e) {
        steps.push({ step: 'restore', ok: false, error: e.message });
    }

    store.clearState();
    store.appendLog(`急救完成：删除 ${removed.length} 条，恢复自 ${restoredFrom || '无备份'}`);

    return {
        removed,
        restoredFrom,
        steps
    };
}

async function status() {
    const state = store.loadState();
    const config = store.loadConfig();

    return {
        active: state.active,
        startedAt: state.startedAt,
        backupFile: state.backupFile,
        routes: state.routes,
        enabledRules: config.rules.filter((rule) => rule.enabled).length,
        totalRules: config.rules.length
    };
}

async function ensureAdmin() {
    const data = await bridge.invoke('is-admin');
    if (!data.admin) {
        throw makeError('需要管理员权限，请以管理员身份重新启动程序', 'NOT_ADMIN');
    }
    return true;
}

module.exports = {
    start,
    stop,
    status,
    emergencyReset,
    listBackups,
    createBackup,
    ensureAdmin
};
