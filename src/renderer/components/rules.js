// rules.js - 分流规则页：列表、表单编辑、校验
// 表单走内联卡片，不弹独立窗口，避免焦点丢失

import {
    el, icon, button, toggleSwitch, emptyState, adapterById
} from './dom.js';

const TYPE_LABELS = {
    ip: 'IP 地址',
    cidr: '网段',
    domain: '域名'
};

const TYPE_HINTS = {
    ip: '支持 1.2.3.4 或 1.2.3.4:8080，端口只用于连通性校验',
    cidr: '形如 198.51.100.0/24，会覆盖该网段全部地址',
    domain: '每次开启时解析为 IPv4 逐条加路由，解析变化需重新开启'
};

// 前端校验，与主进程的校验规则保持一致
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const CIDR = /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\/(\d{1,2})$/;
const DOMAIN = /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

function isValidIpv4(value) {
    if (!IPV4.test(value)) { return false; }
    return value.split('.').every((part) => Number(part) <= 255);
}

function splitHostPort(value) {
    const trimmed = String(value || '').trim();
    const idx = trimmed.lastIndexOf(':');
    if (idx <= 0) { return { host: trimmed, port: 0 }; }
    const host = trimmed.slice(0, idx);
    const portText = trimmed.slice(idx + 1);
    if (!/^\d{1,5}$/.test(portText)) { return { host: trimmed, port: 0 }; }
    const port = Number(portText);
    if (port < 1 || port > 65535) { return { host: trimmed, port: 0 }; }
    return { host, port };
}

function validateTargets(type, text) {
    const lines = String(text || '')
        .split(/[\s,;]+/)
        .map((item) => item.trim())
        .filter(Boolean);

    if (lines.length === 0) { return { ok: false, error: '至少填写一个目标', targets: [] }; }

    for (const line of lines) {
        const { host, port } = splitHostPort(line);
        if (port === 0 && line.includes(':') && !CIDR.test(line)) {
            // 排除 IPv6，也排除写了非法端口的情况
            const rawPort = line.slice(line.lastIndexOf(':') + 1);
            if (/^\d+$/.test(rawPort) && (Number(rawPort) < 1 || Number(rawPort) > 65535)) {
                return { ok: false, error: `端口不合法：${line}`, targets: [] };
            }
        }
        if (isValidIpv4(host)) { continue; }
        if (CIDR.test(host)) {
            const mask = Number(host.split('/')[1]);
            if (mask < 0 || mask > 32) { return { ok: false, error: `掩码不合法：${line}`, targets: [] }; }
            continue;
        }
        if (DOMAIN.test(host)) { continue; }
        return { ok: false, error: `格式不正确：${line}`, targets: [] };
    }

    return { ok: true, error: '', targets: lines };
}

function chipClass(target) {
    const { host } = splitHostPort(target);
    if (isValidIpv4(host)) { return 'chip chip-ip'; }
    if (CIDR.test(host)) { return 'chip chip-cidr'; }
    return 'chip chip-domain';
}

