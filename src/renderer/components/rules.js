// rules.js - 规则与网卡页：规则列表 + 网卡分组 + 弹窗表单
// 规则行按「目标 -> 网卡」两列布局，表单走弹窗，网卡按物理/虚拟分组折叠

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
    ip: '填 198.51.100.10 或 198.51.100.10:8080。端口只用于连通性校验，分流按 IP 生效',
    cidr: '填 198.51.100.0/24 这样的网段，会覆盖该段全部地址',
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
            if (Number(cidrMatch[2]) > 32) { return { ok: false, error: `掩码不合法：${item}`, targets: [] }; }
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

    row.appendChild(toggleSwitch({
        checked: rule.enabled,
        disabled: busy,
        onChange: (next) => handlers.onToggle(rule, next)
    }));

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
        adapterBox.appendChild(el('div', {
            class: 'rule-adapter-detail',
            text: `下一跳 ${rule.nextHop || adapter.gateways[0] || '无网关'}`
        }));
    }
    row.appendChild(adapterBox);

    row.appendChild(el('div', { class: 'rule-tools' }, [
        button('编辑', {
            appearance: 'outline',
            size: 'small',
            disabled: busy,
            onClick: () => handlers.onEdit(rule)
        }),
        button('删除', {
            appearance: 'outline',
            size: 'small',
            disabled: busy,
            onClick: () => handlers.onDelete(rule)
        })
    ]));

    return row;
}

/* ---------------------------------------------------------------- 弹窗表单 */

