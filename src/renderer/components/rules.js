// rules.js - 规则与网卡页：规则列表 + 内联网卡面板 + 新增编辑表单
// 规则行按「目标 -> 网卡」两列布局，一眼看懂流量往哪走

import {
    el, icon, button, accentButton, textInput, textArea, select, toggleSwitch,
    emptyState, adapterIconName, adapterById
} from './ui.js';

const TYPE_OPTIONS = [
    { value: 'ip', label: 'IP 地址' },
    { value: 'cidr', label: '网段' },
    { value: 'domain', label: '域名' }
];

const TYPE_HINTS = {
    ip: '填 1.2.3.4 或 1.2.3.4:8080。端口只用于连通性校验，分流按 IP 生效',
    cidr: '填 1.2.3.0/24 这样的网段，会覆盖该段全部地址',
    domain: '每次开启时解析成 IPv4。服务端换 IP 后需重新开关'
};

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const CIDR = /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\/(\d{1,2})$/;
const DOMAIN = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function isValidIpv4(value) {
    if (!IPV4.test(value)) { return false; }
    return value.split('.').every((part) => Number(part) <= 255);
}

function splitHostPort(value) {
    const text = String(value || '').trim();
    const idx = text.lastIndexOf(':');
    if (idx <= 0) { return { host: text, port: 0 }; }
    const host = text.slice(0, idx);
    const portText = text.slice(idx + 1);
    if (!/^\d{1,5}$/.test(portText)) { return { host: text, port: 0 }; }
    const port = Number(portText);
    if (port < 1 || port > 65535) { return { host: text, port: 0 }; }
    return { host, port };
}

function parseTargets(text) {
    const items = String(text || '')
        .split(/[\s,;]+/)
        .map((item) => item.trim())
        .filter(Boolean);

    if (items.length === 0) {
        return { ok: false, error: '', targets: [] };
    }

    for (const item of items) {
        const { host, port } = splitHostPort(item);
        if (port === 0 && item.includes(':') && !CIDR.test(item)) {
            const rawPort = item.slice(item.lastIndexOf(':') + 1);
            if (/^\d+$/.test(rawPort) && (Number(rawPort) < 1 || Number(rawPort) > 65535)) {
                return { ok: false, error: `端口超出范围：${item}`, targets: [] };
            }
        }
        if (isValidIpv4(host)) { continue; }
        const cidrMatch = CIDR.exec(host);
        if (cidrMatch) {
            const mask = Number(cidrMatch[2]);
            if (mask > 32) { return { ok: false, error: `掩码不合法：${item}`, targets: [] }; }
            continue;
        }
        if (DOMAIN.test(host)) { continue; }
        return { ok: false, error: `格式不正确：${item}`, targets: [] };
    }

    return { ok: true, error: '', targets: items };
}

function chipClass(target) {
    const { host } = splitHostPort(target);
    if (isValidIpv4(host)) { return 'chip chip-ip'; }
    if (CIDR.test(host)) { return 'chip chip-cidr'; }
    return 'chip chip-domain';
}

/* ---------------------------------------------------------------- 规则行 */

