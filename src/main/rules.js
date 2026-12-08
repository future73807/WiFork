// rules.js - 规则目标展开与校验
// ip -> /32，cidr -> 原样，domain -> DNS 解析成 IPv4 逐条 /32

const net = require('net');
const dns = require('dns');

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const CIDR = /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\/(\d{1,2})$/;
const HOST_PORT = /^([^:]+):(\d{1,5})$/;

function isValidIpv4(value) {
    if (!IPV4.test(value)) { return false; }
    return value.split('.').every((part) => {
        const num = Number(part);
        return num >= 0 && num <= 255 && String(num) === part.replace(/^0+(?=\d)/, '');
    });
}

function isValidCidr(value) {
    const match = CIDR.exec(value);
    if (!match) { return false; }
    if (!isValidIpv4(match[1])) { return false; }
    const mask = Number(match[2]);
    return mask >= 0 && mask <= 32;
}

function isValidDomain(value) {
    if (!value || value.length > 253) { return false; }
    if (value.includes(':')) { return false; }
    const labels = value.split('.');
    if (labels.length < 2) { return false; }
    return labels.every((label) => /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(label));
}

// 把 "1.2.3.4:8080" 拆成 host 与 port；不是这种形式则 port 为 0
function splitHostPort(value) {
    const match = HOST_PORT.exec(value.trim());
    if (!match) { return { host: value.trim(), port: 0 }; }
    const port = Number(match[2]);
    if (!Number.isFinite(port) || port <= 0 || port > 65535) {
        return { host: value.trim(), port: 0 };
    }
    return { host: match[1].trim(), port };
}

function resolveDomain(domain) {
    return dns.promises.lookup(domain, { family: 4, all: true })
        .then((items) => items.map((item) => item.address))
        .catch(() => []);
}

// 把一条规则展开成 [{prefix, port}]
async function expandRule(rule) {
    const result = [];
    const seen = new Set();

    for (const rawTarget of rule.targets) {
        const { host, port } = splitHostPort(rawTarget);
        const effectivePort = port > 0 ? port : (rule.port || 0);

        if (isValidIpv4(host)) {
            const prefix = `${host}/32`;
            if (!seen.has(prefix)) {
                seen.add(prefix);
                result.push({ prefix, port: effectivePort, source: rawTarget });
            }
            continue;
        }

        if (isValidCidr(host)) {
            if (!seen.has(host)) {
                seen.add(host);
                result.push({ prefix: host, port: effectivePort, source: rawTarget });
            }
            continue;
        }

        if (rule.type === 'domain' || isValidDomain(host)) {
            const addresses = await resolveDomain(host);
            for (const address of addresses) {
                const prefix = `${address}/32`;
                if (seen.has(prefix)) { continue; }
                seen.add(prefix);
                result.push({ prefix, port: effectivePort, source: rawTarget });
            }
            continue;
        }
    }

    return result;
}

// 展开全部启用规则，返回带规则引用的条目
async function expandRules(rules) {
    const items = [];
    for (const rule of rules) {
        if (!rule.enabled) { continue; }
        const expanded = await expandRule(rule);
        for (const entry of expanded) {
            items.push({
                ruleId: rule.id,
                ruleName: rule.name,
                prefix: entry.prefix,
                port: entry.port,
                adapterIndex: rule.adapterIndex,
                adapterName: rule.adapterName,
                nextHop: rule.nextHop,
                metric: rule.metric || 1
            });
        }
    }
    return items;
}

// 校验规则，返回问题列表（为空表示通过）
function validateRule(rule, adapters) {
    const problems = [];

    if (!rule.name || !rule.name.trim()) {
        problems.push('规则名称不能为空');
    }

    if (!Array.isArray(rule.targets) || rule.targets.length === 0) {
        problems.push('至少需要一个目标地址');
    }

    for (const rawTarget of rule.targets || []) {
        const { host } = splitHostPort(rawTarget);
        if (isValidIpv4(host) || isValidCidr(host)) { continue; }
        if (rule.type === 'domain' && isValidDomain(host)) { continue; }
        if (rule.type !== 'domain' && isValidDomain(host)) { continue; }
        problems.push(`目标格式不正确：${rawTarget}`);
    }

    if (Array.isArray(rule.targets)) {
        for (const rawTarget of rule.targets) {
            const { host, port } = splitHostPort(rawTarget);
            if (port === 0 && /:\d+$/.test(rawTarget)) {
                problems.push(`端口不合法：${rawTarget}`);
            }
            if (!host) {
                problems.push(`目标为空：${rawTarget}`);
            }
        }
    }

    if (rule.port && (rule.port < 1 || rule.port > 65535)) {
        problems.push('端口需在 1 到 65535 之间');
    }

    if (!rule.adapterIndex) {
        problems.push('必须选择目标网卡');
    }
    else if (Array.isArray(adapters) && adapters.length > 0) {
        const found = adapters.find((item) => item.index === rule.adapterIndex);
        if (!found) {
            problems.push('目标网卡不存在，请重新选择');
        }
        else if (!found.isUp) {
            problems.push(`目标网卡未连接：${found.name}`);
        }
    }

    return problems;
}

module.exports = {
    isValidIpv4,
    isValidCidr,
    isValidDomain,
    splitHostPort,
    expandRule,
    expandRules,
    validateRule
};