// 弹窗内的表单：由 app.js 的对话框承载，这里只产出内容与动作
function renderRuleForm(adapters, draft, handlers) {
    const state = draft || { type: 'ip', targets: [], enabled: true, metric: 1 };

    const values = {
        name: state.name || '',
        targets: (state.targets || []).join('\n'),
        port: state.port ? String(state.port) : '',
        metric: String(state.metric || 1),
        note: state.note || ''
    };

    const body = el('div', { class: 'form-body' });

    const nameInput = textInput({
        value: values.name,
        placeholder: '例如：生产环境',
        onInput: (event) => { values.name = event.target.value; }
    });

    const typeSelect = select({
        items: TYPE_OPTIONS,
        value: state.type || 'ip',
        onChange: () => {
            typeHint.textContent = TYPE_HINTS[typeSelect.value] || '';
            validate();
        }
    });

    const targetsArea = textArea({
        value: values.targets,
        placeholder: '每行一个，也可用空格或逗号分隔\n198.51.100.10\n198.51.100.11:8080',
        rows: 3,
        onInput: (event) => { values.targets = event.target.value; validate(); }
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
        value: state.adapterIndex ? String(state.adapterIndex) : ''
    });

    const portInput = textInput({
        value: values.port,
        placeholder: '可选',
        type: 'number',
        onInput: (event) => { values.port = event.target.value; }
    });

    const metricInput = textInput({
        value: values.metric,
        type: 'number',
        onInput: (event) => { values.metric = event.target.value; }
    });

    const noteInput = textInput({
        value: values.note,
        placeholder: '可选',
        onInput: (event) => { values.note = event.target.value; }
    });

    const enabledSwitch = toggleSwitch({ checked: state.enabled !== false, label: '启用' });

    const validate = () => {
        const result = parseTargets(values.targets);
        errorNode.textContent = result.error || '';
        return result.ok;
    };

    body.appendChild(el('div', { class: 'form-grid' }, [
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

    // 提交：返回规则对象或错误
    const submit = () => {
        const parsed = parseTargets(values.targets);
        if (!parsed.ok) {
            errorNode.textContent = parsed.error || '至少填一个目标';
            return { ok: false };
        }

        const adapterIndex = Number(adapterSelect.value);
        if (!adapterIndex) {
            errorNode.textContent = '请选择目标网卡';
            return { ok: false };
        }

        const port = Number(values.port);
        if (values.port && (port < 1 || port > 65535)) {
            errorNode.textContent = '端口需在 1 到 65535 之间';
            return { ok: false };
        }

        const adapter = adapterById(adapters, adapterIndex);
        return {
            ok: true,
            rule: {
                id: state.id || '',
                name: String(values.name || '').trim() || parsed.targets[0],
                enabled: enabledSwitch.checked !== false,
                type: typeSelect.value,
                targets: parsed.targets,
                port: Number.isFinite(port) && port > 0 ? port : 0,
                adapterIndex,
                adapterName: adapter ? adapter.name : '',
                nextHop: adapter && adapter.gateways.length > 0 ? adapter.gateways[0] : '',
                metric: Number(values.metric) > 0 ? Number(values.metric) : 1,
                note: String(values.note || '').trim()
            }
        };
    };

    return { node: body, submit, enabledSwitch, isEditing: Boolean(state.id) };
}

/* ---------------------------------------------------------------- 网卡 */

function renderAdapterCard(adapter, usedIndexes, handlers) {
    const isUsed = usedIndexes.has(adapter.index);

    const card = el('div', {
        class: `adapter-card${adapter.isUp ? ' is-up' : ''}${isUsed ? ' is-used' : ''}`
    });

    // 标题行：图标 + 名称 + 描述
    card.appendChild(el('div', { class: 'adapter-head' }, [
        el('div', { class: 'adapter-icon' }, [icon(adapterIconName(adapter), 17)]),
        el('div', { class: 'adapter-name-box' }, [
            el('div', { class: 'adapter-name', text: adapter.name }),
            el('div', { class: 'adapter-desc', title: adapter.description, text: adapter.description || '无描述' })
        ])
    ]));

    // 铭牌行：状态、类型、在用标记，末尾跟一个小巧的新建入口
    const tagRow = el('div', { class: 'tag-row' }, [
        el('span', { class: `tag${adapter.isUp ? ' tag-ok' : ''}`, text: adapter.isUp ? '已连接' : adapter.status }),
        el('span', { class: 'tag', text: adapter.kindLabel }),
        isUsed ? el('span', { class: 'tag tag-accent', text: '规则在用' }) : null
    ]);

    if (adapter.usable && typeof handlers.onUse === 'function') {
        tagRow.appendChild(button('用它新建规则', {
            appearance: 'subtle',
            size: 'small',
            title: `用 ${adapter.name} 新建规则`,
            onClick: () => handlers.onUse(adapter)
        }));
    }

    card.appendChild(tagRow);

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

    return card;
}

function renderAdapterGroup(title, items, usedIndexes, handlers) {
    if (items.length === 0) { return null; }

    const grid = el('div', { class: 'adapter-grid' });
    for (const adapter of items) {
        grid.appendChild(renderAdapterCard(adapter, usedIndexes, handlers));
    }

    return el('div', { class: 'adapter-group' }, [
        el('div', { class: 'adapter-group-title' }, [
            el('span', { text: title }),
            el('span', { class: 'adapter-group-count', text: `${items.length} 张` })
        ]),
        grid
    ]);
}

/* ---------------------------------------------------------------- 页面 */

function renderRules(root, data, handlers, options) {
    const opts = options || {};
    root.innerHTML = '';

    const ruleCount = data.rules.length;
    const enabledCount = data.rules.filter((item) => item.enabled).length;

    root.appendChild(el('div', { class: 'rule-toolbar' }, [
        accentButton('新增规则', {
            icon: 'add',
            disabled: opts.busy === true,
            onClick: () => handlers.onCreate()
        }),
        el('div', { class: 'spacer' }),
        el('div', { class: 'tiny', text: `共 ${ruleCount} 条规则，启用 ${enabledCount} 条` })
    ]));

    if (ruleCount === 0) {
        root.appendChild(emptyState(
            '还没有规则',
            '点「新增规则」，填要访问的地址，再选它应该走哪张网卡。其余流量不受影响。',
            'flash'
        ));
    }
    else {
        const list = el('div', { class: 'rule-list' });
        for (const rule of data.rules) {
            list.appendChild(renderRuleRow(rule, data.adapters, handlers, { busy: opts.busy }));
        }
        root.appendChild(list);
    }

    // 网卡：物理优先直接展示，虚拟折叠
    const usedIndexes = new Set(data.rules.map((item) => item.adapterIndex).filter(Boolean));
    const physical = data.adapters.filter((item) => item.category === 'physical');
    const virtual = data.adapters.filter((item) => item.category !== 'physical');

    root.appendChild(el('div', { class: 'section-label is-spaced', text: `本机网卡（物理 ${physical.length} 张，虚拟 ${virtual.length} 张）` }));

    const physicalGroup = renderAdapterGroup('物理网卡', physical, usedIndexes, handlers);
    if (physicalGroup) { root.appendChild(physicalGroup); }
    else {
        root.appendChild(emptyState('没有物理网卡', '请确认网卡驱动正常', 'plug'));
    }

    if (virtual.length > 0) {
        const details = el('details', { class: 'adapter-virtual' }, [
            el('summary', { text: `虚拟 / 系统网卡（${virtual.length} 张）` })
        ]);
        const grid = el('div', { class: 'adapter-grid', style: { 'margin-top': '10px' } });
        for (const adapter of virtual) {
            grid.appendChild(renderAdapterCard(adapter, usedIndexes, handlers));
        }
        details.appendChild(grid);
        root.appendChild(details);
    }
}

export { renderRules, renderRuleForm, parseTargets };