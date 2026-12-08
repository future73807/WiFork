// settings.js - 设置页：外观、行为、版本信息、日志
// 所有开关立刻写盘，不需要额外保存按钮

import { el, button, toggleSwitch, formatTime } from './dom.js';

function renderSettings(root, data, handlers, options) {
    const opts = options || {};
    root.innerHTML = '';

    const settings = data.settings || {};

    /* ---------------- 外观 ---------------- */
    const themeCard = el('div', { class: 'card' });
    themeCard.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '外观' }),
            el('div', { class: 'card-sub', text: '默认跟随系统，切换系统主题后界面自动适配' })
        ])
    ]));

    const themeRow = el('div', { class: 'row' }, []);
    for (const item of [{ value: 'system', label: '跟随系统' }, { value: 'light', label: '浅色' }, { value: 'dark', label: '深色' }]) {
        const isActive = (settings.theme || 'system') === item.value;
        themeRow.appendChild(button(item.label, {
            small: true,
            accent: isActive,
            onClick: () => handlers.onChangeSetting('theme', item.value)
        }));
    }
    themeCard.appendChild(themeRow);
    root.appendChild(themeCard);

    /* ---------------- 行为 ---------------- */
    const behaviorCard = el('div', { class: 'card' });
    behaviorCard.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '行为' }),
            el('div', { class: 'card-sub', text: '影响关闭窗口与退出时的处理方式' })
        ])
    ]));

    const behaviorList = el('div', { class: 'stack' });

    behaviorList.appendChild(el('div', { class: 'row-between' }, [
        el('div', {}, [
            el('div', { text: '关闭窗口时最小化到托盘' }),
            el('div', { class: 'tiny', text: '避免误关闭导致已生效的路由残留' })
        ]),
        toggleSwitch(settings.minimizeToTray !== false, (next) => handlers.onChangeSetting('minimizeToTray', next))
    ]));

    behaviorList.appendChild(el('div', { class: 'row-between' }, [
        el('div', {}, [
            el('div', { text: '变更前自动备份路由表' }),
            el('div', { class: 'tiny', text: '每次开启与关闭前都会把完整路由表存到 backups 目录' })
        ]),
        toggleSwitch(settings.backupBeforeChange !== false, (next) => handlers.onChangeSetting('backupBeforeChange', next))
    ]));

    behaviorList.appendChild(el('div', { class: 'row-between' }, [
        el('div', {}, [
            el('div', { text: '退出时清理路由' }),
            el('div', { class: 'tiny', text: '始终生效：程序退出时删除由它添加的路由，不留孤儿条目' })
        ]),
        toggleSwitch(true, () => {}, { disabled: true })
    ]));

    behaviorCard.appendChild(behaviorList);
    root.appendChild(behaviorCard);

    /* ---------------- 权限 ---------------- */
    const adminCard = el('div', { class: 'card' });
    adminCard.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '权限' }),
            el('div', {
                class: 'card-sub',
                text: data.isAdmin ? '当前已是管理员权限，可以正常开启与关闭分流' : '当前不是管理员权限，开启与关闭会被拒绝'
            })
        ]),
        data.isAdmin
            ? el('span', { class: 'badge badge-success', text: '管理员' })
            : el('span', { class: 'badge badge-danger', text: '非管理员' })
    ]));

    if (!data.isAdmin) {
        adminCard.appendChild(el('div', { class: 'row', style: { 'margin-top': '12px' } }, [
            el('div', { class: 'spacer' }),
            button('以管理员身份重启', {
                accent: true,
                icon: 'shield',
                onClick: () => handlers.onRelaunchAdmin()
            })
        ]));
    }
    root.appendChild(adminCard);

    /* ---------------- 日志 ---------------- */
    const logCard = el('div', { class: 'card' });
    logCard.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '运行日志' }),
            el('div', { class: 'card-sub', text: '最近 200 行，记录每次开关与备份' })
        ]),
        button('刷新', {
            small: true,
            icon: 'refresh',
            onClick: () => handlers.onRefreshLog()
        })
    ]));

    const logBox = el('div', { class: 'log-box', id: 'logBox', text: (data.log || []).join('\n') || '暂无日志' });
    logCard.appendChild(logBox);
    root.appendChild(logCard);

    /* ---------------- 关于 ---------------- */
    const aboutCard = el('div', { class: 'card' });
    aboutCard.appendChild(el('div', { class: 'card-title', text: '关于' }));
    const versions = (data.meta && data.meta.versions) || {};
    aboutCard.appendChild(el('div', { class: 'kv', style: { 'margin-top': '12px' } }, [
        el('dt', { text: '应用版本' }),
        el('dd', { text: data.version || '0.1.0' }),
        el('dt', { text: 'Electron' }),
        el('dd', { text: versions.electron || '—' }),
        el('dt', { text: 'Node' }),
        el('dd', { text: versions.node || '—' }),
        el('dt', { text: 'Chromium' }),
        el('dd', { text: versions.chrome || '—' }),
        el('dt', { text: '平台' }),
        el('dd', { text: data.meta ? data.meta.platforms : '—' })
    ]));
    aboutCard.appendChild(el('div', { class: 'tiny', style: { 'margin-top': '12px' }, text: 'WiFork 只在系统路由表里添加明细路由，不修改默认路由，不安装驱动，不改系统服务。' }));
    root.appendChild(aboutCard);
}

export { renderSettings };
