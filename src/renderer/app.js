// app.js - 渲染进程主逻辑：路由切换、状态加载、动作编排
// 所有系统操作都通过 window.wifork（preload 暴露的白名单 API）

import {
    api, el, showInfo, confirmDialog, initDialog, formatTime
} from './components/dom.js';
import { renderOverview } from './components/overview.js';
import { renderRules } from './components/rules.js';
import { renderAdapters } from './components/adapters.js';
import { renderBackups } from './components/backups.js';
import { renderSettings } from './components/settings.js';

const APP_VERSION = '0.1.0';

const state = {
    page: 'overview',
    busy: false,
    adapters: [],
    rules: [],
    settings: {},
    status: { active: false, routes: [], enabledRules: 0, totalRules: 0 },
    backups: [],
    isAdmin: false,
    draft: null,
    editingRuleId: null,
    log: []
};

const pageRoots = {
    overview: document.getElementById('overviewRoot'),
    rules: document.getElementById('rulesRoot'),
    adapters: document.getElementById('adaptersRoot'),
    backups: document.getElementById('backupsRoot'),
    settings: document.getElementById('settingsRoot')
};

/* ---------------------------------------------------------------- 数据加载 */

async function loadAdapters() {
    const result = await api.adapters.list();
    if (!result.ok) { throw new Error(result.error); }
    state.adapters = result.data;
    return state.adapters;
}

async function loadRules() {
    const result = await api.rules.get();
    if (!result.ok) { throw new Error(result.error); }
    state.rules = result.data.rules || [];
    state.settings = result.data.settings || {};
    return state.rules;
}

async function loadStatus() {
    const result = await api.split.status();
    if (!result.ok) { throw new Error(result.error); }
    state.status = result.data;
    return state.status;
}

async function loadBackups() {
    const result = await api.backups.list();
    if (!result.ok) { throw new Error(result.error); }
    state.backups = result.data || [];
    return state.backups;
}

async function loadAdmin() {
    const result = await api.app.isAdmin();
    if (!result.ok) { return false; }
    state.isAdmin = result.data.admin === true;
    return state.isAdmin;
}

/* ---------------------------------------------------------------- 顶栏 */

function updateTitlebar() {
    const badge = document.getElementById('adminBadge');
    const badgeText = document.getElementById('adminBadgeText');
    const restartBtn = document.getElementById('btnRestartAdmin');
    const brandSub = document.getElementById('brandSub');

    badge.hidden = false;
    badge.classList.toggle('is-missing', !state.isAdmin);
    badgeText.textContent = state.isAdmin ? '管理员' : '非管理员';
    restartBtn.hidden = state.isAdmin;

    if (state.status.active) {
        brandSub.textContent = `分流已开启 · ${state.status.routes.length} 条路由`;
    }
    else {
        brandSub.textContent = '分流路由';
    }
}

/* ---------------------------------------------------------------- 提示 */

function toastError(err) {
    const message = err && err.message ? err.message : String(err);
    const code = err && err.code ? err.code : '';

    if (code === 'NOT_ADMIN') {
        showInfo('warning', '需要管理员权限', '开启与关闭分流需要写入系统路由表，请点击右上角以管理员身份重启。', { sticky: true });
        return;
    }
    showInfo('error', '操作失败', message, { sticky: true });
}

/* ---------------------------------------------------------------- 页面渲染 */

function rerender() {
    updateTitlebar();

    const common = {
        busy: state.busy
    };

    if (state.page === 'overview') {
        renderOverview(pageRoots.overview, {
            status: state.status,
            adapters: state.adapters
        }, overviewHandlers, common);
    }
    else if (state.page === 'rules') {
        renderRules(pageRoots.rules, {
            rules: state.rules,
            adapters: state.adapters
        }, rulesHandlers, {
            busy: state.busy,
            editing: state.editingRuleId !== null || state.draft !== null,
            draft: state.draft
        });
    }
    else if (state.page === 'adapters') {
        renderAdapters(pageRoots.adapters, {
            adapters: state.adapters,
            rules: state.rules
        }, adaptersHandlers);
    }
    else if (state.page === 'backups') {
        renderBackups(pageRoots.backups, { backups: state.backups }, backupsHandlers, common);
    }
    else if (state.page === 'settings') {
        renderSettings(pageRoots.settings, {
            settings: state.settings,
            isAdmin: state.isAdmin,
            log: state.log,
            meta: api.meta,
            version: APP_VERSION
        }, settingsHandlers, common);
    }
}

