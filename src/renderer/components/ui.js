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
    // 官方图标的 path 不带 fill，默认会是黑色；用 currentColor 才能跟随按钮文字颜色
    svg.setAttribute('fill', 'currentColor');
    svg.style.width = `${opts.px || dimension}px`;
    svg.style.height = `${opts.px || dimension}px`;
    svg.style.flexShrink = '0';
    if (opts.className) { svg.setAttribute('class', opts.className); }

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
    if (opts.className) { props.class = opts.className; }

    const node = fluent('fluent-button', props);

    // 内容统一用 flex：图标与文字之间的空隙由这个容器给出，不依赖组件内部间距
    const content = el('span', { class: 'btn-content' });
    if (opts.icon) { content.appendChild(icon(opts.icon, 16)); }
    if (label) { content.appendChild(el('span', { class: 'btn-label', text: label })); }
    node.appendChild(content);

    if (typeof opts.onClick === 'function') {
        node.addEventListener('click', opts.onClick);
    }

    // Fluent 按钮的 loading 状态：禁用并换文字
    node.setLoading = (loading, textWhileLoading) => {
        if (loading) {
            node.setAttribute('disabled', '');
            content.textContent = '';
            content.appendChild(el('span', { class: 'btn-label', text: textWhileLoading || '处理中' }));
        }
        else {
            node.removeAttribute('disabled');
            content.textContent = '';
            if (opts.icon) { content.appendChild(icon(opts.icon, 16)); }
            if (label) { content.appendChild(el('span', { class: 'btn-label', text: label })); }
        }
    };

    return node;
}

function accentButton(label, options) {
    return button(label, Object.assign({ appearance: 'primary' }, options || {}));
}

/* ---------------------------------------------------------------- 输入 */

// 多行文本的滚动条在 Shadow DOM 里，外部 CSS 的 ::part(x)::-webkit-scrollbar 是非法写法，
// 必须在组件内部注入一份样式，才能和界面其余滚动条保持一致
const TEXTAREA_SCROLL_STYLE_ID = 'scroll-style';

function applyTextareaScrollStyle(node) {
    const inject = () => {
        const shadow = node.shadowRoot;
        if (!shadow) { return; }
        if (shadow.getElementById && shadow.getElementById(TEXTAREA_SCROLL_STYLE_ID)) { return; }

        const style = document.createElement('style');
        style.id = TEXTAREA_SCROLL_STYLE_ID;
        style.textContent = `
            [part="control"]::-webkit-scrollbar { width: 10px; height: 10px; }
            [part="control"]::-webkit-scrollbar-track { background: transparent; }
            [part="control"]::-webkit-scrollbar-thumb {
                background: rgba(0, 0, 0, 0.24);
                border-radius: 999px;
                border: 3px solid transparent;
                background-clip: padding-box;
            }
            [part="control"]::-webkit-scrollbar-thumb:hover {
                background: rgba(0, 0, 0, 0.42);
                border: 3px solid transparent;
                background-clip: padding-box;
            }
        `;
        shadow.appendChild(style);
    };

    // 第一次渲染后 shadowRoot 才存在；已存在则立即注入
    if (node.shadowRoot) {
        inject();
    }
    else {
        requestAnimationFrame(inject);
    }
}

// 多行文本：用 Fluent 官方组件，高度随 rows 变化
function textArea(options) {
    const opts = options || {};
    const node = fluent('fluent-textarea', {});
    node.style.cssText = 'width:100%;max-width:100%;min-width:0;box-sizing:border-box;display:block';
    if (opts.placeholder) { node.setAttribute('placeholder', opts.placeholder); }
    if (opts.rows) { node.setAttribute('rows', String(opts.rows)); }
    if (opts.value) { node.value = String(opts.value); }
    if (typeof opts.onInput === 'function') { node.addEventListener('input', opts.onInput); }
    applyTextareaScrollStyle(node);
    return node;
}

// 下拉：Win11 外观，触发器沿用 Fluent 输入框视觉，选项列表由本文件自绘
// Fluent 官方 fluent-dropdown 的 value setter 在 3.x 会抛错，且原生 select 的展开层无法改样式
let openSelect = null;
const selectRegistry = [];

