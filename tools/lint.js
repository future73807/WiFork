// lint.js - 静态检查：语法、编码、缩进、emoji
// 零依赖，失败时退出码非 0 便于 CI 拦截

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_DIRS = ['src', 'tools'];
const SKIP_DIRS = new Set([
    'node_modules', '.git', 'backups', 'logs', '.state', '.goals',
    'dist', 'dist-wpf', 'out', 'vendor', 'bin', 'obj', 'Assets', 'assets'
]);

// 需要 UTF-8 带 BOM 的 PowerShell 文件
function requiresBom(file) {
    return /\.(ps1|psm1)$/i.test(file);
}

function walk(dir, out) {
    if (!fs.existsSync(dir)) { return out; }
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_DIRS.has(entry.name)) { continue; }
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(full, out);
        }
        else {
            out.push(full);
        }
    }
    return out;
}

function isBinary(buffer) {
    const probe = buffer.subarray(0, Math.min(buffer.length, 512));
    for (const byte of probe) {
        if (byte === 0) { return true; }
    }
    return false;
}

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/u;

const errors = [];
const warnings = [];

function checkEncoding(file) {
    const buffer = fs.readFileSync(file);
    if (isBinary(buffer)) { return; }

    const hasBom = buffer.length >= 3 && buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF;
    const needBom = requiresBom(file);

    if (needBom && !hasBom) {
        errors.push(`${path.relative(ROOT, file)}: PowerShell 文件必须带 UTF-8 BOM`);
    }
    if (!needBom && hasBom) {
        errors.push(`${path.relative(ROOT, file)}: 该文件类型不应带 BOM`);
    }

    // 确认能被 UTF-8 正确解码
    const text = buffer.toString('utf8');
    if (text.includes('\uFFFD') && !/\.(png|jpg|ico|woff2?)$/i.test(file)) {
        errors.push(`${path.relative(ROOT, file)}: 不是合法 UTF-8 编码`);
    }
}

function checkEmoji(file, text) {
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        if (EMOJI.test(lines[i])) {
            errors.push(`${path.relative(ROOT, file)}:${i + 1}: 禁止使用 emoji`);
        }
    }
}

function checkIndent(file, text) {
    if (!/\.(js|html)$/i.test(file)) { return; }
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) { continue; }
        if (line.includes('\t')) {
            errors.push(`${path.relative(ROOT, file)}:${i + 1}: 禁止使用 Tab 缩进`);
            continue;
        }
        // 注释与多行模板字符串内的对齐不强制 4 空格
        if (/^\s*\*/.test(line) || /^\s*\/\//.test(line)) { continue; }
        const indent = line.length - line.trimStart().length;
        if (indent > 0 && indent % 4 !== 0) {
            errors.push(`${path.relative(ROOT, file)}:${i + 1}: 缩进必须是 4 空格的倍数（当前 ${indent}）`);
        }
    }
}

function checkSyntax(file) {
    if (!/\.js$/i.test(file)) { return; }
    try {
        execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    }
    catch (e) {
        const detail = e.stderr ? e.stderr.toString('utf8').trim().split('\n').slice(0, 4).join(' ') : '';
        errors.push(`${path.relative(ROOT, file)}: 语法错误 ${detail}`);
    }
}

function checkJson(file) {
    if (!/\.json$/i.test(file)) { return; }
    try {
        JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    catch (e) {
        errors.push(`${path.relative(ROOT, file)}: JSON 解析失败 ${e.message}`);
    }
}

function main() {
    const targets = [];
    for (const dir of SOURCE_DIRS) {
        walk(path.join(ROOT, dir), targets);
    }

    // 项目根目录的关键文件也要查
    for (const name of ['package.json', 'README.md', '.gitignore']) {
        const full = path.join(ROOT, name);
        if (fs.existsSync(full)) { targets.push(full); }
    }

    for (const file of targets) {
        checkEncoding(file);
        checkSyntax(file);
        checkJson(file);

        const buffer = fs.readFileSync(file);
        if (isBinary(buffer)) { continue; }
        const text = buffer.toString('utf8');

        if (!/\.(png|jpg|jpeg|ico|gif|webp)$/i.test(file)) {
            checkEmoji(file, text);
        }
        checkIndent(file, text);
    }

    if (warnings.length > 0) {
        for (const item of warnings) { console.log(`WARN  ${item}`); }
    }

    if (errors.length > 0) {
        console.error(`lint 失败，共 ${errors.length} 个问题：`);
        for (const item of errors) { console.error(`  ${item}`); }
        process.exit(1);
    }

    console.log(`lint 通过：检查 ${targets.length} 个文件`);
}

main();
