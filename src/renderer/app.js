// app.js - 渲染进程主逻辑：页面切换、数据加载、动作编排

import { el, toast, confirmDialog, showDialog, initDialog, applyFluentTheme, icon } from './components/ui.js';
import { renderHome } from './components/home.js';
import { renderRules, renderRuleForm } from './components/rules.js';
import { renderBackups } from './components/backups.js';
import { renderAbout } from './components/about.js';

const APP_VERSION = '0.4.0';

const api = window.wifork;

const state = {
    page: 'home',
    busy: false,
    pending: null,
    loading: false,
    adapters: [],
    rules: [],
    settings: {},
    status: { active: false, routes: [], enabledRules: 0, totalRules: 0 },
    backups: [],
    isAdmin: false,
    log: [],
    logLines: 200,
    editingRuleId: null,
    draft: null
};;

const pageRoots = {
    home: document.getElementById('homeRoot'),
    rules: document.getElementById('rulesRoot'),
    backups: document.getElementById('backupsRoot'),
    about: document.getElementById('aboutRoot')
};

/* ---------------------------------------------------------------- 数据 */

// 并行加载：每个 IPC 都会启动一次 PowerShell，串行的话首屏要等好几秒
async function loadAll() {
    const [adminResult, adapterResult, rulesResult, statusResult, backupResult, logResult] = await Promise.all([
        api.app.isAdmin(),
        api.adapters.list(),
        api.rules.get(),
        api.split.status(),
        api.backups.list(),
        api.app.getLog(200)
    ]);

    state.isAdmin = adminResult.ok ? adminResult.data.admin === true : false;

    if (adapterResult.ok) {
        state.adapters = adapterResult.data;
    }
    else {
        throw new Error(adapterResult.error);
    }

    if (rulesResult.ok) {
        state.rules = rulesResult.data.rules || [];
        state.settings = rulesResult.data.settings || {};
    }

    if (statusResult.ok) { state.status = statusResult.data; }
    if (backupResult.ok) { state.backups = backupResult.data || []; }
    if (logResult.ok) { state.log = logResult.data || []; }
}

/* ---------------------------------------------------------------- 顶栏 */

function updateTitlebar() {
    const chip = document.getElementById('permChip');
    const brandSub = document.getElementById('brandSub');

    if (chip) {
        // 读取阶段还不知道权限，先不显示，避免闪一下「重新授权」误导用户
        chip.hidden = state.loading;
        chip.textContent = state.isAdmin ? '管理员' : '重新授权';
        chip.classList.toggle('is-missing', !state.isAdmin);
        chip.title = state.isAdmin
            ? '当前以管理员权限运行，可以正常开关分流'
            : '当前不是管理员权限，点此重启并授予管理员权限';
        chip.onclick = state.isAdmin ? null : () => aboutHandlers.onRelaunchAdmin();
    }

    brandSub.textContent = state.status.active
        ? `分流中 / ${state.status.routes.length} 条路由`
        : '分流路由';
}

/* ---------------------------------------------------------------- 渲染 */

function rerender() {
    updateTitlebar();

    if (state.loading) {
        const activeRoot = pageRoots[state.page];
        if (activeRoot) {
            activeRoot.innerHTML = '';
            activeRoot.appendChild(el('div', { class: 'loading-state' }, [
                el('span', { class: 'loading-pill' }, [
                    icon('refresh', 20, { px: 16 }),
                    el('span', { text: '读取中' })
                ]),
                el('div', { class: 'loading-hint', text: '正在读取网卡与路由信息，首次启动需要几秒' })
            ]));
        }
        return;
    }

    if (state.page === 'home') {
        renderHome(pageRoots.home, {
            status: state.status,
            adapters: state.adapters
        }, homeHandlers, { busy: state.busy, pending: state.pending });
    }
    else if (state.page === 'rules') {
        renderRules(pageRoots.rules, {
            rules: state.rules,
            adapters: state.adapters
        }, rulesHandlers, {
            busy: state.busy
        });
    }
    else if (state.page === 'backups') {
        renderBackups(pageRoots.backups, { backups: state.backups }, backupsHandlers, { busy: state.busy });
    }
    else if (state.page === 'about') {
        renderAbout(pageRoots.about, {
            settings: state.settings,
            isAdmin: state.isAdmin,
            log: state.log,
            logLines: state.logLines,
            meta: api.meta,
            version: APP_VERSION
        }, aboutHandlers, { busy: state.busy });
    }
}