function closeOpenSelect() {
    if (!openSelect) { return; }
    openSelect.close();
    openSelect = null;
}

// 页面重绘会整体替换容器，之前挂到 body 上的浮层需要一并回收。
// 注意：表单是先在游离节点上构建、最后才插入文档的，
// 这类"尚未挂载"的下拉不能算作已废弃，否则创建下一个下拉时会把上一个的浮层删掉
function pruneSelects() {
    for (let index = selectRegistry.length - 1; index >= 0; index--) {
        const entry = selectRegistry[index];
        if (entry.root.isConnected) {
            entry.attached = true;
            continue;
        }
        if (!entry.attached) { continue; }
        entry.close();
        entry.popup.remove();
        selectRegistry.splice(index, 1);
    }
}

function select(options) {
    const opts = options || {};
    const items = (opts.items || []).map((item) => ({
        value: String(item.value),
        label: String(item.label)
    }));

    let current = opts.value === undefined || opts.value === null ? '' : String(opts.value);
    if (!items.some((item) => item.value === current) && items.length > 0) {
        current = items[0].value;
    }

    const root = el('div', { class: 'select' });

    const trigger = el('button', {
        class: 'select-trigger',
        type: 'button',
        'aria-haspopup': 'listbox',
        'aria-expanded': 'false'
    });
    const label = el('span', { class: 'select-value' });
    trigger.appendChild(label);
    trigger.appendChild(el('span', { class: 'select-chevron' }, [icon('chevronDown', 20, { px: 16 })]));
    root.appendChild(trigger);

    const popup = el('div', { class: 'select-popup', role: 'listbox', hidden: true });
    const optionNodes = [];

    for (const item of items) {
        const node = el('div', {
            class: 'select-option',
            role: 'option',
            'data-value': item.value,
            text: item.label
        });

        node.addEventListener('click', () => {
            setValue(item.value, true);
            closeOpenSelect();
        });

        optionNodes.push(node);
        popup.appendChild(node);
    }

    // 浮层挂在 body 上：卡片与容器的层级上下文会压住它，也会被 overflow 裁掉
    document.body.appendChild(popup);

    const syncLabel = () => {
        const found = items.find((item) => item.value === current);
        label.textContent = found ? found.label : '';
        for (const node of optionNodes) {
            node.classList.toggle('is-selected', node.dataset.value === current);
        }
    };

    const placePopup = () => {
        const rect = trigger.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const popupHeight = popup.offsetHeight;
        const openUp = spaceBelow < popupHeight + 12 && rect.top > popupHeight + 12;

        popup.style.width = `${rect.width}px`;
        popup.style.left = `${Math.round(rect.left)}px`;
        popup.style.top = openUp
            ? `${Math.round(rect.top - popupHeight - 4)}px`
            : `${Math.round(rect.bottom + 4)}px`;
    };

    const onDocumentPointer = (event) => {
        if (root.contains(event.target) || popup.contains(event.target)) { return; }
        closeOpenSelect();
    };

    const onKeydown = (event) => {
        if (event.key === 'Escape') {
            closeOpenSelect();
            trigger.focus();
            return;
        }

        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') { return; }
        event.preventDefault();

        const index = items.findIndex((item) => item.value === current);
        const next = event.key === 'ArrowDown'
            ? (index + 1) % items.length
            : (index - 1 + items.length) % items.length;
        setValue(items[next].value, true);
    };

    function setValue(next, fire) {
        current = String(next);
        syncLabel();
        if (fire && typeof opts.onChange === 'function') {
            opts.onChange(current);
        }
    }

    const controller = {
        close() {
            if (popup.hidden) { return; }
            popup.hidden = true;
            trigger.setAttribute('aria-expanded', 'false');
            document.removeEventListener('mousedown', onDocumentPointer, true);
            document.removeEventListener('keydown', onKeydown, true);
        }
    };

    trigger.addEventListener('click', () => {
        if (!popup.hidden) {
            closeOpenSelect();
            return;
        }

        closeOpenSelect();
        openSelect = controller;

        popup.hidden = false;
        popup.style.visibility = 'hidden';
        placePopup();
        popup.style.visibility = '';
        trigger.setAttribute('aria-expanded', 'true');

        document.addEventListener('mousedown', onDocumentPointer, true);
        document.addEventListener('keydown', onKeydown, true);
    });

    window.addEventListener('resize', () => closeOpenSelect());

    syncLabel();

    selectRegistry.push({ root, popup, attached: root.isConnected, close: () => controller.close() });

    // 与其它控件保持一致：外部读 node.value 就能拿到当前值
    Object.defineProperty(root, 'value', {
        get: () => current,
        set: (next) => setValue(next, false)
    });

    // 挂载后再清理一次，回收上一次页面重绘留下的浮层
    setTimeout(pruneSelects, 0);

    return root;
}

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

