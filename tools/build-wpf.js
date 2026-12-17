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
const BOOT_DIR = path.join(ROOT, 'src', 'WiFork.Boot');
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

    const exe = path.join(APP_DIR, 'bin', 'Release', 'net8.0-windows10.0.19041.0', 'win-x64', 'WiFork.exe');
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

    // 屏蔽区只包含三类必然不同的东西：
    //   1. 动态数据：备份列表、运行日志——内容每次都不一样
    //   2. 运行状态：分流是否开启、生效路由表、用户自己的规则列表
    //   3. 右侧滚动条带：滑块长度与位置取决于内容高度
    const masks = [
        '--mask=home:100,0,200,48;240,140,920,200;240,355,920,110;1140,60,40,700',
        '--mask=rules:240,185,930,85;1140,60,40,700',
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

    checkShotReports();
}

/// 截图副产物里的人工可读结论也要卡口：滚动条必须贴边、图标必须在、提示层不能挡输入
function checkShotReports() {
    const shotDir = path.join(ROOT, 'logs', 'shots');

    const cases = [
        { file: 'layout.txt', forbid: ['贴边=否', '不通过', '缺失'], require: ['窗口图标：已设置'] },
        { file: 'dialog-fields.txt', forbid: ['不通过'], require: ['整体判定：通过'] },
        { file: 'dialog-geometry.txt', forbid: ['不通过'], require: ['整体判定：通过'] },
        { file: 'dialog-scroll.txt', forbid: ['不通过'], require: ['整体判定：通过'] },
        { file: 'dialog-backdrop.txt', forbid: ['不通过'], require: ['整体判定：通过', 'DWM 实际背景类型：3'] },
        { file: 'tray-menu.txt', forbid: ['不通过', '(空)', '(缺失)'], require: ['文字判定：通过', '整体判定：通过'] },
        { file: 'tray-menu-screen.txt', forbid: ['失败'], require: ['截图：'] },
        { file: 'rules-gaps.txt', forbid: ['不通过', '间距 0'], require: ['整体判定：通过'] },
        { file: 'rules-row.txt', forbid: ['不通过'], require: ['整体判定：通过'] },
        { file: 'home-metrics.txt', forbid: ['不通过'], require: ['整体判定：通过'] },
        { file: 'window-chrome.txt', forbid: ['不通过'], require: ['整体判定：通过'] }
    ];

    let failed = 0;

    for (const item of cases) {
        const full = path.join(shotDir, item.file);
        if (!fs.existsSync(full)) {
            console.error(`FAIL  ${item.file} 不存在，先跑 shots`);
            failed++;
            continue;
        }

        const text = fs.readFileSync(full, 'utf8');
        const bad = item.forbid.filter((word) => text.includes(word));
        const missing = item.require.filter((word) => !text.includes(word));

        if (bad.length === 0 && missing.length === 0) {
            console.log(`PASS  ${item.file}`);
            continue;
        }

        failed++;
        console.error(`FAIL  ${item.file}`);
        bad.forEach((word) => console.error(`        出现禁止内容：${word}`));
        missing.forEach((word) => console.error(`        缺少必需内容：${word}`));
    }

    // 主页面竖向滚动条必须顶到标题栏下沿（48），否则就是浮在页头下面
    const layout = path.join(shotDir, 'layout.txt');
    if (fs.existsSync(layout)) {
        const text = fs.readFileSync(layout, 'utf8');
        const block = text.split('ScrollViewer#PageScroll')[1] || '';
        if (!/上=48(\D|$)/.test(block)) {
            failed++;
            console.error('FAIL  主页面滚动条没顶到标题栏下沿（上 != 48）');
        }
        else {
            console.log('PASS  主页面滚动条顶到标题栏下沿');
        }
    }

    if (failed > 0) {
        console.error(`截图报告校验失败：${failed} 项`);
        process.exit(1);
    }

    console.log('截图报告校验通过');
}

