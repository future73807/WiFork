// home.js - 首页：当前状态、合并开关、生效路由

import {
    el, icon, button, accentButton, emptyState, formatTime, adapterById
} from './ui.js';

function renderStatusCard(data, handlers, options) {
    const busy = options && options.busy === true;
    const status = data.status;

    const card = el('div', { class: `card status-grid${status.active ? ' is-active' : ''}` });

    const main = el('div', { class: 'status-main' }, [
        el('div', { class: 'status-orb' }, [
            icon(status.active ? 'shield' : 'routing', 24, { px: 24, filled: status.active })
        ]),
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

    // 开关合并成一个按钮：按当前状态决定文案与动作
    let toggleBtn = null;
    toggleBtn = status.active
        ? button('关闭分流', {
            icon: 'stop',
            disabled: busy,
            onClick: () => handlers.onStop(toggleBtn)
        })
        : accentButton('开启分流', {
            icon: 'play',
            disabled: busy,
            onClick: () => handlers.onStart(toggleBtn)
        });

    card.appendChild(main);
    card.appendChild(el('div', { class: 'status-actions' }, [toggleBtn]));

    return card;
}

function renderMetrics(data) {
    const status = data.status;
    const targetNames = Array.from(new Set(status.routes.map((item) => item.interfaceIndex)))
        .map((index) => {
            const adapter = adapterById(data.adapters, index);
            return adapter ? adapter.name : `if#${index}`;
        });

    return el('div', { class: 'metric-row' }, [
        el('div', { class: 'metric' }, [
            el('div', { class: 'metric-label', text: '生效路由' }),
            el('div', { class: 'metric-value' }, [String(status.routes.length), el('small', { text: '条' })]),
            el('div', { class: 'metric-hint', text: '实际写入系统的条目，一条规则可能展开成多条' })
        ]),
        el('div', { class: 'metric' }, [
            el('div', { class: 'metric-label', text: '启用规则' }),
            el('div', { class: 'metric-value' }, [String(status.enabledRules), el('small', { text: `共 ${status.totalRules} 条` })]),
            el('div', { class: 'metric-hint', text: '规则页里勾选启用的规则数' })
        ]),
        el('div', { class: 'metric' }, [
            el('div', { class: 'metric-label', text: '目标网卡' }),
            el('div', { class: 'metric-value', style: { 'font-size': '15px' }, text: targetNames.join('、') || '未指定' }),
            el('div', { class: 'metric-hint', text: '规则指定的网卡' })
        ])
    ]);
}

function renderRoutesTable(data) {
    const status = data.status;
    if (!status.active || status.routes.length === 0) {
        return emptyState('暂无生效路由', '点击「开启分流」后，这里会列出实际写入系统的每条明细路由', 'routing');
    }

    const rows = status.routes.map((item) => {
        const adapter = adapterById(data.adapters, item.interfaceIndex);
        return el('tr', {}, [
            el('td', {}, [el('span', { class: 'mono', text: item.prefix })]),
            el('td', { text: adapter ? adapter.name : `if#${item.interfaceIndex}` }),
            el('td', { text: adapter && adapter.gateways.length > 0 ? adapter.gateways[0] : 'On-link' })
        ]);
    });

    return el('div', { class: 'table-wrap' }, [
        el('table', { class: 'table' }, [
            el('thead', {}, [
                el('tr', {}, [
                    el('th', { text: '目标' }),
                    el('th', { text: '走哪张网卡' }),
                    el('th', { text: '下一跳' })
                ])
            ]),
            el('tbody', {}, rows)
        ])
    ]);
}

function renderEmergencyCard(handlers, options) {
    const busy = options && options.busy === true;

    const card = el('div', { class: 'card' }, [
        el('div', { class: 'card-head' }, [
            el('div', {}, [
                el('div', { class: 'card-title', text: '急救重置' }),
                el('div', { class: 'card-sub', text: '路由异常、网络不通时使用：删除本程序添加的全部路由，再按最近一次备份还原' })
            ]),
            button('立即急救', {
                icon: 'flash',
                disabled: busy,
                onClick: () => handlers.onEmergency()
            })
        ]),
        el('div', { class: 'tag-row' }, [
            el('span', { class: 'tag', text: '不备份，优先恢复连通性' }),
            el('span', { class: 'tag', text: '只删本程序加的路由' }),
            el('span', { class: 'tag', text: '执行前会二次确认' })
        ])
    ]);

    return card;
}

function renderHome(root, data, handlers, options) {
    const opts = options || {};
    root.innerHTML = '';

    root.appendChild(renderStatusCard(data, handlers, opts));
    root.appendChild(renderMetrics(data));

    root.appendChild(el('div', { class: 'section-label', text: '当前生效的明细路由' }));
    root.appendChild(renderRoutesTable(data));

    root.appendChild(el('div', { class: 'section-label', text: '出问题时' }));
    root.appendChild(renderEmergencyCard(handlers, opts));

    if (data.status.backupFile) {
        root.appendChild(el('div', { class: 'tiny', style: { 'margin-top': '10px' }, text: `本次开启前的备份：${data.status.backupFile}` }));
    }
}

export { renderHome };