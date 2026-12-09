// backups.js - 备份页：列表、手动备份、恢复

import { el, button, accentButton, emptyState, formatTime } from './ui.js';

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

    root.appendChild(el('div', { class: 'row', style: { 'margin-bottom': '12px' } }, [
        el('div', { class: 'tiny', text: `共 ${data.backups.length} 个备份` }),
        el('div', { class: 'spacer' }),
        accentButton('立即备份', {
            icon: 'save',
            disabled: opts.busy === true,
            onClick: () => handlers.onCreate()
        }),
        button('打开备份目录', {
            appearance: 'outline',
            icon: 'folder',
            disabled: opts.busy === true,
            onClick: () => handlers.onOpenFolder()
        })
    ]));

    if (data.backups.length === 0) {
        root.appendChild(emptyState(
            '还没有备份',
            '每次开启与关闭分流前都会自动备份完整路由表，也可以点「立即备份」手动创建。',
            'save'
        ));
        return;
    }

    const rows = data.backups.map((item) => el('tr', {}, [
        el('td', {}, [el('span', { class: 'mono', text: item.file })]),
        el('td', { text: REASON_LABELS[item.reason] || item.reason || '—' }),
        el('td', { text: String(item.count) }),
        el('td', { text: formatTime(item.createdAt) }),
        el('td', { class: 'col-actions' }, [
            button('恢复', {
                appearance: 'outline',
                size: 'small',
                icon: 'restore',
                disabled: opts.busy === true,
                onClick: () => handlers.onRestore(item)
            })
        ])
    ]));

    root.appendChild(el('div', { class: 'table-wrap' }, [
        el('table', { class: 'table' }, [
            el('thead', {}, [
                el('tr', {}, [
                    el('th', { text: '文件' }),
                    el('th', { text: '触发' }),
                    el('th', { text: '路由条数' }),
                    el('th', { text: '时间' }),
                    el('th', { class: 'col-actions', text: '操作' })
                ])
            ]),
            el('tbody', {}, rows)
        ])
    ]));

    root.appendChild(el('div', {
        class: 'tiny',
        style: { 'margin-top': '10px' },
        text: '恢复只会补充缺失的路由条目，不会删除现有路由。若怀疑路由已错乱，请先用首页的急救重置。'
    }));
}

export { renderBackups };
