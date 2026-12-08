// ui.js - Fluent 组件封装与通用 UI 工具
// 页面模块只调用这里的函数，不直接拼 Fluent 标签，便于统一调整

import '../vendor/fluent.js';

// 组件依赖 CSS 设计令牌，必须在渲染前注入主题，否则控件没有配色
function applyFluentTheme(theme) {
    if (!window.__fluent) { return; }
    const dark = theme === 'dark'
        || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    window.__fluent.setTheme(dark);
}

// 跟随系统：系统主题变化时重新注入
if (window.matchMedia) {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    query.addEventListener('change', () => {
        if (document.documentElement.dataset.theme === undefined) {
            applyFluentTheme('system');
        }
    });
}

/* ---------------------------------------------------------------- 元素构建 */

function el(tag, attrs, children) {
    const node = document.createElement(tag);
    const options = attrs || {};

    for (const key of Object.keys(options)) {
        const value = options[key];
        if (value === null || value === undefined || value === false) { continue; }

        if (key === 'class') {
            node.className = value;
        }
        else if (key === 'text') {
            node.textContent = value;
        }
        else if (key === 'dataset') {
            for (const prop of Object.keys(value)) {
                node.dataset[prop] = value[prop];
            }
        }
        else if (key === 'style') {
            for (const prop of Object.keys(value)) {
                node.style.setProperty(prop, value[prop]);
            }
        }
        else if (key.startsWith('on') && typeof value === 'function') {
            node.addEventListener(key.slice(2).toLowerCase(), value);
        }
        else if (value === true) {
            node.setAttribute(key, '');
        }
        else {
            node.setAttribute(key, String(value));
        }
    }

    for (const child of [].concat(children || [])) {
        if (child === null || child === undefined || child === false) { continue; }
        if (typeof child === 'string' || typeof child === 'number') {
            node.appendChild(document.createTextNode(String(child)));
        }
        else {
            node.appendChild(child);
        }
    }

    return node;
}

// Fluent 自定义元素：必须用 document.createElement 创建，否则属性设置时机不对
function fluent(tag, props, children) {
    const node = document.createElement(tag);
    const options = props || {};

    for (const key of Object.keys(options)) {
        const value = options[key];
        if (value === null || value === undefined || value === false) { continue; }

        if (key === 'children') { continue; }
        if (key === 'onClick' && typeof value === 'function') {
            node.addEventListener('click', value);
            continue;
        }
        if (key === 'onChange' && typeof value === 'function') {
            node.addEventListener('change', value);
            continue;
        }
        if (key === 'onInput' && typeof value === 'function') {
            node.addEventListener('input', value);
            continue;
        }
        if (key === 'text') {
            node.textContent = String(value);
            continue;
        }
        node.setAttribute(key, String(value));
    }

    for (const child of [].concat(children || [])) {
        if (child === null || child === undefined || child === false) { continue; }
        if (typeof child === 'string' || typeof child === 'number') {
            node.appendChild(document.createTextNode(String(child)));
        }
        else {
            node.appendChild(child);
        }
    }

    return node;
}

/* ---------------------------------------------------------------- 图标 */

const ICON_PATHS = {
    shield: 'M12 3.4 5 6.2v5.2c0 3.5 2.9 6.6 7 8.8 4.1-2.2 7-5.3 7-8.8V6.2L12 3.4Z',
    check: 'M4.5 10.2 7.6 13.3 15.5 5.4',
    cross: 'M5 5l10 10M15 5L5 15',
    alert: 'M12 4.2 4.2 19.8h15.6L12 4.2ZM12 14.4v3M12 9.6v2.4',
    info: 'M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8ZM12 10.8V16M12 7.4v.4',
    stop: 'M6.4 6.4h11.2v11.2H6.4V6.4Z',
    ethernet: 'M3.2 7.2h17.6v7.2H3.2V7.2ZM7 14.4v3.2M13 14.4v3.2M17 14.4v3.2',
    wifi: 'M4 8.6a11 11 0 0 1 16 0M6.6 12.2a7.4 7.4 0 0 1 10.8 0M9.2 15.6a3.8 3.8 0 0 1 5.6 0M12 19.2v.2',
    virtual: 'M4.2 5.4h15.6v9.4H4.2V5.4ZM9.4 15.2v3.2M14.6 15.2v3.2M12 18.4v.2',
    bluetooth: 'M10 3.6 6.4 7.2l4.6 3.4-4 4.2 4 3.6',
    bolt: 'M11.4 2.6 4.6 11.4h4.2l-1 6 7.4-8.8h-4.2l.4-6Z',
    folder: 'M3.2 6.4h6l2 2.4h9.6v9.6H3.2V6.4Z',
    refresh: 'M19.4 12a7.4 7.4 0 1 1-7.4-7.4 7.4 7.4 0 0 1 3.4 1.2M19.4 4.6v4.2h-4.2',
    plus: 'M12 5v14M5 12h14',
    trash: 'M5 7h14M7.4 7l.9 11h7.4l.9-11M10 4.6h4',
    save: 'M4.6 5.4h14.8v13.2H4.6V5.4ZM8.4 12.4h7.2M8.4 15.4h4.4',
    backup: 'M4 8.4h16v8H4V8.4ZM4 8.4C4 6 6 4.4 8.4 4.4h7.2c2.4 0 4.4 1.6 4.4 4M10 12.4v.2',
    restore: 'M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0M5 12l-2-2.6M5 12l-2 2.6',
    play: 'M8 4.6 18 12 8 19.4V4.6Z',
    edit: 'M4.6 19.4h3.2L18.4 8.8l-3.2-3.2L4.6 16.2v3.2Z'
};