function renderRuleCard(rule, adapters, handlers, options) {
    const opts = options || {};
    const adapter = adapterById(adapters, rule.adapterIndex);
    const card = el('div', { class: `rule-card${rule.enabled ? ' is-enabled' : ''}` });

    const head = el('div', { class: 'rule-head' }, [
        el('div', {}, [
            el('div', { class: 'rule-name' }, [
                el('span', { text: rule.name }),
                el('span', { class: 'badge', text: TYPE_LABELS[rule.type] || rule.type }),
                rule.type === 'cidr' ? el('span', { class: 'badge badge-warning', text: '整段' }) : null,
                !rule.enabled ? el('span', { class: 'badge', text: '已停用' }) : null,
                rule.port ? el('span', { class: 'badge badge-accent', text: `校验端口 ${rule.port}` }) : null
            ]),
            el('div', { class: 'rule-targets' }, rule.targets.map((target) =>
                el('span', { class: chipClass(target), text: target })
            ))
        ]),
        el('div', { class: 'rule-actions' }, [
            toggleSwitch(rule.enabled, (next) => handlers.onToggle(rule, next), {
                disabled: opts.busy === true
            }),
            button('编辑', {
                small: true,
                disabled: opts.busy === true,
                onClick: () => handlers.onEdit(rule)
            }),
            button('删除', {
                small: true,
                ghost: true,
                disabled: opts.busy === true,
                onClick: () => handlers.onDelete(rule)
            })
        ])
    ]);

    card.appendChild(head);

    const meta = el('div', { class: 'rule-meta' }, [
        el('span', {}, [el('span', { text: '目标网卡 ' }), el('b', { text: adapter ? adapter.name : (rule.adapterName || '未指定') })]),
        el('span', {}, [el('span', { text: '下一跳 ' }), el('b', { text: rule.nextHop || (adapter && adapter.gateways[0]) || '自动' })]),
        el('span', {}, [el('span', { text: '度量 ' }), el('b', { text: String(rule.metric || 1) })])
    ]);

    if (adapter && !adapter.isUp) {
        meta.appendChild(el('span', {}, [el('span', { class: 'badge badge-danger', text: '网卡未连接' })]));
    }
    if (!adapter && rule.adapterIndex) {
        meta.appendChild(el('span', {}, [el('span', { class: 'badge badge-danger', text: '网卡已失效' })]));
    }

    card.appendChild(meta);

    if (rule.note) {
        card.appendChild(el('div', { class: 'rule-note', text: rule.note }));
    }

    return card;
}