function renderRuleRow(rule, adapters, handlers, options) {
    const busy = options && options.busy === true;
    const adapter = adapterById(adapters, rule.adapterIndex);
    const adapterMissing = rule.adapterIndex > 0 && !adapter;
    const adapterDown = adapter && !adapter.isUp;

    const row = el('div', { class: `rule-row${rule.enabled ? '' : ' is-off'}` });

    // 左：启用开关
    row.appendChild(toggleSwitch({
        checked: rule.enabled,
        disabled: busy,
        onChange: (next) => handlers.onToggle(rule, next)
    }));

    // 中：名称 + 目标
    const targetBox = el('div', {}, [
        el('div', { class: 'rule-name-line', text: rule.name }),
        el('div', { class: 'rule-targets' }, rule.targets.map((target) =>
            el('span', { class: chipClass(target), text: target })
        ))
    ]);
    if (rule.note) {
        targetBox.appendChild(el('div', { class: 'tiny', style: { 'margin-top': '4px' }, text: rule.note }));
    }
    row.appendChild(targetBox);

    // 右：目标网卡
    const adapterBox = el('div', { class: 'rule-adapter' }, [
        el('div', { class: 'rule-adapter-name', text: adapter ? adapter.name : (rule.adapterName || '未指定') })
    ]);
    if (adapterMissing) {
        adapterBox.appendChild(el('span', { class: 'tag tag-bad', text: '网卡已不存在' }));
    }
    else if (adapterDown) {
        adapterBox.appendChild(el('span', { class: 'tag tag-bad', text: '网卡未连接' }));
    }
    else if (adapter) {
        const gateway = rule.nextHop || (adapter.gateways[0] || '无网关');
        adapterBox.appendChild(el('div', { class: 'rule-adapter-detail', text: `下一跳 ${gateway}` }));
    }
    row.appendChild(adapterBox);

    // 操作
    row.appendChild(el('div', { class: 'rule-tools' }, [
        button('编辑', {
            appearance: 'subtle',
            disabled: busy,
            onClick: () => handlers.onEdit(rule)
        }),
        button('删除', {
            appearance: 'subtle',
            disabled: busy,
            onClick: () => handlers.onDelete(rule)
        })
    ]));

    return row;
}

/* ---------------------------------------------------------------- 表单 */

