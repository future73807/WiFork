// dom.js - 极简 DOM 构建与通用控件
// 不引入框架，用函数拼装元素，避免模板字符串拼接造成的注入风险

const api = window.wifork;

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
        else if (key === 'html') {
            node.innerHTML = value;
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

// 图标：用 path 数据生成 svg，避免依赖图标字体
const ICON_PATHS = {
    shield: 'M12 3.4 5 6.2v5.2c0 3.5 2.9 6.6 7 8.8 4.1-2.2 7-5.3 7-8.8V6.2L12 3.4Z',
    check: 'M4.5 10.2 7.6 13.3 15.5 5.4',
    cross: 'M5 5l10 10M15 5L5 15',
    alert: 'M12 4.2 4.2 19.8h15.6L12 4.2Z',
    info: 'M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8ZM12 8.4v0M12 11.2v6',
    ethernet: 'M3.2 7.2h17.6v7.2H3.2V7.2ZM7 14.4v3.2M13 14.4v3.2M17 14.4v3.2',
    wifi: 'M4 8.6a11 11 0 0 1 16 0M6.6 12.2a7.4 7.4 0 0 1 10.8 0M9.2 15.6a3.8 3.8 0 0 1 5.6 0M12 19.4v0',
    virtual: 'M4.2 5.4h15.6v9.4H4.2V5.4ZM9.4 15.2v3.2M14.6 15.2v3.2M12 19.2v0',
    bluetooth: 'M10 3.6 6.4 7.2l4.6 3.4-4 4.2 4 3.6',
    boot: 'M12 4.6v10.2M12 14.8l3.4-2.6',
    refresh: 'M19.4 12a7.4 7.4 0 1 1-7.4-7.4 7.4 7.4 0 0 1 3.4 1.2M19.4 4.6v4.2h-4.2',
    plus: 'M12 5v14M5 12h14',
    trash: 'M5 7h14M7.4 7l.9 11h7.4l.9-11M10 4.6h4',
    save: 'M4.6 5.4h14.8v13.2H4.6V5.4ZM8.4 12.4h7.2M8.4 15.4h4.4',
    backup: 'M4 8.4h16v8H4V8.4ZM4 8.4C4 6 6 4.4 8.4 4.4h7.2c2.4 0 4.4 1.6 4.4 4M10 12.4v0',
    restore: 'M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0M5 12l-2-2.6M5 12l-2 2.6',
    lightning: 'M14 3.4 7.6 13.4h4.2L8.4 20.6 16.4 10.6h-4.2L14 3.4Z',
    folder: 'M3.2 6.4h6l2 2.4h9.6v9.6H3.2V6.4Z',
    gear: 'M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2ZM12 2.6v2.4M12 15v2.4M4.6 12v0M19.4 12v0M6.4 6.4l1.7 1.7M15.9 15.9l1.7 1.7M17.6 6.4l-1.7 1.7M8.1 15.9l-1.7 1.7',
    play: 'M8 4.6 18 12 8 19.4V4.6Z',
    stop: 'M6.4 6.4h11.2v11.2H6.4V6.4Z'
};

function icon(name, size) {
    const path = ICON_PATHS[name] || ICON_PATHS.info;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    if (size) { svg.style.width = `${size}px`; }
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

/* ---------------------------------------------------------------- InfoBar */

const INFO_ICON = {
    info: 'info',
    success: 'check',
    warning: 'alert',
    error: 'cross'
};

function showInfo(severity, title, text, options) {
    const opts = options || {};
    const stack = document.getElementById('infobarStack');
    if (!stack) { return; }

    const bar = el('div', { class: `infobar is-${severity}` }, [
        el('span', { class: 'infobar-icon' }, [icon(INFO_ICON[severity] || 'info', 18)]),
        el('div', { class: 'infobar-body' }, [
            title ? el('div', { class: 'infobar-title', text: title }) : null,
            text ? el('div', { class: 'infobar-text', text }) : null
        ]),
        el('button', {
            class: 'infobar-close',
            title: '关闭',
            onclick: () => removeInfo(bar)
        }, [icon('cross', 12)])
    ]);

    stack.appendChild(bar);

    // 错误不自动消失，其余 3 秒淡出
    if (severity !== 'error' && opts.sticky !== true) {
        setTimeout(() => removeInfo(bar), opts.duration || 3200);
    }
    return bar;
}

function removeInfo(bar) {
    if (!bar || !bar.parentNode) { return; }
    bar.classList.add('is-leaving');
    setTimeout(() => {
        if (bar.parentNode) { bar.parentNode.removeChild(bar); }
    }, 170);
}

function clearInfo() {
    const stack = document.getElementById('infobarStack');
    if (stack) { stack.innerHTML = ''; }
}

/* ---------------------------------------------------------------- Dialog */

let dialogResolver = null;

function showDialog(options) {
    const opts = options || {};
    const backdrop = document.getElementById('dialogBackdrop');
    const titleNode = document.getElementById('dialogTitle');
    const bodyNode = document.getElementById('dialogBody');
    const actionsNode = document.getElementById('dialogActions');

    titleNode.textContent = opts.title || '';
    bodyNode.innerHTML = '';

    if (typeof opts.body === 'string') {
        bodyNode.textContent = opts.body;
    }
    else if (opts.body && opts.body.nodeType === 1) {
        bodyNode.appendChild(opts.body);
    }
    else if (opts.body) {
        bodyNode.appendChild(el('div', { text: String(opts.body) }));
    }

    actionsNode.innerHTML = '';

    const buttons = Array.isArray(opts.buttons) ? opts.buttons : [{ label: '知道了', value: true, accent: true }];
    for (const button of buttons) {
        const cls = ['btn'];
        if (button.accent) { cls.push('btn-accent'); }
        if (button.danger) { cls.push('btn-danger'); }
        const node = el('button', {
            class: cls.join(' '),
            text: button.label || '确定',
            onclick: () => closeDialog(button.value)
        });
        actionsNode.appendChild(node);
    }

    backdrop.hidden = false;

    return new Promise((resolve) => {
        dialogResolver = resolve;
    });
}

function closeDialog(value) {
    const backdrop = document.getElementById('dialogBackdrop');
    backdrop.hidden = true;
    if (dialogResolver) {
        const resolver = dialogResolver;
        dialogResolver = null;
        resolver(value);
    }
}

function initDialog() {
    const backdrop = document.getElementById('dialogBackdrop');
    backdrop.addEventListener('mousedown', (event) => {
        if (event.target === backdrop) { closeDialog(false); }
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !backdrop.hidden) { closeDialog(false); }
    });
}

async function confirmDialog(title, body, options) {
    const opts = options || {};
    const result = await showDialog({
        title,
        body,
        buttons: [
            { label: opts.cancelLabel || '取消', value: false },
            {
                label: opts.confirmLabel || '确定',
                value: true,
                accent: !opts.danger,
                danger: Boolean(opts.danger)
            }
        ]
    });
    return result === true;
}

/* ---------------------------------------------------------------- 通用控件 */

function toggleSwitch(on, onchange, options) {
    const opts = options || {};
    const node = el('div', {
        class: `toggle${on ? ' is-on' : ''}`,
        role: 'switch',
        'aria-checked': on ? 'true' : 'false'
    }, [
        el('div', { class: 'toggle-track' }, [el('div', { class: 'toggle-knob' })]),
        opts.label ? el('span', { class: 'toggle-label', text: opts.label }) : null
    ]);

    node.addEventListener('click', () => {
        if (opts.disabled) { return; }
        const next = !node.classList.contains('is-on');
        node.classList.toggle('is-on', next);
        node.setAttribute('aria-checked', next ? 'true' : 'false');
        if (typeof onchange === 'function') { onchange(next); }
    });

    if (opts.disabled) {
        node.style.opacity = '0.42';
        node.style.pointerEvents = 'none';
    }

    return node;
}

function button(label, options) {
    const opts = options || {};
    const cls = ['btn'];
    if (opts.accent) { cls.push('btn-accent'); }
    if (opts.danger) { cls.push('btn-danger'); }
    if (opts.ghost) { cls.push('btn-ghost'); }
    if (opts.small) { cls.push('btn-sm'); }
    if (opts.large) { cls.push('btn-large'); }

    const node = el('button', {
        class: cls.join(' '),
        title: opts.title || '',
        disabled: opts.disabled === true
    });

    if (opts.icon) { node.appendChild(icon(opts.icon, opts.iconSize || 16)); }
    if (label) { node.appendChild(el('span', { text: label })); }

    if (typeof opts.onClick === 'function') {
        node.addEventListener('click', opts.onClick);
    }

    node.setLoading = (loading, labelWhileLoading) => {
        node.disabled = loading;
        node.innerHTML = '';
        if (loading) {
            node.appendChild(el('span', { class: 'ring' }));
            node.appendChild(el('span', { text: labelWhileLoading || '处理中' }));
        }
        else {
            if (opts.icon) { node.appendChild(icon(opts.icon, opts.iconSize || 16)); }
            if (label) { node.appendChild(el('span', { text: label })); }
        }
    };

    return node;
}

function emptyState(title, desc, iconName) {
    return el('div', { class: 'empty' }, [
        icon(iconName || 'folder', 44),
        el('div', { class: 'empty-title', text: title }),
        desc ? el('div', { class: 'empty-desc', text: desc }) : null
    ]);
}

function formatTime(value) {
    if (!value) { return '—'; }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) { return String(value); }
    const pad = (num) => String(num).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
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
    if (minutes < 60) { return `${minutes} 分钟前`; }
    const hours = Math.floor(minutes / 60);
    if (hours < 24) { return `${hours} 小时前`; }
    const days = Math.floor(hours / 24);
    return `${days} 天前`;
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
    api,
    el,
    icon,
    showInfo,
    removeInfo,
    clearInfo,
    showDialog,
    closeDialog,
    initDialog,
    confirmDialog,
    toggleSwitch,
    button,
    emptyState,
    formatTime,
    relativeTime,
    adapterIconName,
    adapterById
};