// 拖动关闭：水平位移超过阈值就滑出，否则回弹
const SWIPE_LIMIT = 88;
const SWIPE_MAX_OPACITY = 220;

function enableSwipeDismiss(node) {
    let startX = 0;
    let offsetX = 0;
    let dragging = false;

    const settle = () => {
        node.style.transition = 'transform 180ms cubic-bezier(0.22, 0.61, 0.36, 1), opacity 180ms ease';
        node.style.transform = '';
        node.style.opacity = '';
    };

    const finish = (event) => {
        if (!dragging) { return; }
        dragging = false;
        delete node.dataset.dragging;
        node.style.cursor = '';
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);

        if (event && event.pointerId !== undefined && node.hasPointerCapture(event.pointerId)) {
            node.releasePointerCapture(event.pointerId);
        }

        if (Math.abs(offsetX) < SWIPE_LIMIT) {
            settle();
            return;
        }

        // 顺着拖动方向滑出，随后立刻移除，避免停在屏幕外
        const direction = offsetX > 0 ? 1 : -1;
        node.style.transition = 'transform 160ms ease, opacity 160ms ease';
        node.style.transform = `translateX(${direction * 130}%)`;
        node.style.opacity = '0';
        setTimeout(() => removeToast(node, true), 170);
    };

    node.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) { return; }
        dragging = true;
        node.dataset.dragging = '1';
        node.style.cursor = 'grabbing';
        startX = event.clientX;
        offsetX = 0;
        node.style.transition = 'none';
        node.setPointerCapture(event.pointerId);

        // 指针移出卡片或被系统打断时也能正常收尾
        window.addEventListener('pointerup', finish);
        window.addEventListener('pointercancel', finish);
    });

    node.addEventListener('pointermove', (event) => {
        if (!dragging) { return; }
        offsetX = event.clientX - startX;

        // 横向拖动时阻止选中文字
        if (Math.abs(offsetX) > 4) { event.preventDefault(); }

        node.style.transform = `translateX(${offsetX}px)`;
        node.style.opacity = String(Math.max(0.3, 1 - Math.abs(offsetX) / SWIPE_MAX_OPACITY));
    });

    node.addEventListener('pointerup', finish);
    node.addEventListener('pointercancel', finish);
}

function toast(severity, title, text, options) {
    const opts = options || {};
    const stack = document.getElementById('toastStack');
    if (!stack) { return null; }

    const node = el('div', { class: `toast is-${severity}` }, [
        el('span', { class: 'toast-badge' }, [icon(TOAST_ICON[severity] || 'info', 20, { px: 16 })]),
        el('div', { class: 'toast-body' }, [
            title ? el('div', { class: 'toast-title', text: title }) : null,
            text ? el('div', { class: 'toast-text', text }) : null
        ])
    ]);

    enableSwipeDismiss(node);
    stack.appendChild(node);

    // 错误停住不动，其它到时自动收起；拖动期间顺延
    if (severity !== 'error' && opts.sticky !== true) {
        const schedule = () => {
            node.__timer = setTimeout(() => {
                if (node.dataset.dragging === '1') { schedule(); return; }
                removeToast(node);
            }, opts.duration || 3200);
        };
        schedule();
    }

    return node;
}

// immediate 为真表示滑出动画已跑完，直接摘掉节点
function removeToast(node, immediate) {
    if (!node || !node.parentNode) { return; }
    if (node.__timer) {
        clearTimeout(node.__timer);
        node.__timer = null;
    }
    if (immediate) {
        node.parentNode.removeChild(node);
        return;
    }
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
