// build-icons.js - 从官方 Fluent System Icons 提取需要的图标
// 只打包用到的那些，避免把两万个 SVG 全塞进仓库

const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const ICON_DIR = path.join(ROOT, 'node_modules', '@fluentui', 'svg-icons', 'icons');
const OUT_FILE = path.join(ROOT, 'src', 'renderer', 'components', 'icons.js');

// 逻辑名 -> 官方图标名（不含尺寸与变体后缀）
const WANTED = {
    shield: 'shield',
    checkmark: 'checkmark',
    dismiss: 'dismiss',
    warning: 'warning',
    info: 'info',
    stop: 'stop',
    play: 'play',
    power: 'power',
    pause: 'pause',
    flash: 'flash',
    plug: 'plug_connected',
    wifi: 'wifi_1',
    bluetooth: 'bluetooth',
    globe: 'globe',
    server: 'server',
    settings: 'settings',
    add: 'add',
    delete: 'delete',
    edit: 'edit',
    save: 'save',
    refresh: 'arrow_sync',
    folder: 'folder',
    routing: 'arrow_routing',
    branch: 'branch',
    network: 'virtual_network',
    chevronDown: 'chevron_down',
    restore: 'arrow_counterclockwise',
    home: 'home'
};

// 尺寸：导航用 20，其它用 20 保持一致
const SIZES = [20, 24];

function readIcon(name, size, variant) {
    const file = path.join(ICON_DIR, `${name}_${size}_${variant}.svg`);
    if (!fs.existsSync(file)) { return null; }

    const svg = fs.readFileSync(file, 'utf8');
    // 只保留 <svg> 内的 path，去掉外层标签与固定宽高
    const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
    return inner;
}

function main() {
    const entries = [];
    const missing = [];

    for (const key of Object.keys(WANTED)) {
        const officialName = WANTED[key];
        const record = { key, regular: {}, filled: {} };

        for (const size of SIZES) {
            const regular = readIcon(officialName, size, 'regular');
            const filled = readIcon(officialName, size, 'filled');
            if (regular) { record.regular[size] = regular; }
            if (filled) { record.filled[size] = filled; }
        }

        if (Object.keys(record.regular).length === 0 && Object.keys(record.filled).length === 0) {
            missing.push(`${key} -> ${officialName}`);
            continue;
        }
        entries.push(record);
    }

    if (missing.length > 0) {
        console.error('以下图标未找到：');
        for (const item of missing) { console.error('  ' + item); }
        process.exit(1);
    }

    const lines = [
        '// icons.js - 由 tools/build-icons.js 从 @fluentui/svg-icons 自动生成，请勿手改',
        '// 数据来源：微软官方 Fluent System Icons（Windows 11 使用同一套）',
        '',
        'const ICONS = {'
    ];

    for (const entry of entries) {
        lines.push(`    ${entry.key}: {`);
        for (const size of SIZES) {
            if (entry.regular[size]) {
                lines.push(`        regular${size}: '${entry.regular[size].replace(/'/g, "\\'")}',`);
            }
            if (entry.filled[size]) {
                lines.push(`        filled${size}: '${entry.filled[size].replace(/'/g, "\\'")}',`);
            }
        }
        lines.push('    },');
    }

    lines.push('};');
    lines.push('');
    lines.push('export default ICONS;');
    lines.push('');

    fs.writeFileSync(OUT_FILE, lines.join('\n'), 'utf8');
    const size = fs.statSync(OUT_FILE).size;
    console.log(`图标已生成：src/renderer/components/icons.js（${entries.length} 个图标，${Math.round(size / 1024)} KB）`);
}

main();
