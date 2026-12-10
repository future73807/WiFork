// build-wpf.js - WPF 版的构建 / 发布 / 验证脚本
// 用法：
//   node tools/build-wpf.js icons     生成图标（纯 .NET）
//   node tools/build-wpf.js build     编译
//   node tools/build-wpf.js shots     出 1:1 界面截图到 logs/shots
//   node tools/build-wpf.js diff      与 tools/baseline（旧版 Electron）做像素比对
//   node tools/build-wpf.js verify    跑端到端验证（真实增删路由）
//   node tools/build-wpf.js publish   发布单文件便携 exe 到 dist/
//   node tools/build-wpf.js all       图标 + 编译 + 验证 + 发布

const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const APP_DIR = path.join(ROOT, 'src', 'WiFork');
const VERIFY_DIR = path.join(ROOT, 'src', 'WiFork.Verify');
const ICON_DIR = path.join(ROOT, 'tools', 'IconGen');
const DIFF_DIR = path.join(ROOT, 'tools', 'PixelDiff');
const BASELINE_DIR = path.join(ROOT, 'tools', 'baseline');
const ASSET_DIR = path.join(ROOT, 'src', 'assets');
const OUT_DIR = path.join(ROOT, 'dist');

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

/// 生成应用图标与托盘图标：纯 .NET，不依赖 Node 之外的任何运行时
function icons() {
    requireDotnet();
    run(['run', '-c', 'Release', '--project', ICON_DIR, '--', ASSET_DIR], ROOT);
}

/// 出图：用 1:1 的 1180x760 渲染，与旧版 Electron 截图同尺寸
function shots() {
    requireDotnet();
    spawnSync('taskkill', ['/IM', 'WiFork.exe', '/F'], { stdio: 'ignore' });
    const shotDir = path.join(ROOT, 'logs', 'shots');
    fs.rmSync(shotDir, { recursive: true, force: true });
    fs.mkdirSync(shotDir, { recursive: true });

    const exe = path.join(APP_DIR, 'bin', 'Release', 'net8.0-windows', 'WiFork.exe');
    const result = spawnSync(exe, ['--shot', shotDir], { stdio: 'inherit' });
    if (result.status !== 0) {
        console.error('截图失败');
        process.exit(1);
    }

    console.log(`截图输出：${path.relative(ROOT, shotDir)}`);
}

/// 像素比对：拿 tools/baseline（旧版 Electron 出图）当基准
function pixeldiff() {
    requireDotnet();

    if (!fs.existsSync(BASELINE_DIR)) {
        console.error(`缺少基准图目录：${path.relative(ROOT, BASELINE_DIR)}`);
        process.exit(1);
    }

    const shotDir = path.join(ROOT, 'logs', 'shots');
    const diffDir = path.join(ROOT, 'logs', 'diff');

    // 屏蔽区只包含两类必然不同的东西：
    //   1. 动态数据：备份列表、运行日志——内容每次都不一样
    //   2. 右侧滚动条带：滑块长度与位置取决于内容高度
    const masks = [
        '--mask=home:1140,60,40,700',
        '--mask=rules:1140,60,40,700',
        '--mask=backups:235,196,905,564;1140,60,40,700',
        '--mask=about:230,540,905,215;1140,60,40,700'
    ];

    run(['run', '-c', 'Release', '--project', DIFF_DIR, '--',
        BASELINE_DIR, shotDir, diffDir, '--flat', ...masks], ROOT);
}

function verify() {
    requireDotnet();

    // 必须重新构建：验证工程引用 WiFork，--no-build 会用到上一次的旧程序集
    run(['run', '-c', 'Release', '--project', VERIFY_DIR], ROOT);
}

function publish() {
    requireDotnet();

    // 旧进程占用 exe 会让发布失败，先清掉
    spawnSync('taskkill', ['/IM', 'WiFork.exe', '/F'], { stdio: 'ignore' });
    spawnSync('taskkill', ['/IM', 'WiFork.Verify.exe', '/F'], { stdio: 'ignore' });

    // 清空旧产物，确保目录里只有新 exe
    fs.rmSync(OUT_DIR, { recursive: true, force: true });

    run([
        'publish',
        '-c', 'Release',
        '-r', 'win-x64',
        '--self-contained', 'true',
        '-p:PublishSingleFile=true',
        '-p:IncludeNativeLibrariesForSelfExtract=true',
        '-p:DebugType=None',
        '-p:DebugSymbols=false',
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

    // 交付形态：dist 目录里只允许有一个 exe，不许有 pdb、子目录或资源文件夹
    const entries = fs.readdirSync(OUT_DIR, { withFileTypes: true });
    const extra = entries.filter((entry) => entry.name !== 'WiFork.exe');
    if (extra.length > 0) {
        const names = extra.map((entry) => entry.name + (entry.isDirectory() ? '/' : '')).join(', ');
        console.error(`发布校验失败：dist 目录里除了 WiFork.exe 还有其它内容（${names}）`);
        process.exit(1);
    }

    // 桥与托盘图标必须已内嵌进程序集，否则运行时会缺资源
    const assembly = path.join(APP_DIR, 'bin', 'Release', 'net8.0-windows', 'win-x64', 'WiFork.dll');
    const resourceNames = [
        'WiForkBridge.ps1',
        'tray-idle-20.png',
        'tray-active-20.png',
        'app.ico'
    ];

    if (fs.existsSync(assembly)) {
        const bytes = fs.readFileSync(assembly);
        const latin = bytes.toString('latin1');
        const missing = resourceNames.filter((name) => !latin.includes(name));

        if (missing.length > 0) {
            console.error(`发布校验失败：程序集里缺少内嵌资源\n  ${missing.join('\n  ')}`);
            process.exit(1);
        }
    }

    const size = (fs.statSync(exe).size / 1024 / 1024).toFixed(1);
    console.log(`发布校验通过：${path.relative(ROOT, exe)}（${size} MB，单文件，资源已内嵌）`);
}

const action = process.argv[2] || 'all';

switch (action) {
    case 'build':
        build();
        break;
    case 'icons':
        icons();
        break;
        case 'shots':
            shots();
            break;
        case 'diff':
            pixeldiff();
            break;
        case 'verify':
            verify();
            break;
        case 'publish':
            publish();
            break;
        case 'all':
            icons();
            build();
            verify();
            publish();
            break;
        default:
            console.error(`未知动作：${action}（可选 build / icons / shots / diff / verify / publish / all）`);
        process.exit(1);
}


