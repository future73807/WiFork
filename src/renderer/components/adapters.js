// adapters.js - 网卡页：全部网卡，区分物理/虚拟，可一键设为规则目标
// 目标网卡高亮显示，便于确认规则是否落到正确网卡

import { el, icon, button, emptyState, adapterIconName } from './dom.js';

function renderAdapterCard(adapter, options) {
    const opts = options || {};
    const isTarget = opts.targetIndexes instanceof Set && opts.targetIndexes.has(adapter.index);

    const cls = ['adapter-card'];
    if (adapter.isUp) { cls.push('is-up'); }
    if (isTarget) { cls.push('is-target'); }

    const card = el('div', { class: cls.join(' ') });

    const head = el('div', { class: 'adapter-head' }, [
        el('div', { class: 'adapter-title' }, [
            el('div', { class: 'adapter-icon' }, [icon(adapterIconName(adapter), 18)]),
            el('div', { style: { 'min-width': '0' } }, [
                el('div', { class: 'adapter-name', text: adapter.name }),
                el('div', { class: 'adapter-desc', title: adapter.description, text: adapter.description || '无描述' })
            ])
        ]),
        el('div', { class: 'adapter-tags' }, [
            el('span', { class: `flag${adapter.isUp ? ' flag-ok' : ''}`, text: adapter.isUp ? '已连接' : adapter.status }),
            el('span', { class: 'flag', text: adapter.kindLabel })
        ])
    ]);

    card.appendChild(head);

    const stats = el('div', { class: 'adapter-stats' }, [
        el('div', { class: 'adapter-stat' }, [
            el('span', { text: '索引' }),
            el('span', { text: String(adapter.index) })
        ]),
        el('div', { class: 'adapter-stat' }, [
            el('span', { text: '速度' }),
            el('span', { text: adapter.linkSpeed || '—' })
        ]),
        el('div', { class: 'adapter-stat', style: { 'grid-column': 'span 2' } }, [
            el('span', { text: 'IPv4' }),
            el('span', { text: adapter.ipv4.length > 0 ? adapter.ipv4.join(', ') : '未分配' })
        ]),
        el('div', { class: 'adapter-stat', style: { 'grid-column': 'span 2' } }, [
            el('span', { text: '网关' }),
            el('span', { text: adapter.gateways.length > 0 ? adapter.gateways.join(', ') : '无' })
        ]),
        el('div', { class: 'adapter-stat', style: { 'grid-column': 'span 2' } }, [
            el('span', { text: 'MAC' }),
            el('span', { text: adapter.mac || '—' })
        ])
    ]);

    card.appendChild(stats);

    const flags = el('div', { class: 'flags' }, [
        el('span', { class: `flag${adapter.isPhysical ? ' flag-ok' : ''}`, text: adapter.isPhysical ? '物理网卡' : (adapter.isVirtual ? '虚拟网卡' : '其他') }),
        isTarget ? el('span', { class: 'flag flag-ok', text: '已被规则使用' }) : null,
        adapter.usable ? el('span', { class: 'flag', text: '可作为分流目标' }) : el('span', { class: 'flag', text: '不可作为分流目标' })
    ]);
    card.appendChild(flags);

    if (opts.onUse && adapter.usable) {
        card.appendChild(el('div', { class: 'row', style: { 'margin-top': '4px' } }, [
            el('div', { class: 'spacer' }),
            button('用它新建规则', {
                small: true,
                onClick: () => opts.onUse(adapter)
            })
        ]));
    }

    return card;
}

function renderAdapters(root, data, handlers) {
    root.innerHTML = '';

    const targetIndexes = new Set();
    for (const rule of data.rules || []) {
        if (rule.adapterIndex) { targetIndexes.add(rule.adapterIndex); }
    }

    const adapters = data.adapters || [];
    const physical = adapters.filter((item) => item.category === 'physical');
    const virtual = adapters.filter((item) => item.category === 'virtual');
    const others = adapters.filter((item) => item.category !== 'physical' && item.category !== 'virtual');

    const summary = el('div', { class: 'row', style: { 'margin-bottom': '12px' } }, [
        el('div', { class: 'tiny', text: `共 ${adapters.length} 张网卡：物理 ${physical.length}，虚拟 ${virtual.length}，其他 ${others.length}` }),
        el('div', { class: 'spacer' }),
        button('刷新', {
            small: true,
            icon: 'refresh',
            onClick: () => handlers.onRefresh()
        })
    ]);
    root.appendChild(summary);

    if (physical.length === 0) {
        root.appendChild(emptyState('没有物理网卡', '请确认网卡驱动正常，或点击刷新重新读取', 'ethernet'));
    }
    else {
        root.appendChild(el('div', { class: 'section-label', text: '物理网卡' }));
        const grid = el('div', { class: 'adapter-grid' });
        for (const adapter of physical) {
            grid.appendChild(renderAdapterCard(adapter, {
                targetIndexes,
                onUse: handlers.onUse
            }));
        }
        root.appendChild(grid);
    }

    if (virtual.length > 0) {
        root.appendChild(el('div', { class: 'section-label', text: '虚拟网卡' }));
        const grid = el('div', { class: 'adapter-grid' });
        for (const adapter of virtual) {
            grid.appendChild(renderAdapterCard(adapter, { targetIndexes }));
        }
        root.appendChild(grid);
    }

    if (others.length > 0) {
        root.appendChild(el('div', { class: 'section-label', text: '其他' }));
        const grid = el('div', { class: 'adapter-grid' });
        for (const adapter of others) {
            grid.appendChild(renderAdapterCard(adapter, { targetIndexes }));
        }
        root.appendChild(grid);
    }
}

export { renderAdapters };
