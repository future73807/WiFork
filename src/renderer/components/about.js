// about.js - 信息与设置页：主题、行为、权限、日志、关于

import { el, button, toggleSwitch } from './ui.js';

function renderAbout(root, data, handlers, options) {
    const opts = options || {};
    root.innerHTML = '';

    const settings = data.settings || {};

    /* ---------------- 外观 ---------------- */
    const themeCard = el('div', { class: 'card' });
    themeCard.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '外观' }),
            el('div', { class: 'card-sub', text: settings.theme === 'system' ? '当前跟随系统主题' : '已手动指定主题' })
        ])
    ]));

    themeCard.appendChild(el('div', { class: 'row' }, [
        button('跟随系统', {
            appearance: (settings.theme || 'system') === 'system' ? 'primary' : 'outline',
            onClick: () => handlers.onSetting('theme', 'system')
        }),
        button('浅色', {
            appearance: settings.theme === 'light' ? 'primary' : 'outline',
            onClick: () => handlers.onSetting('theme', 'light')
        }),
        button('深色', {
            appearance: settings.theme === 'dark' ? 'primary' : 'outline',
            onClick: () => handlers.onSetting('theme', 'dark')
        })
    ]));
    root.appendChild(themeCard);

    /* ---------------- 行为 ---------------- */
    const behaviorCard = el('div', { class: 'card' });
    behaviorCard.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '行为' })
        ])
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
            el('div', { class: 'tiny', text: '每次开关前把完整路由表存到 backups 目录' })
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

    /* ---------------- 权限 ---------------- */
    const adminCard = el('div', { class: 'card' });
    adminCard.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '权限' }),
            el('div', {
                class: 'card-sub',
                text: data.isAdmin ? '已是管理员权限，可以正常开启与关闭分流' : '不是管理员权限，开启与关闭会被拒绝'
            })
        ]),
        el('span', { class: `tag ${data.isAdmin ? 'tag-ok' : 'tag-bad'}`, text: data.isAdmin ? '管理员' : '非管理员' })
    ]));

    if (!data.isAdmin) {
        adminCard.appendChild(el('div', { class: 'row', style: { 'margin-top': '10px' } }, [
            el('div', { class: 'spacer' }),
            button('以管理员身份重启', {
                appearance: 'accent',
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
            el('div', { class: 'card-sub', text: '最近 200 行' })
        ]),
        button('刷新', {
            appearance: 'outline',
            icon: 'refresh',
            onClick: () => handlers.onRefreshLog()
        })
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
    aboutCard.appendChild(el('div', { class: 'kv', style: { 'margin-top': '10px' } }, [
        el('dt', { text: '版本' }),
        el('dd', { text: data.version || '0.2.0' }),
        el('dt', { text: '界面' }),
        el('dd', { text: 'Microsoft Fluent 2 组件' }),
        el('dt', { text: 'Electron' }),
        el('dd', { text: versions.electron || '—' }),
        el('dt', { text: 'Chromium' }),
        el('dd', { text: versions.chrome || '—' }),
        el('dt', { text: '平台' }),
        el('dd', { text: data.meta ? data.meta.platforms : '—' })
    ]));
    aboutCard.appendChild(el('div', {
        class: 'tiny',
        style: { 'margin-top': '10px' },
        text: 'WiFork 只在系统路由表里添加明细路由，不修改默认路由，不装驱动，不改系统服务。'
    }));
    root.appendChild(aboutCard);
}

export { renderAbout };