function renderRuleForm(adapters, draft, handlers) {
    const state = draft || { type: 'ip', targets: [], enabled: true, metric: 1, port: 0 };

    const form = el('div', { class: 'card' });

    const nameInput = el('input', {
        class: 'textbox',
        type: 'text',
        placeholder: '例如：DEMO-生产',
        value: state.name || ''
    });

    const typeSelect = el('select', { class: 'select' }, [
        el('option', { value: 'ip', text: 'IP 地址（含 ip:端口）' }),
        el('option', { value: 'cidr', text: '网段' }),
        el('option', { value: 'domain', text: '域名' })
    ]);
    typeSelect.value = state.type || 'ip';

    const targetsInput = el('textarea', {
        class: 'textarea',
        placeholder: '每行一个，或用空格/逗号分隔\n198.51.100.10\n198.51.100.10:8080'
    });
    targetsInput.value = (state.targets || []).join('\n');

    const typeHint = el('div', { class: 'field-hint', text: TYPE_HINTS[typeSelect.value] });

    const adapterSelect = el('select', { class: 'select' });
    const usableAdapt = (adapters || []).filter((item) => item.isUp);
    adapterSelect.appendChild(el('option', { value: '', text: '请选择目标网卡' }));
    for (const adapter of usableAdapt) {
        adapterSelect.appendChild(el('option', {
            value: String(adapter.index),
            text: `${adapter.name}（${adapter.kindLabel}${adapter.gateways.length > 0 ? ' · ' + adapter.gateways[0] : ' · 无网关'}）`
        }));
    }
    if (state.adapterIndex) { adapterSelect.value = String(state.adapterIndex); }

    const portInput = el('input', {
        class: 'textbox',
        type: 'number',
        min: '0',
        max: '65535',
        placeholder: '可选，用于连通性校验',
        value: state.port ? String(state.port) : ''
    });

    const metricInput = el('input', {
        class: 'textbox',
        type: 'number',
        min: '1',
        max: '9999',
        value: String(state.metric || 1)
    });

    const noteInput = el('input', {
        class: 'textbox',
        type: 'text',
        placeholder: '可选备注',
        value: state.note || ''
    });

    const errorNode = el('div', { class: 'field-error' });

    const enabledToggle = toggleSwitch(state.enabled !== false, () => { /* 保存时读取 */ }, {
        label: '启用这条规则'
    });

    // 目标输入实时校验
    const validate = () => {
        const result = validateTargets(typeSelect.value === 'domain' ? 'example.com' : targetsInput.value, targetsInput.value);
        const text = targetsInput.value.trim();
        if (!text) {
            errorNode.textContent = '';
            targetsInput.classList.remove('is-invalid');
            return;
        }
        const checked = validateTargets(typeSelect.value, targetsInput.value);
        if (!checked.ok) {
            errorNode.textContent = checked.error;
            targetsInput.classList.add('is-invalid');
        }
        else {
            errorNode.textContent = '';
            targetsInput.classList.remove('is-invalid');
        }
        return result;
    };

    targetsInput.addEventListener('input', validate);

    typeSelect.addEventListener('change', () => {
        typeHint.textContent = TYPE_HINTS[typeSelect.value];
        validate();
    });

    const saveBtn = button('保存规则', {
        accent: true,
        icon: 'save',
        onClick: async () => {
            const checked = validateTargets(typeSelect.value, targetsInput.value);
            if (!checked.ok) {
                errorNode.textContent = checked.error;
                targetsInput.classList.add('is-invalid');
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
            const payload = {
                id: state.id || '',
                name: nameInput.value.trim() || checked.targets[0],
                enabled: enabledToggle.classList.contains('is-on'),
                type: typeSelect.value,
                targets: checked.targets,
                port: Number.isFinite(port) && port > 0 ? port : 0,
                adapterIndex,
                adapterName: adapter ? adapter.name : '',
                nextHop: adapter && adapter.gateways.length > 0 ? adapter.gateways[0] : '',
                metric: Number(metricInput.value) > 0 ? Number(metricInput.value) : 1,
                note: noteInput.value.trim()
            };

            saveBtn.setLoading(true, '保存中');
            try {
                await handlers.onSave(payload);
            } finally {
                saveBtn.setLoading(false);
            }
        }
    });

    const cancelBtn = button('取消', {
        onClick: () => handlers.onCancel()
    });

    form.appendChild(el('div', { class: 'card-head' }, [
        el('div', { class: 'card-title', text: state.id ? '编辑规则' : '新增规则' }),
        enabledToggle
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
            targetsInput,
            typeHint,
            errorNode
        ]),
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '目标网卡' }),
            adapterSelect,
            el('div', { class: 'field-hint', text: usableAdapt.length === 0 ? '当前没有已连接的网卡' : `共 ${usableAdapt.length} 张可用` })
        ]),
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '校验端口' }),
            portInput,
            el('div', { class: 'field-hint', text: '仅用于连通性校验与展示，路由按 IP 生效' })
        ]),
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '路由度量' }),
            metricInput,
            el('div', { class: 'field-hint', text: '越小优先级越高，默认 1' })
        ]),
        el('div', { class: 'field' }, [
            el('label', { class: 'field-label', text: '备注' }),
            noteInput
        ])
    ]));

    form.appendChild(el('div', { class: 'row', style: { 'margin-top': '18px', 'justify-content': 'flex-end' } }, [cancelBtn, saveBtn]));

    return form;
}

function renderRules(root, data, handlers, options) {
    const opts = options || {};
    root.innerHTML = '';

    const toolbar = el('div', { class: 'row', style: { 'margin-bottom': '12px' } }, [
        button('新增规则', {
            accent: true,
            icon: 'plus',
            disabled: opts.busy === true,
            onClick: () => handlers.onCreate()
        }),
        el('div', { class: 'spacer' }),
        el('div', { class: 'tiny', text: `共 ${data.rules.length} 条，启用 ${data.rules.filter((r) => r.enabled).length} 条` })
    ]);
    root.appendChild(toolbar);

    if (opts.editing) {
        root.appendChild(renderRuleForm(data.adapters, opts.editing === true ? opts.draft : opts.draft, handlers));
        root.appendChild(el('div', { class: 'section-label', text: '已有规则' }));
    }

    if (data.rules.length === 0) {
        root.appendChild(emptyState(
            '还没有规则',
            '新增一条规则，指定哪些目标地址走哪张网卡。例如让生产服务器的流量走 WiFi，其余保持有线。',
            'lightning'
        ));
        return;
    }

    const list = el('div', { class: 'rule-list' });
    for (const rule of data.rules) {
        list.appendChild(renderRuleCard(rule, data.adapters, handlers, { busy: opts.busy }));
    }
    root.appendChild(list);
}

export { renderRules, validateTargets };