function renderRuleForm(adapters, draft, handlers) {
    const state = draft || { type: 'ip', targets: [], enabled: true, metric: 1 };

    const form = el('div', { class: 'form-card' });

    const nameInput = textInput({
        value: state.name || '',
        placeholder: '例如：生产环境',
        style: 'width:100%'
    });

    const typeSelect = select({
        items: TYPE_OPTIONS,
        value: state.type || 'ip',
        style: 'width:100%',
        onChange: () => {
            typeHint.textContent = TYPE_HINTS[typeSelect.value] || '';
            validate();
        }
    });

    const targetsArea = textArea({
        value: (state.targets || []).join('\n'),
        placeholder: '每行一个，也可用空格或逗号分隔\n198.51.100.10\n198.51.100.10:8080',
        style: 'width:100%;min-height:84px'
    });

    const typeHint = el('div', { class: 'field-hint', text: TYPE_HINTS[state.type || 'ip'] });
    const errorNode = el('div', { class: 'field-error' });

    const usableAdapters = (adapters || []).filter((item) => item.isUp);
    const adapterSelect = select({
        items: [
            { value: '', label: '请选择目标网卡' }
        ].concat(usableAdapters.map((adapter) => ({
            value: String(adapter.index),
            label: `${adapter.name}（${adapter.kindLabel}${adapter.gateways.length > 0 ? ' / ' + adapter.gateways[0] : ''}）`
        }))),
        value: state.adapterIndex ? String(state.adapterIndex) : '',
        style: 'width:100%'
    });

    const portInput = textInput({
        value: state.port ? String(state.port) : '',
        placeholder: '可选，用于校验连通性',
        type: 'number',
        style: 'width:100%'
    });

    const metricInput = textInput({
        value: String(state.metric || 1),
        type: 'number',
        style: 'width:100%'
    });

    const noteInput = textInput({
        value: state.note || '',
        placeholder: '可选',
        style: 'width:100%'
    });

    const enabledSwitch = toggleSwitch({ checked: state.enabled !== false, label: '启用' });

    const validate = () => {
        const result = parseTargets(targetsArea.value);
        if (result.error) {
            errorNode.textContent = result.error;
            return false;
        }
        errorNode.textContent = '';
        return result.ok;
    };

    targetsArea.addEventListener('input', validate);

    const saveBtn = accentButton('保存', {
        icon: 'save',
        onClick: async () => {
            const parsed = parseTargets(targetsArea.value);
            if (!parsed.ok) {
                errorNode.textContent = parsed.error || '至少填一个目标';
                return;
            }

            const adapterIndex = Number(adapterSelect.value);
            if (!adapterIndex) {
                errorNode.textContent = '请选择目标网卡';
                return;
            }

            const port = Number(portInput.value);
            if (portInput.value && (port < 1 || port > 65535)) {
                errorNode.textContent = '端口需在 1 到 65535 之间';
                return;
            }

            const adapter = adapterById(adapters, adapterIndex);
            saveBtn.setLoading(true, '保存中');
            try {
                await handlers.onSave({
                    id: state.id || '',
                    name: nameInput.value.trim() || parsed.targets[0],
                    enabled: enabledSwitch.checked !== false,
                    type: typeSelect.value,
                    targets: parsed.targets,
                    port: Number.isFinite(port) && port > 0 ? port : 0,
                    adapterIndex,
                    adapterName: adapter ? adapter.name : '',
                    nextHop: adapter && adapter.gateways.length > 0 ? adapter.gateways[0] : '',
                    metric: Number(metricInput.value) > 0 ? Number(metricInput.value) : 1,
                    note: noteInput.value.trim()
                });
            }
            finally {
                saveBtn.setLoading(false);
            }
        }
    });

    form.appendChild(el('div', { class: 'card-head' }, [
        el('div', {}, [
            el('div', { class: 'card-title', text: state.id ? '编辑规则' : '新增规则' }),
            el('div', { class: 'card-sub', text: '左侧填目标，右侧选目标网卡' })
        ]),
        el('div', { class: 'row' }, [enabledSwitch])
    ]));

    form.appendChild(el('div', { class: 'form-grid' }, [
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '规则名称' }),
            nameInput
        ]),
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '类型' }),
            typeSelect
        ]),
        el('div', { class: 'field span-2' }, [
            el('label', { class: 'field-label', text: '目标地址' }),
            targetsArea,
            typeHint,
            errorNode
        ]),
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '走哪张网卡' }),
            adapterSelect,
            el('div', { class: 'field-hint', text: usableAdapters.length === 0 ? '当前没有已连接的网卡' : `可用 ${usableAdapters.length} 张` })
        ]),
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '校验端口' }),
            portInput,
            el('div', { class: 'field-hint', text: '仅用于连通性校验' })
        ]),
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '路由度量' }),
            metricInput,
            el('div', { class: 'field-hint', text: '越小优先级越高' })
        ]),
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '备注' }),
            noteInput
        ])
    ]));

    form.appendChild(el('div', { class: 'form-actions' }, [
        button('取消', { onClick: () => handlers.onCancel() }),
        saveBtn
    ]));

    return form;
}

/* ---------------------------------------------------------------- 网卡面板 */

function renderAdapterCard(adapter, usedIndexes, handlers) {
    const isUsed = usedIndexes.has(adapter.index);

    const card = el('div', {
        class: `adapter-card${adapter.isUp ? ' is-up' : ''}${isUsed ? ' is-used' : ''}`
    });

    card.appendChild(el('div', { class: 'adapter-head' }, [
        el('div', { class: 'adapter-icon' }, [icon(adapterIconName(adapter), 17)]),
        el('div', { class: 'adapter-name-box' }, [
            el('div', { class: 'adapter-name', text: adapter.name }),
            el('div', { class: 'adapter-desc', title: adapter.description, text: adapter.description || '无描述' })
        ])
    ]));

    card.appendChild(el('div', { class: 'adapter-stats' }, [
        el('div', { class: 'adapter-stat' }, [
            el('span', { text: 'IPv4' }),
            el('b', { text: adapter.ipv4.length > 0 ? adapter.ipv4.join(', ') : '未分配' })
        ]),
        el('div', { class: 'adapter-stat' }, [
            el('span', { text: '网关' }),
            el('b', { text: adapter.gateways.length > 0 ? adapter.gateways.join(', ') : '无' })
        ]),
        el('div', { class: 'adapter-stat' }, [
            el('span', { text: '速度' }),
            el('b', { text: adapter.linkSpeed || '—' })
        ]),
        el('div', { class: 'adapter-stat' }, [
            el('span', { text: '索引' }),
            el('b', { text: String(adapter.index) })
        ])
    ]));

    const tags = el('div', { class: 'tag-row' }, [
        el('span', { class: `tag${adapter.isUp ? ' tag-ok' : ''}`, text: adapter.isUp ? '已连接' : adapter.status }),
        el('span', { class: 'tag', text: adapter.kindLabel }),
        isUsed ? el('span', { class: 'tag tag-accent', text: '规则在用' }) : null
    ]);
    card.appendChild(tags);

    if (handler_use_available(adapter, handlers)) {
        card.appendChild(el('div', { class: 'row' }, [
            el('div', { class: 'spacer' }),
            button('用它新建规则', {
                appearance: 'subtle',
                onClick: () => handlers.onUse(adapter)
            })
        ]));
    }

    return card;
}