// 包装：执行期间置位 busy，结束后重渲染
async function withBusy(fn) {
    if (state.busy) { return; }
    state.busy = true;
    rerender();
    try {
        await fn();
    }
    finally {
        state.busy = false;
        rerender();
    }
}

/* ---------------------------------------------------------------- 概览动作 */

const overviewHandlers = {
    async onStart() {
        await withBusy(async () => {
            try {
                await loadAdapters();
                const result = await api.split.start();
                if (!result.ok) { throw Object.assign(new Error(result.error), { code: result.code }); }

                await loadStatus();
                const data = result.data;
                showInfo('success', '分流已开启', `新增 ${data.added.length} 条路由${data.skipped.length > 0 ? `，跳过 ${data.skipped.length} 条` : ''}${data.backup ? `，备份 ${data.backup}` : ''}`);
                if (data.failed && data.failed.length > 0) {
                    showInfo('warning', '部分路由添加失败', data.failed.map((item) => `${item.prefix}：${item.error}`).join('\n'), { sticky: true });
                }
            }
            catch (err) {
                toastError(err);
            }
        });
    },

    async onStop() {
        await withBusy(async () => {
            try {
                const result = await api.split.stop();
                if (!result.ok) { throw Object.assign(new Error(result.error), { code: result.code }); }

                await loadStatus();
                const data = result.data;
                if (data.alreadyOff) {
                    showInfo('info', '分流已是关闭状态', '没有需要删除的路由');
                }
                else {
                    showInfo('success', '分流已关闭', `删除 ${data.removed.length} 条路由${data.backup ? `，已备份到 ${data.backup}` : ''}`);
                    if (data.failed && data.failed.length > 0) {
                        showInfo('warning', '部分路由删除失败', data.failed.map((item) => `${item.prefix}：${item.error}`).join('\n'), { sticky: true });
                    }
                }
            }
            catch (err) {
                toastError(err);
            }
        });
    },

    async onEmergency() {
        const confirmed = await confirmDialog(
            '急救重置',
            '将立即删除本程序添加的全部路由，然后按最近一次开启前的备份还原路由表。\n\n'
            + '适用于路由异常、网络不通、界面打不开的情况。这个过程不会备份当前路由表。',
            { confirmLabel: '立即执行', danger: true }
        );
        if (!confirmed) { return; }

        await withBusy(async () => {
            try {
                const result = await api.emergency.reset();
                if (!result.ok) { throw Object.assign(new Error(result.error), { code: result.code }); }

                await loadStatus();
                const data = result.data;
                const summary = [
                    `删除 ${data.removed.length} 条路由`,
                    data.restoredFrom ? `已从 ${data.restoredFrom} 还原` : '没有可用备份，仅做了删除'
                ].join('，');

                showInfo('success', '急救完成', summary);

                const failed = (data.steps || []).filter((step) => step.ok !== true);
                if (failed.length > 0) {
                    showInfo('warning', '部分步骤失败', failed.map((step) => `${step.step}：${step.error}`).join('\n'), { sticky: true });
                }
            }
            catch (err) {
                toastError(err);
            }
        });
    }
};

/* ---------------------------------------------------------------- 规则动作 */

function newDraft(overrides) {
    return Object.assign({
        id: '',
        name: '',
        enabled: true,
        type: 'ip',
        targets: [],
        port: 0,
        adapterIndex: 0,
        adapterName: '',
        nextHop: '',
        metric: 1,
        note: ''
    }, overrides || {});
}

