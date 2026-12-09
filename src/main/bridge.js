// bridge.js - PowerShell JSON 桥的进程封装
// 通过 -ResultFile 回传结果，避免中文在 stdout 编码上出问题

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

// 打包后代码在 app.asar 里，PowerShell 无法执行 asar 内的文件，
// 因此桥脚本经 asarUnpack 解到 app.asar.unpacked，这里要换回真实路径。
function resolveAppRoot() {
    const root = path.resolve(__dirname, '..', '..');
    if (root.includes('app.asar')) {
        return root.replace('app.asar', 'app.asar.unpacked');
    }
    return root;
}

const ROOT = resolveAppRoot();
const BRIDGE_SCRIPT = path.join(ROOT, 'src', 'bridge', 'WiForkBridge.ps1');
const POWERSHELL = 'powershell.exe';
const DEFAULT_TIMEOUT_MS = 60000;

// 备份与桥日志统一放到 Electron 的 userData，开发态与打包态都一致
function resolveDataDir() {
    try {
        const { app } = require('electron');
        return app.getPath('userData');
    }
    catch (e) {
        return path.join(ROOT, 'backups-root');
    }
}

let requestSeq = 0;

// 计算所需 PS 超时：DNS 解析与 TCP 探测会慢一些
function timeoutFor(action) {
    switch (action) {
        case 'list-adapters':
        case 'list-backups':
        case 'is-admin':
            return 20000;
        case 'probe':
            return 45000;
        case 'restore-backup':
            return 90000;
        default:
            return 60000;
    }
}

function encodePayload(payload) {
    if (!payload) { return ''; }
    const text = JSON.stringify(payload);
    return Buffer.from(text, 'utf8').toString('base64');
}

// PowerShell 在中文系统上的 stderr 是 GBK，按 UTF-8 读会变成一片方块符号。
// 依次尝试 UTF-8、GBK，选“看不出乱码”的那个
function decodeStderr(buffer) {
    if (!buffer || buffer.length === 0) { return ''; }

    const candidates = [];
    for (const encoding of ['utf8', 'gbk']) {
        try {
            candidates.push({
                encoding,
                text: new TextDecoder(encoding, { fatal: false }).decode(buffer)
            });
        }
        catch (e) {
            // 当前 Node 不支持该编码就跳过
        }
    }

    if (candidates.length === 0) { return buffer.toString('utf8'); }

    // 乱码特征：替换符与私用区/非打印字符的比例
    const score = (text) => {
        let bad = 0;
        for (const ch of text) {
            const code = ch.codePointAt(0);
            if (ch === '\uFFFD') { bad += 1; continue; }
            if (code >= 0xE000 && code <= 0xF8FF) { bad += 1; continue; }
            if (code < 0x20 && ch !== '\n' && ch !== '\r' && ch !== '\t') { bad += 1; }
        }
        return bad / Math.max(1, text.length);
    };

    let best = candidates[0];
    for (const item of candidates) {
        if (score(item.text) < score(best.text)) { best = item; }
    }
    return best.text;
}

// 调用桥并解析 JSON；任何非 JSON 输出都视为失败
function invoke(action, payload, options) {
    const opts = options || {};
    const timeoutMs = opts.timeoutMs || timeoutFor(action);

    return new Promise((resolve, reject) => {
        requestSeq += 1;
        const resultFile = path.join(os.tmpdir(), `wifork-bridge-${process.pid}-${requestSeq}.json`);

        const args = [
            '-NoProfile',
            '-NonInteractive',
            '-ExecutionPolicy', 'Bypass',
            '-File', BRIDGE_SCRIPT,
            '-Action', action,
            '-ResultFile', resultFile,
            // 备份与日志写到用户可写目录，打包后程序目录只读
            '-DataDir', resolveDataDir()
        ];

        const encoded = encodePayload(payload);
        if (encoded) {
            args.push('-Payload', encoded);
        }

        let settled = false;
        const finish = (fn, value) => {
            if (settled) { return; }
            settled = true;
            try { fs.unlinkSync(resultFile); } catch (e) { /* 文件可能不存在 */ }
            fn(value);
        };

        const child = spawn(POWERSHELL, args, {
            windowsHide: true,
            cwd: ROOT
        });

        let stderrChunks = [];
        child.stderr.on('data', (chunk) => { stderrChunks.push(chunk); });

        const timer = setTimeout(() => {
            try { child.kill(); } catch (e) { /* 已退出 */ }
            finish(reject, new Error(`桥调用超时：${action}（${timeoutMs}ms）`));
        }, timeoutMs);

        child.on('error', (err) => {
            clearTimeout(timer);
            finish(reject, new Error(`无法启动 PowerShell：${err.message}`));
        });

        child.on('close', () => {
            clearTimeout(timer);

            const stderr = decodeStderr(Buffer.concat(stderrChunks));

            let raw = '';
            try {
                raw = fs.readFileSync(resultFile, 'utf8');
            } catch (e) {
                // 脚本文件不存在时 PowerShell 只会在 stderr 抱怨路径，这里直接点明
                if (!fs.existsSync(BRIDGE_SCRIPT)) {
                    finish(reject, new Error(`找不到 PowerShell 桥：${BRIDGE_SCRIPT}\n请重新安装或重新打包，确保 app.asar.unpacked 已解包`));
                    return;
                }

                const detail = stderr.trim().slice(-500);
                finish(reject, new Error(`桥未产生结果文件（${action}）${detail ? '：' + detail : ''}`));
                return;
            }

            let parsed;
            try {
                parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
            } catch (e) {
                finish(reject, new Error(`桥返回非法 JSON（${action}）：${raw.slice(0, 300)}`));
                return;
            }

            if (!parsed || parsed.ok !== true) {
                const message = (parsed && parsed.error) || '未知错误';
                const code = (parsed && parsed.code) || 'BRIDGE_ERROR';
                const err = new Error(message);
                err.code = code;
                finish(reject, err);
                return;
            }

            finish(resolve, parsed.data);
        });
    });
}

module.exports = {
    invoke,
    BRIDGE_SCRIPT
};