async function withBusy(fn, pending) {
    if (state.busy) { return; }
    state.busy = true;
    state.pending = pending || null;
    rerender();
    try {
        await fn();
    }
    finally {
        state.busy = false;
        state.pending = null;
        rerender();
    }
}

function reportError(err) {
    const message = err && err.message ? err.message : String(err);
    const code = err && err.code ? err.code : '';

    if (code === 'NOT_ADMIN') {
        toast('warning', '需要管理员权限', '写入系统路由表需要提权。点右上角的提权按钮可以重启程序。', { sticky: true });
        return;
    }
    toast('error', '操作失败', message, { sticky: true });
}

/* ---------------------------------------------------------------- 首页动作 */

const homeHandlers = {
    async onStart() {
        await withBusy(async () => {
            try {
                const result = await api.split.start();
                if (!result.ok) { throw Object.assign(new Error(result.error), { code: result.code }); }

                await loadAll();

                const data = result.data;
                toast('success', '分流已开启', `写入 ${data.added.length} 条路由${data.skipped.length > 0 ? `，跳过 ${data.skipped.length} 条` : ''}`);

                if (data.failed && data.failed.length > 0) {
                    toast('warning', '部分目标未生效', data.failed.map((item) => `${item.prefix}：${item.error}`).join('\n'), { sticky: true });
                }
            }
            catch (err) {
                reportError(err);
            }
        }, 'start');
    },

    async onStop() {
        await withBusy(async () => {
            try {
                const result = await api.split.stop();
                if (!result.ok) { throw Object.assign(new Error(result.error), { code: result.code }); }

                await loadAll();

                const data = result.data;
                if (data.alreadyOff) {
                    toast('info', '分流已经关闭', '没有需要删除的路由');
                }
                else {
                    toast('success', '分流已关闭', `删除 ${data.removed.length} 条路由`);
                }
            }
            catch (err) {
                reportError(err);
            }
        }, 'stop');
    },

    async onEmergency() {
        const confirmed = await confirmDialog(
            '急救重置',
            '将立即删除本程序添加的全部路由，然后按最近一次开启前的备份还原。\n\n'
            + '用于路由异常、网络不通的情况。这个过程不备份当前路由表。',
            { confirmLabel: '立即执行' }
        );
        if (!confirmed) { return; }

        await withBusy(async () => {
            try {
                const result = await api.emergency.reset();
                if (!result.ok) { throw Object.assign(new Error(result.error), { code: result.code }); }

                await loadAll();

                const data = result.data;
                toast('success', '急救完成',
                    `删除 ${data.removed.length} 条路由，${data.restoredFrom ? `已从 ${data.restoredFrom} 还原` : '没有可用备份'}`);

                const failed = (data.steps || []).filter((step) => step.ok !== true);
                if (failed.length > 0) {
                    toast('warning', '部分步骤失败', failed.map((step) => `${step.step}：${step.error}`).join('\n'), { sticky: true });
                }
            }
            catch (err) {
                reportError(err);
            }
        }, 'emergency');
    }
};

/* ---------------------------------------------------------------- 规则动作 */

