// backups.js - 备份页：列表、手动备份、恢复
// 恢复前二次确认，并提示只影响本程序管理的路由

import { el, button, emptyState, formatTime } from './dom.js';

const REASON_LABELS = {
    start: '开启前',
    stop: '关闭前',
    manual: '手动',
    restore: '恢复前',
    emergency: '急救'
};

function renderBackups(root, data, handlers, options) {
    const opts = options || {};
    root.innerHTML = '';

    const toolbar = el('div', { class: 'row', style: { 'margin-bottom': '12px' } }, [
        button('立即备份', {
            accent: true,
            icon: 'backup',
            disabled: opts.busy === true,
            onClick: () => handlers.onCreate()
        }),
        button('打开备份目录', {
            ghost: true,
            icon: 'folder',
            disabled: opts.busy === true,
            onClick: () => handlers.onOpenFolder()
        }),
        el('div', { class: 'spacer' }),
        el('div', { class: 'tiny', text: `共 ${data.backups.length} 个备份` })
    ]);
    root.appendChild(toolbar);

    if (!data.backups || data.backups.length === 0) {
        root.appendChild(emptyState(
            '还没有备份',
            '每次开启与关闭分流前都会自动备份完整路由表，也可以点击「立即备份」手动创建。',
            'backup'
        ));
        return;
    }

    const rows = data.backups.map((item) => {
        const restoreBtn = button('恢复', {
            small: true,
            disabled: opts.busy === true,
            onClick: () => handlers.onRestore(item)
        });

        return el('tr', {}, [
            el('td', {}, [el('span', { class: 'mono', text: item.file })]),
            el('td', { text: REASON_LABELS[item.reason] || item.reason || '—' }),
            el('td', { text: String(item.count) }),
            el('td', { text: formatTime(item.createdAt) }),
            el('td', { class: 'col-actions' }, [restoreBtn])
        ]);
    });

    const table = el('table', { class: 'table' }, [
        el('thead', {}, [
            el('tr', {}, [
                el('th', { text: '文件名' }),
                el('th', { text: '触发原因' }),
                el('th', { text: '路由条数' }),
                el('th', { text: '创建时间' }),
                el('th', { class: 'col-actions', text: '操作' })
            ])
        ]),
        el('tbody', {}, rows)
    ]);

    root.appendChild(el('div', { class: 'table-wrap' }, [table]));
    root.appendChild(el('div', { class: 'tiny', style: { 'margin-top': '12px' }, text: '备份位置：程序目录下 backups 文件夹，内容为完整 IPv4 路由表快照' }));
}

export { renderBackups, REASON_LABELS };