function handler_use_available(adapter, handlers) {
    return Boolean(handlers && typeof handlers.onUse === 'function' && adapter.usable);
}

/* ---------------------------------------------------------------- 页面 */

function renderRules(root, data, handlers, options) {
    const opts = options || {};
    root.innerHTML = '';

    const ruleCount = data.rules.length;
    const enabledCount = data.rules.filter((item) => item.enabled).length;

    // 顶部工具栏
    root.appendChild(el('div', { class: 'row', style: { 'margin-bottom': '12px' } }, [
        accentButton('新增规则', {
            icon: 'plus',
            disabled: opts.busy === true,
            onClick: () => handlers.onCreate()
        }),
        el('div', { class: 'spacer' }),
        el('div', { class: 'tiny', text: `共 ${ruleCount} 条规则，启用 ${enabledCount} 条` })
    ]));

    // 表单
    if (opts.editing && opts.draft) {
        root.appendChild(renderRuleForm(data.adapters, opts.draft, handlers));
    }

    // 规则列表
    if (ruleCount === 0) {
        root.appendChild(emptyState(
            '还没有规则',
            '点「新增规则」，填要访问的地址，再选它应该走哪张网卡。其余流量不受影响。',
            'bolt'
        ));
    }
    else {
        const list = el('div', { class: 'rule-list' });
        for (const rule of data.rules) {
            list.appendChild(renderRuleRow(rule, data.adapters, handlers, { busy: opts.busy }));
        }
        root.appendChild(list);
    }

    // 网卡面板
    const usedIndexes = new Set(data.rules.map((item) => item.adapterIndex).filter(Boolean));
    const physical = data.adapters.filter((item) => item.category === 'physical');
    const virtual = data.adapters.filter((item) => item.category !== 'physical');

    root.appendChild(el('div', { class: 'section-label' }, [
        el('span', { text: `本机网卡（物理 ${physical.length} 张，虚拟 ${virtual.length} 张）` })
    ]));

    const grid = el('div', { class: 'adapter-grid' });
    for (const adapter of physical) {
        grid.appendChild(renderAdapterCard(adapter, usedIndexes, handlers));
    }
    root.appendChild(grid);

    if (virtual.length > 0) {
        const details = el('details', { style: { 'margin-top': '12px' } }, [
            el('summary', {
                class: 'tiny',
                style: { cursor: 'default', 'padding': '6px 0' },
                text: `展开查看 ${virtual.length} 张虚拟 / 系统网卡`
            })
        ]);
        const virtualGrid = el('div', { class: 'adapter-grid', style: { 'margin-top': '8px' } });
        for (const adapter of virtual) {
            virtualGrid.appendChild(renderAdapterCard(adapter, usedIndexes, handlers));
        }
        details.appendChild(virtualGrid);
        root.appendChild(details);
    }
}

export { renderRules, parseTargets };