function icon(name, size) {
    const path = ICON_PATHS[name] || ICON_PATHS.info;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    if (size) { svg.style.width = `${size}px`; svg.style.height = `${size}px`; }
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', path);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '1.7');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p);
    return svg;
}

/* ---------------------------------------------------------------- 按钮 */

function button(label, options) {
    const opts = options || {};
    const props = {};

    if (opts.appearance) { props.appearance = opts.appearance; }
    if (opts.disabled) { props.disabled = ''; }
    if (opts.title) { props.title = opts.title; }
    if (opts.size) { props.size = opts.size; }

    const node = fluent('fluent-button', props);
    if (opts.icon) { node.appendChild(icon(opts.icon, 16)); }
    if (label) { node.appendChild(el('span', { text: label })); }

    if (typeof opts.onClick === 'function') {
        node.addEventListener('click', opts.onClick);
    }

    // Fluent 按钮的 loading 状态：禁用并换文字
    node.setLoading = (loading, textWhileLoading) => {
        if (loading) {
            node.setAttribute('disabled', '');
            node.textContent = textWhileLoading || '处理中';
        }
        else {
            node.removeAttribute('disabled');
            node.textContent = '';
            if (opts.icon) { node.appendChild(icon(opts.icon, 16)); }
            if (label) { node.appendChild(el('span', { text: label })); }
        }
    };

    return node;
}

function accentButton(label, options) {
    return button(label, Object.assign({ appearance: 'primary' }, options || {}));
}

/* ---------------------------------------------------------------- 输入 */

// 多行文本：Fluent 的 textarea 在窄容器里宽度不稳定，用原生元素并套 Fluent 样式
function textArea(options) {
    const opts = options || {};
    const node = el('textarea', {
        class: 'native-textarea',
        placeholder: opts.placeholder || '',
        rows: String(opts.rows || 3)
    });
    if (opts.value) { node.value = opts.value; }
    if (typeof opts.onInput === 'function') { node.addEventListener('input', opts.onInput); }
    return node;
}

// 下拉：Fluent 的 value 回填依赖渲染时机，原生 select 更可靠
function select(options) {
    const opts = options || {};
    const node = el('select', { class: 'native-select' });

    for (const item of opts.items || []) {
        node.appendChild(el('option', {
            value: String(item.value),
            text: item.label
        }));
    }

    if (opts.value !== undefined && opts.value !== null) {
        node.value = String(opts.value);
    }

    if (typeof opts.onChange === 'function') {
        node.addEventListener('change', () => opts.onChange(node.value));
    }
    return node;
}

// 单行输入保持 Fluent 组件，表现稳定
function textInput(options) {
    const opts = options || {};
    const node = fluent('fluent-text-input', {});
    node.style.cssText = 'width:100%;max-width:100%;min-width:0;box-sizing:border-box;display:block';
    if (opts.placeholder) { node.setAttribute('placeholder', opts.placeholder); }
    if (opts.type) { node.setAttribute('type', opts.type); }
    if (opts.value) { node.value = opts.value; }
    if (typeof opts.onInput === 'function') { node.addEventListener('input', opts.onInput); }
    if (typeof opts.onChange === 'function') { node.addEventListener('change', opts.onChange); }
    return node;
}

function toggleSwitch(options) {
    const opts = options || {};
    const node = fluent('fluent-switch', {});
    if (opts.checked) { node.checked = true; }
    if (opts.disabled) { node.setAttribute('disabled', ''); }
    if (opts.label) { node.textContent = opts.label; }
    if (typeof opts.onChange === 'function') {
        node.addEventListener('change', () => opts.onChange(node.checked));
    }
    return node;
}

/* ---------------------------------------------------------------- 提示 */

const TOAST_ICON = {
    info: 'info',
    success: 'check',
    warning: 'alert',
    error: 'cross'
};

