// build-wpf.js - WPF 版的构建 / 发布 / 验证脚本
// 用法：
//   node tools/build-wpf.js build     编译
//   node tools/build-wpf.js verify    跑端到端验证（真实增删路由）
//   node tools/build-wpf.js publish   发布单文件便携 exe 到 dist-wpf/
//   node tools/build-wpf.js all       编译 + 验证 + 发布

const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT, 'src', 'WiFork');
const VERIFY_DIR = path.join(ROOT, 'src', 'WiFork.Verify');
const OUT_DIR = path.join(ROOT, 'dist-wpf');

// SDK 可能刚装好，PATH 未必进到当前进程
const DOTNET = resolveDotnet();

function resolveDotnet() {
    const candidates = [
        'dotnet',
        path.join(process.env.ProgramFiles || 'C:\\Program Files', 'dotnet', 'dotnet.exe')
    ];

    for (const item of candidates) {
        const probe = spawnSync(item, ['--version'], { encoding: 'utf8' });
        if (probe.status === 0) {
            return item;
        }
    }

    return null;
}

function run(args, cwd) {
    console.log(`> dotnet ${args.join(' ')}`);
    const result = spawnSync(DOTNET, args, { cwd, stdio: 'inherit' });
    if (result.status !== 0) {
        console.error(`失败：dotnet ${args.join(' ')}（exit ${result.status}）`);
        process.exit(result.status || 1);
    }
}

function requireDotnet() {
    if (DOTNET) {
        return;
    }

    console.error('未找到 .NET SDK。请安装 .NET 8 SDK 后重试：');
    console.error('  https://dotnet.microsoft.com/download/dotnet/8.0');
    process.exit(1);
}

function build() {
    requireDotnet();
    run(['build', '-c', 'Release', '--nologo'], APP_DIR);
}

function verify() {
    requireDotnet();
    run(['run', '-c', 'Release', '--no-build', '--project', VERIFY_DIR], ROOT);
}

function publish() {
    requireDotnet();

    // 旧进程占用 exe 会让发布失败，先清掉
    spawnSync('taskkill', ['/IM', 'WiFork.exe', '/F'], { stdio: 'ignore' });
    spawnSync('taskkill', ['/IM', 'WiFork.Verify.exe', '/F'], { stdio: 'ignore' });

    run([
        'publish',
        '-c', 'Release',
        '-r', 'win-x64',
        '--self-contained', 'true',
        '-p:PublishSingleFile=true',
        '-p:IncludeNativeLibrariesForSelfExtract=true',
        '-o', OUT_DIR,
        '--nologo'
    ], APP_DIR);

    verifyPublish();
}

function verifyPublish() {
    const exe = path.join(OUT_DIR, 'WiFork.exe');

    if (!fs.existsSync(exe)) {
        console.error(`发布校验失败：缺少 ${path.relative(ROOT, exe)}`);
        process.exit(1);
    }

    // 桥与托盘图标必须随包存在，否则运行时会失败
    const required = [
        path.join('bridge', 'WiForkBridge.ps1'),
        path.join('assets', 'tray-idle-20.png'),
        path.join('assets', 'tray-active-20.png')
    ];

    const missing = required.filter((item) => !fs.existsSync(path.join(OUT_DIR, item)));
    if (missing.length > 0) {
        console.error(`发布校验失败：以下资源未随包发布\n  ${missing.join('\n  ')}`);
        process.exit(1);
    }

    // 桥脚本必须带 BOM，否则 PowerShell 解析中文会失败
    const bridgeFile = path.join(OUT_DIR, 'bridge', 'WiForkBridge.ps1');
    const head = fs.readFileSync(bridgeFile).subarray(0, 3);
    const hasBom = head[0] === 0xEF && head[1] === 0xBB && head[2] === 0xBF;
    if (!hasBom) {
        console.error('发布校验失败：桥脚本丢失 UTF-8 BOM');
        process.exit(1);
    }

    const size = (fs.statSync(exe).size / 1024 / 1024).toFixed(1);
    console.log(`发布校验通过：${path.relative(ROOT, exe)}（${size} MB，资源齐全，BOM 正常）`);
}

const action = process.argv[2] || 'all';

switch (action) {
    case 'build':
        build();
        break;
    case 'verify':
        verify();
        break;
    case 'publish':
        publish();
        break;
    case 'all':
        build();
        verify();
        publish();
        break;
    default:
        console.error(`未知动作：${action}（可选 build / verify / publish / all）`);
        process.exit(1);
}
