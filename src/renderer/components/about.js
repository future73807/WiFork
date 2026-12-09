// about.js - 信息与设置：外观、权限检查、行为、日志、关于

import { el, button, toggleSwitch, select } from './ui.js';

const THEME_OPTIONS = [
    { value: 'system', label: '跟随系统' },
    { value: 'light', label: '浅色' },
    { value: 'dark', label: '深色' }
];

const LOG_OPTIONS = [100, 200, 500, 1000, 5000, 10000].map((n) => ({
    value: String(n),
    label: `最近 ${n} 行`
}));

function renderAbout(root, data, handlers, options) {
    const opts = options || {};
    root.innerHTML = '';

    const settings = data.settings || {};

    /* ---------------- 外观 ---------------- */
    const themeCard = el('div', { class: 'card' });

    themeCard.appendChild(el('div', { class: 'row-between' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '外观' }),
            el('div', { class: 'card-sub', text: '选择界面主题，跟随系统会随 Windows 深浅色自动切换' })
        ]),
        el('div', { style: { width: '180px', 'flex-shrink': '0' } }, [
            select({
                items: THEME_OPTIONS,
                value: settings.theme || 'system',
                onChange: (value) => handlers.onSetting('theme', value)
            })
        ])
    ]));

    root.appendChild(themeCard);

    /* ---------------- 权限检查 ---------------- */
    const adminCard = el('div', { class: 'card' });
    const adminOk = data.isAdmin === true;

    adminCard.appendChild(el('div', { class: 'row-between' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '权限检查' }),
            el('div', {
                class: 'card-sub',
                text: adminOk
                    ? '当前以管理员权限运行，可以正常开启与关闭分流'
                    : '当前权限不足，无法写入系统路由表。点击右侧按钮重启授予管理员权限'
            })
        ]),
        adminOk
            ? el('span', { class: 'perm-chip', text: '正常' })
            : button('重新授权', {
                appearance: 'primary',
                onClick: () => handlers.onRelaunchAdmin()
            })
    ]));

    root.appendChild(adminCard);

    /* ---------------- 行为 ---------------- */
    const behaviorCard = el('div', { class: 'card' });
    behaviorCard.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [el('div', { class: 'card-title', text: '行为' })])
    ]));

    const behaviorList = el('div', { class: 'stack' });

    behaviorList.appendChild(el('div', { class: 'row-between' }, [
        el('div', {}, [
            el('div', { text: '关闭窗口时最小化到托盘' }),
            el('div', { class: 'tiny', text: '避免误关闭导致已生效的路由残留' })
        ]),
        toggleSwitch({
            checked: settings.minimizeToTray !== false,
            onChange: (next) => handlers.onSetting('minimizeToTray', next)
        })
    ]));

    behaviorList.appendChild(el('div', { class: 'row-between' }, [
        el('div', {}, [
            el('div', { text: '变更前自动备份路由表' }),
            el('div', { class: 'tiny', text: '每次开关前把完整路由表存到备份目录' })
        ]),
        toggleSwitch({
            checked: settings.backupBeforeChange !== false,
            onChange: (next) => handlers.onSetting('backupBeforeChange', next)
        })
    ]));

    behaviorList.appendChild(el('div', { class: 'row-between' }, [
        el('div', {}, [
            el('div', { text: '退出时清理路由' }),
            el('div', { class: 'tiny', text: '始终生效，不留孤儿路由' })
        ]),
        toggleSwitch({ checked: true, disabled: true })
    ]));

    behaviorCard.appendChild(behaviorList);
    root.appendChild(behaviorCard);

    /* ---------------- 日志 ---------------- */
    const logCard = el('div', { class: 'card' });
    const currentLines = data.logLines || 200;

    logCard.appendChild(el('div', { class: 'row-between', style: { 'margin-bottom': '10px' } }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '运行日志' }),
            el('div', { class: 'card-sub', text: '记录每次开关、备份与权限检查' })
        ]),
        el('div', { class: 'row' }, [
            el('div', { style: { width: '150px' } }, [
                select({
                    items: LOG_OPTIONS,
                    value: String(currentLines),
                    onChange: (value) => handlers.onChangeLogLines(Number(value))
                })
            ]),
            button('刷新', {
                appearance: 'outline',
                icon: 'refresh',
                onClick: () => handlers.onRefreshLog()
            })
        ])
    ]));

    logCard.appendChild(el('div', {
        class: 'log-box',
        text: (data.log && data.log.length > 0) ? data.log.join('\n') : '暂无日志'
    }));
    root.appendChild(logCard);

    /* ---------------- 关于 ---------------- */
    const versions = (data.meta && data.meta.versions) || {};
    const aboutCard = el('div', { class: 'card' });
    aboutCard.appendChild(el('div', { class: 'card-title', text: '关于' }));

    const kv = el('div', { class: 'kv is-roomy', style: { 'margin-top': '14px' } }, [
        el('dt', { text: '版本' }),
        el('dd', { text: data.version || '0.3.0' }),
        el('dt', { text: '界面' }),
        el('dd', { text: 'Microsoft Fluent 2 组件' }),
        el('dt', { text: 'Electron' }),
        el('dd', { text: versions.electron || '—' }),
        el('dt', { text: 'Chromium' }),
        el('dd', { text: versions.chrome || '—' }),
        el('dt', { text: '平台' }),
        el('dd', { text: data.meta ? data.meta.platforms : '—' })
    ]);
    aboutCard.appendChild(kv);
    root.appendChild(aboutCard);
}

export { renderAbout };