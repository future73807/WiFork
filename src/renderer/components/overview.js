// overview.js - 概览页：状态卡、开关按钮、指标、急救入口
// 只负责渲染，动作由 app.js 注入

import {
    el, icon, button, emptyState, formatTime, relativeTime, adapterById
} from './dom.js';

function renderMetrics(status, adapters) {
    const targetAdapters = new Set(status.routes.map((item) => item.interfaceIndex));
    const names = Array.from(targetAdapters)
        .map((index) => {
            const adapter = adapterById(adapters, index);
            return adapter ? adapter.name : `if#${index}`;
        })
        .join('、');

    return el('div', { class: 'metric-row' }, [
        el('div', { class: 'metric' }, [
            el('div', { class: 'metric-label', text: '生效路由' }),
            el('div', { class: 'metric-value' }, [
                String(status.routes.length),
                el('small', { text: '条' })
            ])
        ]),
        el('div', { class: 'metric' }, [
            el('div', { class: 'metric-label', text: '启用规则' }),
            el('div', { class: 'metric-value' }, [
                String(status.enabledRules),
                el('small', { text: `共 ${status.totalRules} 条` })
            ])
        ]),
        el('div', { class: 'metric' }, [
            el('div', { class: 'metric-label', text: '目标网卡' }),
            el('div', { class: 'metric-value', text: names || '未指定' })
        ]),
        el('div', { class: 'metric' }, [
            el('div', { class: 'metric-label', text: '开启时长' }),
            el('div', { class: 'metric-value', text: status.active ? relativeTime(status.startedAt) || '刚刚' : '未开启' })
        ])
    ]);
}

function renderStatusCard(status, handlers, options) {
    const opts = options || {};
    const busy = opts.busy === true;
    const card = el('div', { class: `card status-card${status.active ? ' is-active' : ''}` });

    const orb = el('div', { class: 'status-orb' }, [icon(status.active ? 'shield' : 'stop', 24)]);

    const main = el('div', { class: 'status-main' }, [
        orb,
        el('div', {}, [
            el('div', { class: 'status-title', text: status.active ? '分流已开启' : '分流已关闭' }),
            el('div', {
                class: 'status-desc',
                text: status.active
                    ? `${status.routes.length} 条明细路由生效中，启动于 ${formatTime(status.startedAt)}`
                    : '当前所有流量按系统默认路径转发'
            })
        ])
    ]);

    const startBtn = button('开启分流', {
        accent: true,
        large: true,
        icon: 'play',
        disabled: busy || status.active,
        onClick: () => handlers.onStart(startBtn)
    });

    const stopBtn = button('关闭分流', {
        large: true,
        icon: 'stop',
        disabled: busy || !status.active,
        onClick: () => handlers.onStop(stopBtn)
    });

    const actions = el('div', { class: 'status-actions' }, [startBtn, stopBtn]);
    card.appendChild(main);
    card.appendChild(actions);

    return card;
}

function renderEmergencyCard(handlers, busy) {
    const card = el('div', { class: 'card' });
    card.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: '急救重置' }),
            el('div', { class: 'card-sub', text: '路由异常、网络不通时使用：先删除本程序添加的全部路由，再按最近一次开启前的备份还原' })
        ]),
        button('立即急救', {
            danger: true,
            icon: 'lightning',
            disabled: busy,
            onClick: () => handlers.onEmergency()
        })
    ]));

    card.appendChild(el('div', { class: 'flags' }, [
        el('span', { class: 'flag', text: '不备份，优先恢复连通性' }),
        el('span', { class: 'flag', text: '只动本程序管理的路由' }),
        el('span', { class: 'flag', text: '执行前会二次确认' })
    ]));

    return card;
}

function renderTargetsTable(status, adapters) {
    if (!status.active || status.routes.length === 0) {
        return emptyState('暂无生效路由', '开启分流后，这里会列出每条实际生效的明细路由', 'virtual');
    }

    const rows = status.routes.map((item) => {
        const adapter = adapterById(adapters, item.interfaceIndex);
        return el('tr', {}, [
            el('td', {}, [el('span', { class: 'mono', text: item.prefix })]),
            el('td', { text: adapter ? adapter.name : `if#${item.interfaceIndex}` }),
            el('td', { text: adapter && adapter.gateways.length > 0 ? adapter.gateways[0] : 'On-link' })
        ]);
    });

    const table = el('table', { class: 'table' }, [
        el('thead', {}, [
            el('tr', {}, [
                el('th', { text: '目标前缀' }),
                el('th', { text: '走哪张网卡' }),
                el('th', { text: '下一跳' })
            ])
        ]),
        el('tbody', {}, rows)
    ]);

    return el('div', { class: 'table-wrap' }, [table]);
}

function renderOverview(root, data, handlers, options) {
    const opts = options || {};
    root.innerHTML = '';

    const status = data.status;

    root.appendChild(renderStatusCard(status, handlers, { busy: opts.busy }));

    root.appendChild(el('div', { class: 'section-label', text: '当前生效的明细路由' }));
    root.appendChild(renderTargetsTable(status, data.adapters));

    root.appendChild(el('div', { class: 'section-label', text: '应急' }));
    root.appendChild(renderEmergencyCard(handlers, opts.busy));

    if (status.backupFile) {
        root.appendChild(el('div', { class: 'tiny', style: { 'margin-top': '12px' }, text: `本次开启前的备份：${status.backupFile}` }));
    }
}

export { renderOverview };