async function persistRules(message) {
    const result = await api.rules.save({
        version: 1,
        settings: state.settings,
        rules: state.rules
    });
    if (!result.ok) { throw new Error(result.error); }
    state.rules = result.data.rules;
    state.settings = result.data.settings;
    if (message) { showInfo('success', '已保存', message); }
}

function makeId() {
    return `rule-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

const rulesHandlers = {
    onCreate() {
        state.editingRuleId = null;
        state.draft = newDraft();
        rerender();
    },

    onEdit(rule) {
        state.editingRuleId = rule.id;
        state.draft = Object.assign({}, rule);
        rerender();
    },

    onCancel() {
        state.editingRuleId = null;
        state.draft = null;
        rerender();
    },

    async onSave(payload) {
        try {
            if (state.editingRuleId) {
                const index = state.rules.findIndex((item) => item.id === state.editingRuleId);
                if (index >= 0) {
                    state.rules[index] = Object.assign({}, payload, { id: state.editingRuleId });
                }
                await persistRules('规则已更新');
            }
            else {
                state.rules.push(Object.assign({}, payload, { id: makeId() }));
                await persistRules('规则已新增');
            }

            state.editingRuleId = null;
            state.draft = null;
            await refreshDerived();
            rerender();
        }
        catch (err) {
            toastError(err);
        }
    },

    async onToggle(rule, next) {
        const target = state.rules.find((item) => item.id === rule.id);
        if (!target) { return; }

        target.enabled = next;
        try {
            await persistRules(next ? `已启用 ${target.name}` : `已停用 ${target.name}`);
        }
        catch (err) {
            target.enabled = !next;
            toastError(err);
        }
        await refreshDerived();
        rerender();
    },

    async onDelete(rule) {
        const confirmed = await confirmDialog(
            '删除规则',
            `确定删除「${rule.name}」吗？\n\n如果分流正在运行，受影响的流量在下次开启前不会改变。`,
            { confirmLabel: '删除', danger: true }
        );
        if (!confirmed) { return; }

        state.rules = state.rules.filter((item) => item.id !== rule.id);
        try {
            await persistRules('规则已删除');
        }
        catch (err) {
            toastError(err);
        }
        await refreshDerived();
        rerender();
    }
};

/* ---------------------------------------------------------------- 网卡动作 */

const adaptersHandlers = {
    async onRefresh() {
        await withBusy(async () => {
            try {
                await loadAdapters();
            }
            catch (err) {
                toastError(err);
            }
        });
    },

    onUse(adapter) {
        state.editingRuleId = null;
        state.draft = newDraft({ adapterIndex: adapter.index, adapterName: adapter.name });
        switchPage('rules');
        rerender();
    }
};

/* ---------------------------------------------------------------- 备份动作 */

const backupsHandlers = {
    async onCreate() {
        await withBusy(async () => {
            try {
                const result = await api.backups.create('manual');
                if (!result.ok) { throw new Error(result.error); }
                await loadBackups();
                showInfo('success', '已备份', `${result.data.file}（${result.data.count} 条路由）`);
            }
            catch (err) {
                toastError(err);
            }
        });
    },

    async onRestore(item) {
        const confirmed = await confirmDialog(
            '恢复路由表',
            `将把 ${item.file} 中记录的路由补回系统。\n\n`
            + '只会补充缺失的条目，不会删除现有路由。若怀疑路由已经错乱，请先用概览页的「急救重置」。',
            { confirmLabel: '恢复' }
        );
        if (!confirmed) { return; }

        await withBusy(async () => {
            try {
                const result = await api.backups.restore(item.file);
                if (!result.ok) { throw Object.assign(new Error(result.error), { code: result.code }); }
                await loadBackups();
                showInfo('success', '恢复完成', `补充 ${result.data.restored.length} 条${result.data.failed.length > 0 ? `，失败 ${result.data.failed.length} 条` : ''}`);
            }
            catch (err) {
                toastError(err);
            }
        });
    },

    async onOpenFolder() {
        const result = await api.app.openBackupFolder();
        if (!result.ok) {
            showInfo('error', '无法打开备份目录', result.error || '系统未返回原因', { sticky: true });
        }
    }
};

/* ---------------------------------------------------------------- 设置动作 */

const settingsHandlers = {
    async onChangeSetting(key, value) {
        const next = Object.assign({}, state.settings, { [key]: value });
        try {
            const result = await api.rules.save({
                version: 1,
                settings: next,
                rules: state.rules
            });
            if (!result.ok) { throw new Error(result.error); }
            state.settings = result.data.settings;
            showInfo('success', '设置已保存', '');
            rerender();
        }
        catch (err) {
            toastError(err);
        }
    },

    async onRelaunchAdmin() {
        const confirmed = await confirmDialog(
            '以管理员身份重启',
            '将关闭当前窗口并弹出一个 UAC 提权对话框。请在系统弹窗中点击「是」。',
            { confirmLabel: '重启' }
        );
        if (!confirmed) { return; }
        await api.app.relaunchAsAdmin();
    },

    async onRefreshLog() {
        const result = await api.app.getLog(200);
        if (result.ok) {
            state.log = result.data || [];
            rerender();
        }
    }
};

/* ---------------------------------------------------------------- 导航 */

function switchPage(page) {
    state.page = page;

    for (const navButton of document.querySelectorAll('.nav-item[data-page]')) {
        navButton.classList.toggle('is-active', navButton.dataset.page === page);
    }

    for (const key of Object.keys(pageRoots)) {
        const node = document.getElementById(`page-${key}`);
        if (node) { node.hidden = key !== page; }
    }
}

function initNav() {
    for (const buttonNode of document.querySelectorAll('.nav-item[data-page]')) {
        buttonNode.addEventListener('click', () => {
            switchPage(buttonNode.dataset.page);
            rerender();
        });
    }
}

/* ---------------------------------------------------------------- 标题栏 */

function initTitlebar() {
    document.getElementById('btnMinimize').addEventListener('click', () => api.window.minimize());
    document.getElementById('btnMaximize').addEventListener('click', () => api.window.maximize());
    document.getElementById('btnClose').addEventListener('click', () => api.window.close());
    document.getElementById('btnRestartAdmin').addEventListener('click', () => settingsHandlers.onRelaunchAdmin());
    document.getElementById('btnEmergency').addEventListener('click', () => overviewHandlers.onEmergency());
}

/* ---------------------------------------------------------------- 状态聚合 */

// 概览页与管理页共用的派生数据刷新
async function refreshDerived() {
    await loadStatus();
    await loadAdmin();
}

async function bootstrap() {
    initDialog();
    initNav();
    initTitlebar();

    try {
        await loadAdmin();
        await loadAdapters();
        await loadRules();
        await loadStatus();
        await loadBackups();

        const logResult = await api.app.getLog(80);
        if (logResult.ok) { state.log = logResult.data || []; }
    }
    catch (err) {
        showInfo('error', '初始化失败', err.message, { sticky: true });
    }

    rerender();

    // 托盘操作结果回推，保持界面与真实状态一致
    api.events.onTrayResult(async (payload) => {
        await refreshDerived();
        rerender();

        if (!payload || !payload.ok) {
            if (payload && payload.error) {
                showInfo('error', '托盘操作失败', payload.error, { sticky: true });
            }
            return;
        }

        const labels = { start: '分流已开启', stop: '分流已关闭', emergency: '急救完成' };
        showInfo('success', labels[payload.action] || '操作完成', '');
    });

    window.addEventListener('keydown', (event) => {
        if (event.key === 'F5') {
            event.preventDefault();
            bootstrap();
        }
    });

    // 供自动化验证与调试使用：强制重新拉取全部数据并重绘
    window.wiforkRefresh = async () => {
        await bootstrap();
        return true;
    };
}

bootstrap();
