// tray-menu.js - 托盘右键菜单浮层的渲染逻辑
// 结构：主操作 -> 状态开关 -> 急救 -> 退出；与 Win11 右键菜单同序

import ICONS from './components/icons.js';

const root = document.documentElement;
const menu = document.getElementById('menu');

let state = { active: false, adminOk: true, theme: 'light' };

// 与主界面共用同一批官方图标，尺寸固定 16
function icon(name) {
    const entry = ICONS[name];
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 20 20');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.width = '16px';
    svg.style.height = '16px';
    svg.style.flexShrink = '0';

    if (entry) {
        svg.innerHTML = entry.regular20 || entry.filled20 || '';
    }
    return svg;
}

function item(options) {
    const node = document.createElement('div');
    node.className = 'menu-item';
    node.setAttribute('role', 'menuitem');

    if (options.disabled) {
        node.classList.add('is-disabled');
    }

    node.appendChild(icon(options.icon));

    const label = document.createElement('span');
    label.className = 'menu-item-label';
    label.textContent = options.label;
    node.appendChild(label);

    if (options.hint) {
        const hint = document.createElement('span');
        hint.className = 'menu-item-hint';
        hint.textContent = options.hint;
        node.appendChild(hint);
    }

    if (!options.disabled) {
        node.addEventListener('click', () => {
            window.trayMenu.action(options.action);
        });
    }

    return node;
}

function separator() {
    const node = document.createElement('div');
    node.className = 'menu-separator';
    return node;
}

function render() {
    root.dataset.theme = state.theme === 'dark' ? 'dark' : 'light';

    menu.textContent = '';

    menu.appendChild(item({
        icon: 'globe',
        label: '显示主界面',
        action: 'show'
    }));

    menu.appendChild(separator());

    // 按状态只显示对应动作；无管理员权限时不可点并给出提示
    if (state.active) {
        menu.appendChild(item({
            icon: 'pause',
            label: '关闭分流',
            action: 'stop',
            disabled: !state.adminOk,
            hint: state.adminOk ? '' : '需要管理员权限'
        }));
    }
    else {
        menu.appendChild(item({
            icon: 'power',
            label: '开启分流',
            action: 'start',
            disabled: !state.adminOk,
            hint: state.adminOk ? '' : '需要管理员权限'
        }));
    }

    menu.appendChild(item({
        icon: 'shield',
        label: '急救重置',
        action: 'emergency'
    }));

    menu.appendChild(separator());

    menu.appendChild(item({
        icon: 'dismiss',
        label: '退出',
        action: 'quit'
    }));
}

if (window.trayMenu) {
    window.trayMenu.onState((payload) => {
        state = {
            active: payload.active === true,
            adminOk: payload.adminOk !== false,
            theme: payload.theme === 'dark' ? 'dark' : 'light'
        };
        render();
    });
}

// Esc 收起菜单，与系统菜单一致
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && window.trayMenu) {
        window.trayMenu.hide();
    }
});

render();