function makeId() {
    return `rule-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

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

async function persistRules(successMessage) {
    const result = await api.rules.save({
        version: 1,
        settings: state.settings,
        rules: state.rules
    });
    if (!result.ok) { throw new Error(result.error); }
    state.rules = result.data.rules;
    state.settings = result.data.settings;
    if (successMessage) { toast('success', successMessage, ''); }
}

const rulesHandlers = {
    onCreate() {
        openRuleDialog(null);
    },

    onEdit(rule) {
        openRuleDialog(rule);
    },

    async onToggle(rule, next) {
        const target = state.rules.find((item) => item.id === rule.id);
        if (!target) { return; }

        const previous = target.enabled;
        target.enabled = next;
        try {
            await persistRules(next ? `已启用 ${target.name}` : `已停用 ${target.name}`);
            await loadAll();
        }
        catch (err) {
            target.enabled = previous;
            reportError(err);
        }
        rerender();
    },

    async onDelete(rule) {
        const confirmed = await confirmDialog(
            '删除规则',
            `确定删除「${rule.name}」吗？\n\n如果分流正在运行，受影响的流量在下次开启前不会改变。`,
            { confirmLabel: '删除' }
        );
        if (!confirmed) { return; }

        state.rules = state.rules.filter((item) => item.id !== rule.id);
        try {
            await persistRules('规则已删除');
            await loadAll();
        }
        catch (err) {
            reportError(err);
        }
        rerender();
    },

    onUse(adapter) {
        openRuleDialog(null, { adapterIndex: adapter.index, adapterName: adapter.name });
    }
};

// 规则弹窗：新增与编辑共用一个表单，提交后写回配置
async function openRuleDialog(rule, overrides) {
    const draft = rule
        ? Object.assign({}, rule)
        : Object.assign(newDraft(), overrides || {});

    const form = renderRuleForm(state.adapters, draft, rulesHandlers);
    let submitted = null;

    const result = await showDialog({
        title: rule ? '编辑规则' : '新增规则',
        body: form.node,
        wide: true,
        buttons: [
            { label: '取消', value: false },
            {
                label: '保存',
                accent: true,
                value: true,
                onClick: () => {
                    const outcome = form.submit();
                    if (!outcome.ok) { return false; }
                    submitted = outcome.rule;
                    return true;
                }
            }
        ]
    });

    if (!submitted) { return; }

    try {
        if (rule) {
            const index = state.rules.findIndex((item) => item.id === rule.id);
            if (index >= 0) {
                state.rules[index] = Object.assign({}, submitted, { id: rule.id });
            }
            await persistRules('规则已更新');
        }
        else {
            state.rules.push(Object.assign({}, submitted, { id: makeId() }));
            await persistRules('规则已新增');
        }

        // 重新读一次网卡与分流状态：新增规则后网卡上的「规则在用」、
        // 首页的启用规则数都会变，只重渲染旧数据会看起来像没刷新
        await loadAll();
    }
    catch (err) {
        reportError(err);
    }
    rerender();
}

/* ---------------------------------------------------------------- 备份动作 */

const backupsHandlers = {
    async onCreate() {
        await withBusy(async () => {
            try {
                const result = await api.backups.create('manual');
                if (!result.ok) { throw new Error(result.error); }
                await loadAll();
                toast('success', '已备份', `${result.data.file}（${result.data.count} 条路由）`);
            }
            catch (err) {
                reportError(err);
            }
        });
    },

    async onRestore(item) {
        const confirmed = await confirmDialog(
            '恢复路由表',
            `将从 ${item.file} 补回缺失的路由。\n\n只补充不删除。若怀疑路由已错乱，请先用首页的急救重置。`,
            { confirmLabel: '恢复' }
        );
        if (!confirmed) { return; }

        await withBusy(async () => {
            try {
                const result = await api.backups.restore(item.file);
                if (!result.ok) { throw Object.assign(new Error(result.error), { code: result.code }); }
                await loadAll();
                toast('success', '恢复完成', `补充 ${result.data.restored.length} 条路由`);
            }
            catch (err) {
                reportError(err);
            }
        });
    },

    async onOpenFolder() {
        const result = await api.app.openBackupFolder();
        if (!result.ok) {
            toast('error', '无法打开目录', result.error || '', { sticky: true });
        }
    }
};

/* ---------------------------------------------------------------- 信息动作 */

const aboutHandlers = {
    async onSetting(key, value) {
        const next = Object.assign({}, state.settings, { [key]: value });
        try {
            const result = await api.rules.save({
                version: 1,
                settings: next,
                rules: state.rules
            });
            if (!result.ok) { throw new Error(result.error); }
            state.settings = result.data.settings;
            applyTheme();
            rerender();
            toast('success', '设置已保存', '');
        }
        catch (err) {
            reportError(err);
        }
    },

    async onRelaunchAdmin() {
        const confirmed = await confirmDialog(
            '以管理员身份重启',
            '将关闭当前窗口并弹出 UAC 提权对话框，请在系统弹窗里点「是」。',
            { confirmLabel: '重启' }
        );
        if (!confirmed) { return; }
        await api.app.relaunchAsAdmin();
    },

    async onRefreshLog() {
        const result = await api.app.getLog(state.logLines);
        if (result.ok) {
            state.log = result.data || [];
            rerender();
        }
    },

    async onChangeLogLines(lines) {
        state.logLines = Number(lines) > 0 ? Number(lines) : 200;
        const result = await api.app.getLog(state.logLines);
        if (result.ok) {
            state.log = result.data || [];
        }
        rerender();
    }
};

/* ---------------------------------------------------------------- 主题 */

// 手动指定主题时覆盖系统偏好；跟随系统则移除覆盖
function applyTheme() {
    const theme = state.settings.theme || 'system';
    document.documentElement.style.colorScheme = theme === 'system' ? 'light dark' : theme;

    if (theme === 'system') {
        document.documentElement.removeAttribute('data-theme');
    }
    else {
        document.documentElement.setAttribute('data-theme', theme);
    }

    // Fluent 控件需要单独注入对应的设计令牌
    applyFluentTheme(theme);
}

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

    rerender();
}

function initNav() {
    for (const navButton of document.querySelectorAll('.nav-item[data-page]')) {
        navButton.addEventListener('click', () => switchPage(navButton.dataset.page));
    }
}

/* ---------------------------------------------------------------- 标题栏 */

function initTitlebar() {
    document.getElementById('btnMinimize').addEventListener('click', () => api.window.minimize());
    document.getElementById('btnMaximize').addEventListener('click', () => api.window.maximize());
    document.getElementById('btnClose').addEventListener('click', () => api.window.close());
}

/* ---------------------------------------------------------------- 图标注入 */

// 导航与标题栏的图标统一由官方 Fluent 图标填充
function injectChromeIcons() {
    const brand = document.getElementById('brandIcon');
    if (brand) {
        brand.innerHTML = '';
        brand.appendChild(icon('routing', 20, { px: 20 }));
    }

    for (const holder of document.querySelectorAll('[data-icon]')) {
        const name = holder.dataset.icon;
        holder.innerHTML = '';
        holder.appendChild(icon(name, 20, { px: 18 }));
    }

    for (const holder of document.querySelectorAll('[data-caption]')) {
        const name = holder.dataset.caption;
        holder.innerHTML = '';
        holder.appendChild(icon(name, 20, { px: 15 }));
    }
}

/* ---------------------------------------------------------------- 启动 */

async function bootstrap() {
    // 先渲染骨架，避免首屏空白等 PowerShell
    state.loading = true;
    rerender();

    try {
        await loadAll();
        applyTheme();
    }
    catch (err) {
        toast('error', '加载失败', err.message, { sticky: true });
    }
    finally {
        state.loading = false;
    }

    rerender();

    if (api.events && typeof api.events.onTrayResult === 'function') {
        api.events.onTrayResult(async (payload) => {
            await loadAll();
            rerender();

            if (!payload || !payload.ok) {
                if (payload && payload.error) { toast('error', '托盘操作失败', payload.error, { sticky: true }); }
                return;
            }
            const labels = { start: '分流已开启', stop: '分流已关闭', emergency: '急救完成' };
            toast('success', labels[payload.action] || '操作完成', '');
        });
    }

    window.addEventListener('keydown', (event) => {
        if (event.key === 'F5') {
            event.preventDefault();
            bootstrap();
        }
    });

    // 供自动化验证使用
    window.wiforkRefresh = async () => {
        await loadAll();
        rerender();
        return true;
    };
    window.wiforkGo = (page) => {
        switchPage(page);
        return true;
    };
}

initDialog();
initNav();
initTitlebar();
injectChromeIcons();

// 首屏就要有正确配色，不能等数据回来
applyFluentTheme('system');

bootstrap();

// 兜底：任何未捕获的异常都提示出来，避免页面静默空白
window.addEventListener('error', (event) => {
    toast('error', '界面错误', event.message, { sticky: true });
});

window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    toast('error', '界面错误', reason && reason.message ? reason.message : String(reason), { sticky: true });
});