function toast(severity, title, text, options) {
    const opts = options || {};
    const stack = document.getElementById('toastStack');
    if (!stack) { return null; }

    const node = el('div', { class: `toast is-${severity}` }, [
        el('span', { class: 'toast-icon' }, [icon(TOAST_ICON[severity] || 'info', 18)]),
        el('div', { class: 'toast-body' }, [
            title ? el('div', { class: 'toast-title', text: title }) : null,
            text ? el('div', { class: 'toast-text', text }) : null
        ]),
        el('button', {
            class: 'toast-close',
            title: '关闭',
            onclick: () => removeToast(node)
        }, [icon('cross', 12)])
    ]);

    stack.appendChild(node);

    // 错误不自动消失
    if (severity !== 'error' && opts.sticky !== true) {
        setTimeout(() => removeToast(node), opts.duration || 3000);
    }
    return node;
}

function removeToast(node) {
    if (!node || !node.parentNode) { return; }
    node.classList.add('is-leaving');
    setTimeout(() => {
        if (node.parentNode) { node.parentNode.removeChild(node); }
    }, 170);
}

/* ---------------------------------------------------------------- 对话框 */

let dialogResolver = null;

function showDialog(options) {
    const opts = options || {};
    const backdrop = document.getElementById('dialogBackdrop');
    const titleNode = document.getElementById('dialogTitle');
    const bodyNode = document.getElementById('dialogBody');
    const actionsNode = document.getElementById('dialogActions');

    titleNode.textContent = opts.title || '';
    bodyNode.textContent = typeof opts.body === 'string' ? opts.body : '';
    actionsNode.innerHTML = '';

    const buttons = Array.isArray(opts.buttons) ? opts.buttons : [{ label: '知道了', value: true, accent: true }];
    for (const item of buttons) {
        actionsNode.appendChild(button(item.label, {
            appearance: item.accent ? 'primary' : 'secondary',
            onClick: () => closeDialog(item.value)
        }));
    }

    backdrop.hidden = false;

    return new Promise((resolve) => {
        dialogResolver = resolve;
    });
}

function closeDialog(value) {
    const backdrop = document.getElementById('dialogBackdrop');
    if (backdrop) { backdrop.hidden = true; }
    if (dialogResolver) {
        const resolver = dialogResolver;
        dialogResolver = null;
        resolver(value);
    }
}

function initDialog() {
    const backdrop = document.getElementById('dialogBackdrop');
    if (!backdrop) { return; }

    backdrop.addEventListener('mousedown', (event) => {
        if (event.target === backdrop) { closeDialog(false); }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !backdrop.hidden) { closeDialog(false); }
    });
}

function confirmDialog(title, body, options) {
    const opts = options || {};
    return showDialog({
        title,
        body,
        buttons: [
            { label: opts.cancelLabel || '取消', value: false },
            { label: opts.confirmLabel || '确定', value: true, accent: !opts.danger }
        ]
    }).then((value) => value === true);
}

/* ---------------------------------------------------------------- 通用 */

function emptyState(title, desc, iconName) {
    return el('div', { class: 'empty' }, [
        icon(iconName || 'folder', 40),
        el('div', { class: 'empty-title', text: title }),
        desc ? el('div', { class: 'empty-desc', text: desc }) : null
    ]);
}

function formatTime(value) {
    if (!value) { return '—'; }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) { return String(value); }
    const pad = (num) => String(num).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function relativeTime(value) {
    if (!value) { return ''; }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) { return ''; }
    const diff = Date.now() - date.getTime();
    if (diff < 0) { return '刚刚'; }
    const seconds = Math.floor(diff / 1000);
    if (seconds < 60) { return `${seconds} 秒前`; }
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) { return `${minutes} 分钟`; }
    const hours = Math.floor(minutes / 60);
    if (hours < 24) { return `${hours} 小时`; }
    return `${Math.floor(hours / 24)} 天`;
}

function adapterIconName(adapter) {
    if (!adapter) { return 'virtual'; }
    switch (adapter.kind) {
        case 'wired': return 'ethernet';
        case 'wireless': return 'wifi';
        case 'bluetooth': return 'bluetooth';
        default: return 'virtual';
    }
}

function adapterById(adapters, index) {
    if (!Array.isArray(adapters)) { return null; }
    return adapters.find((item) => item.index === index) || null;
}

export {
    applyFluentTheme,
    el,
    fluent,
    icon,
    button,
    accentButton,
    textInput,
    textArea,
    select,
    toggleSwitch,
    toast,
    removeToast,
    showDialog,
    closeDialog,
    initDialog,
    confirmDialog,
    emptyState,
    formatTime,
    relativeTime,
    adapterIconName,
    adapterById
};
