// ui.js - Fluent 组件封装与通用 UI 工具
// 页面模块只调用这里的函数，不直接拼 Fluent 标签，便于统一调整

import '../vendor/fluent.js';
import ICONS from './icons.js';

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

// 图标取自微软官方 Fluent System Icons，filled 用于强调，regular 用于常规
// filled 属性可切换填充变体，size 取 20 或 24
function icon(name, size, options) {
    const opts = options || {};
    const entry = ICONS[name];
    const dimension = size === 24 ? 24 : 20;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${dimension} ${dimension}`);
    svg.setAttribute('aria-hidden', 'true');
    svg.style.width = `${opts.px || dimension}px`;
    svg.style.height = `${opts.px || dimension}px`;
    svg.style.flexShrink = '0';

    if (!entry) {
        // 未收录的图标退化为一个空心圆，便于发现遗漏
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', String(dimension / 2));
        circle.setAttribute('cy', String(dimension / 2));
        circle.setAttribute('r', String(dimension / 2 - 2));
        circle.setAttribute('fill', 'none');
        circle.setAttribute('stroke', 'currentColor');
        circle.setAttribute('stroke-width', '1.5');
        svg.appendChild(circle);
        return svg;
    }

    const variant = opts.filled ? 'filled' : 'regular';
    const inner = entry[`${variant}${dimension}`] || entry[`regular${dimension}`] || '';
    svg.innerHTML = inner;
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
// 单行输入：用 Fluent 官方组件，高度由 design token 控制为 32px
function textInput(options) {
    const opts = options || {};
    const node = fluent('fluent-text-input', {});
    node.style.cssText = 'width:100%;max-width:100%;min-width:0;box-sizing:border-box;display:block';
    if (opts.placeholder) { node.setAttribute('placeholder', opts.placeholder); }
    if (opts.type) { node.setAttribute('type', opts.type); }
    if (opts.value !== undefined && opts.value !== null && opts.value !== '') {
        node.value = String(opts.value);
    }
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
    success: 'checkmark',
    warning: 'warning',
    error: 'dismiss'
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
        }, [icon('dismiss', 12)])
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
    bodyNode.textContent = '';

    if (typeof opts.body === 'string') {
        bodyNode.textContent = opts.body;
    }
    else if (opts.body && opts.body.nodeType === 1) {
        bodyNode.appendChild(opts.body);
    }

    backdrop.classList.toggle('is-wide', Boolean(opts.wide));
    const dialogNode = document.getElementById('dialog');
    if (dialogNode) { dialogNode.classList.toggle('is-wide', Boolean(opts.wide)); }
    actionsNode.innerHTML = '';

    const buttons = Array.isArray(opts.buttons) ? opts.buttons : [{ label: '知道了', value: true, accent: true }];
    for (const item of buttons) {
        const btn = button(item.label, {
            appearance: item.accent ? 'primary' : 'outline',
            onClick: () => {
                // 若按钮自带动作，先执行，返回 false 则不关闭
                if (typeof item.onClick === 'function') {
                    const keepOpen = item.onClick() === false;
                    if (keepOpen) { return; }
                }
                closeDialog(item.value);
            }
        });
        actionsNode.appendChild(btn);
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
    if (!adapter) { return 'network'; }
    switch (adapter.kind) {
        case 'wired': return 'plug';
        case 'wireless': return 'wifi';
        case 'bluetooth': return 'bluetooth';
        case 'virtual': return 'network';
        case 'tunnel': return 'globe';
        default: return 'network';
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
