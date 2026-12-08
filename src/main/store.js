// store.js - 配置与运行状态的本地持久化
// 写入 userData 目录，避免污染程序目录

const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const DEFAULT_SETTINGS = {
    theme: 'system',
    minimizeToTray: true,
    confirmOnExit: true,
    autoStart: false,
    backupBeforeChange: true
};

function userDataDir() {
    return app.getPath('userData');
}

function configPath() {
    return path.join(userDataDir(), 'config.json');
}

function statePath() {
    return path.join(userDataDir(), 'state.json');
}

function logPath() {
    return path.join(userDataDir(), 'logs', 'app.log');
}

function readJson(file, fallback) {
    try {
        const raw = fs.readFileSync(file, 'utf8');
        const text = raw.replace(/^\uFEFF/, '').trim();
        if (!text) { return fallback; }
        return JSON.parse(text);
    } catch (e) {
        return fallback;
    }
}

function writeJson(file, value) {
    const dir = path.dirname(file);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(file, JSON.stringify(value, null, 4), 'utf8');
}

// 空配置：允许用户在首次运行时直接新增规则
function defaultConfig() {
    return {
        version: 1,
        settings: Object.assign({}, DEFAULT_SETTINGS),
        rules: []
    };
}

function normalizeConfig(config) {
    const base = defaultConfig();
    const result = {
        version: 1,
        settings: Object.assign({}, base.settings),
        rules: []
    };

    if (config && typeof config === 'object') {
        if (config.settings && typeof config.settings === 'object') {
            result.settings = Object.assign(result.settings, config.settings);
        }
        if (Array.isArray(config.rules)) {
            result.rules = config.rules.map(normalizeRule).filter(Boolean);
        }
    }
    return result;
}

function normalizeRule(rule) {
    if (!rule || typeof rule !== 'object') { return null; }

    const targets = Array.isArray(rule.targets)
        ? rule.targets.map((item) => String(item).trim()).filter(Boolean)
        : [];

    if (targets.length === 0) { return null; }

    const port = Number(rule.port);
    const metric = Number(rule.metric);
    const adapterIndex = Number(rule.adapterIndex);

    return {
        id: String(rule.id || ''),
        name: String(rule.name || '').trim() || targets[0],
        enabled: rule.enabled !== false,
        type: ['ip', 'cidr', 'domain'].includes(rule.type) ? rule.type : 'ip',
        targets,
        port: Number.isFinite(port) && port > 0 ? port : 0,
        adapterIndex: Number.isFinite(adapterIndex) && adapterIndex > 0 ? adapterIndex : 0,
        adapterName: String(rule.adapterName || ''),
        nextHop: String(rule.nextHop || ''),
        metric: Number.isFinite(metric) && metric > 0 ? metric : 1,
        note: String(rule.note || '')
    };
}

function loadConfig() {
    return normalizeConfig(readJson(configPath(), null));
}

function saveConfig(config) {
    const normalized = normalizeConfig(config);
    writeJson(configPath(), normalized);
    return normalized;
}

function loadState() {
    const state = readJson(statePath(), null);
    if (!state || typeof state !== 'object') {
        return { active: false, routes: [], startedAt: null, backupFile: null };
    }
    return {
        active: state.active === true,
        routes: Array.isArray(state.routes) ? state.routes : [],
        startedAt: state.startedAt || null,
        backupFile: state.backupFile || null
    };
}

function saveState(state) {
    writeJson(statePath(), state);
    return state;
}

function clearState() {
    const empty = { active: false, routes: [], startedAt: null, backupFile: null };
    writeJson(statePath(), empty);
    return empty;
}

function appendLog(message) {
    try {
        const file = logPath();
        const dir = path.dirname(file);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        const stamp = new Date().toISOString();
        fs.appendFileSync(file, `[${stamp}] ${message}\n`, 'utf8');
    } catch (e) {
        // 日志失败不影响主流程
    }
}

function readLog(lines) {
    try {
        const raw = fs.readFileSync(logPath(), 'utf8');
        const items = raw.split(/\r?\n/).filter(Boolean);
        const limit = Number(lines) > 0 ? Number(lines) : 300;
        return items.slice(-limit);
    } catch (e) {
        return [];
    }
}

module.exports = {
    DEFAULT_SETTINGS,
    configPath,
    statePath,
    logPath,
    loadConfig,
    saveConfig,
    normalizeConfig,
    normalizeRule,
    loadState,
    saveState,
    clearState,
    appendLog,
    readLog
};
