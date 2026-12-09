// verify-dist.js - 打包后校验：确认桥脚本与图标真的解包出来了
// portable 版依赖 app.asar.unpacked，缺了它桥就跑不起来

const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const UNPACKED = path.join(ROOT, 'dist', 'win-unpacked', 'resources', 'app.asar.unpacked');

const REQUIRED = [
    'src/bridge/WiForkBridge.ps1',
    'src/assets/icon.ico',
    'src/assets/icon-on.ico',
    'src/assets/tray-idle-20.png',
    'src/assets/tray-active-20.png'
];

function main() {
    if (!fs.existsSync(UNPACKED)) {
        console.error(`打包校验失败：缺少 ${path.relative(ROOT, UNPACKED)}`);
        console.error('打包配置里的 asarUnpack 没有生效，portable 版将无法调用 PowerShell 桥。');
        process.exit(1);
    }

    const missing = [];
    for (const item of REQUIRED) {
        const full = path.join(UNPACKED, item);
        if (!fs.existsSync(full)) {
            missing.push(item);
        }
    }

    if (missing.length > 0) {
        console.error(`打包校验失败：以下文件未解包\n  ${missing.join('\n  ')}`);
        process.exit(1);
    }

    // 桥脚本必须带 BOM，否则中文会被 PowerShell 读成乱码
    const bridgeFile = path.join(UNPACKED, 'src/bridge/WiForkBridge.ps1');
    const head = fs.readFileSync(bridgeFile).subarray(0, 3);
    const hasBom = head[0] === 0xEF && head[1] === 0xBB && head[2] === 0xBF;
    if (!hasBom) {
        console.error('打包校验失败：桥脚本丢失了 UTF-8 BOM，PowerShell 会解析失败');
        process.exit(1);
    }

    console.log(`打包校验通过：${REQUIRED.length} 个资源已解包，桥脚本 BOM 正常`);
}

main();