function publish() {
    requireDotnet();

    // 旧进程占用 exe 会让发布失败，先清掉
    spawnSync('taskkill', ['/IM', 'WiFork.exe', '/F'], { stdio: 'ignore' });
    spawnSync('taskkill', ['/IM', 'WiFork.Verify.exe', '/F'], { stdio: 'ignore' });

    // 清空旧产物，确保目录里只有新 exe
    // 目录本身可能被文件管理器等打开着，只清里面的文件，不删目录本身
    fs.mkdirSync(OUT_DIR, { recursive: true });
    for (const name of fs.readdirSync(OUT_DIR)) {
        fs.rmSync(path.join(OUT_DIR, name), { recursive: true, force: true });
    }

    // 托盘菜单用 WinUI 3（Windows App SDK），它的 WinRT 激活要求原生库跟 exe 同目录，
    // 所以先发布成普通目录（非单文件），再由引导器把整个目录压进 dist\WiFork.exe。
    const stage = path.join(ROOT, 'logs', 'publish-app');
    fs.rmSync(stage, { recursive: true, force: true });

    // WinUI 的托盘菜单需要标准 PRI 工具链生成的 WiFork.pri（Fluent 主题资源在里面），
    // 这套 MSBuild 任务只随 Visual Studio（WinUI 应用程序开发生成工具工作负载）安装。
    const appxTools = findVsAppxTools();

    run([
        'publish',
        '-c', 'Release',
        '-r', 'win-x64',
        '--self-contained', 'true',
        '-p:PublishSingleFile=false',
        '-p:DebugType=None',
        '-p:DebugSymbols=false',
        '-p:AppxGeneratePriEnabled=true',
        '-p:EnableCoreMrtTooling=true',
        '-p:EnableDefaultWindowsAppSdkPRIResourceItems=true',
        `-p:AppxMSBuildToolsPath=${appxTools}`,
        '-o', stage,
        '--nologo'
    ], APP_DIR);

    // 发布流程不会把项目 PRI 拷进发布目录，从构建输出里拿过来放进应用目录
    const projectPri = path.join(
        APP_DIR, 'bin', 'Release', 'net8.0-windows10.0.19041.0', 'win-x64', 'WiFork.pri');
    if (!fs.existsSync(projectPri)) {
        console.error('发布失败：VS 工具链没有生成 WiFork.pri（WinUI 菜单的主题资源将无法加载）');
        process.exit(1);
    }

    fs.copyFileSync(projectPri, path.join(stage, 'WiFork.pri'));
    console.log(`已附带 WinUI 资源索引：WiFork.pri（${(fs.statSync(projectPri).size / 1024).toFixed(0)} KB）`);

    run(['build', '-c', 'Release', '--nologo'], BOOT_DIR);

    const boot = path.join(BOOT_DIR, 'bin', 'Release', 'net48', 'WiFork.Boot.exe');

    console.log(`> ${boot} --pack ${stage} dist\\WiFork.exe`);
    const pack = spawnSync(boot, ['--pack', stage, path.join(OUT_DIR, 'WiFork.exe')], {
        cwd: path.dirname(boot),
        stdio: 'inherit'
    });
    if (pack.status !== 0) {
        console.error(`失败：打包引导器（exit ${pack.status}）`);
        process.exit(pack.status || 1);
    }

    verifyPublish();
}

/// 定位 Visual Studio 的 AppxPackage MSBuild 任务目录（生成项目 PRI 需要它）。
/// 找不到就直接报错：没有这套任务生成的 WiFork.pri，WinUI 菜单加载不了 Fluent 主题资源。
function findVsAppxTools() {
    const candidates = [];

    const vswhere = path.join(
        process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)',
        'Microsoft Visual Studio', 'Installer', 'vswhere.exe');

    if (fs.existsSync(vswhere)) {
        const result = spawnSync(vswhere, ['-all', '-products', '*', '-property', 'installationPath'], {
            encoding: 'utf8'
        });

        if (result.status === 0) {
            for (const line of (result.stdout || '').split(/\r?\n/)) {
                if (line.trim()) {
                    candidates.push(line.trim());
                }
            }
        }
    }

    for (const base of [process.env.ProgramFiles || 'C:\\Program Files',
        process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)']) {
        for (const year of ['2022', '2019']) {
            const root = path.join(base, 'Microsoft Visual Studio', year);
            if (!fs.existsSync(root)) { continue; }
            for (const edition of fs.readdirSync(root)) {
                candidates.push(path.join(root, edition));
            }
        }
    }

    for (const install of candidates) {
        const appx = path.join(install, 'MSBuild', 'Microsoft', 'VisualStudio', 'v17.0', 'AppxPackage');
        if (fs.existsSync(path.join(appx, 'Microsoft.Build.Packaging.Pri.Tasks.dll'))) {
            return appx + path.sep;
        }
    }

    console.error('发布失败：找不到 Visual Studio 的 AppxPackage 工具（生成 WiFork.pri 需要）。');
    console.error('请安装 Visual Studio 生成工具 2022 并勾选「WinUI 应用程序开发生成工具」工作负载。');
    process.exit(1);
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
    const assembly = path.join(APP_DIR, 'bin', 'Release', 'net8.0-windows10.0.19041.0', 'win-x64', 'WiFork.dll');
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
    console.log(`发布校验通过：${path.relative(ROOT, exe)}（${size} MB，单个 exe，载荷内嵌）`);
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


