// baseline.js - 从 git 历史里取出旧版 Electron 界面，跑起来出基线截图
// 用法：node tools/baseline.js [提交号，默认 e769e68]
//
// 做的事：
//   1. 把指定提交检出到临时 worktree
//   2. npm install（旧版依赖里含 electron 与 fluent 组件）
//   3. 用旧版自带的 tools/shoot.js 出 1180x760 截图
//   4. 复制到 tools/baseline/，作为像素比对基准
//
// 只在需要更新基准时才跑；日常构建不需要它。

const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BASELINE_DIR = path.join(ROOT, 'tools', 'baseline');
const PAGES = ['home', 'rules', 'backups', 'about'];

const commit = process.argv[2] || 'e769e68';
const worktree = path.join(os.tmpdir(), 'wifork-baseline');

function run(command, args, cwd) {
    console.log(`> ${command} ${args.join(' ')}`);
    const result = spawnSync(command, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
    if (result.status !== 0) {
        console.error(`失败：${command}（exit ${result.status}）`);
        process.exit(result.status || 1);
    }
}

// 清掉上一次的临时工作树
if (fs.existsSync(worktree)) {
    spawnSync('git', ['worktree', 'remove', '--force', worktree], { cwd: ROOT, stdio: 'ignore' });
    fs.rmSync(worktree, { recursive: true, force: true });
}

run('git', ['worktree', 'add', '--detach', worktree, commit], ROOT);

if (!fs.existsSync(path.join(worktree, 'node_modules', 'electron'))) {
    run('npm', ['install', '--no-audit', '--no-fund'], worktree);
}

run('npx', ['electron', 'tools/shoot.js'], worktree);

const shotDir = path.join(worktree, 'logs', 'shots');
fs.mkdirSync(BASELINE_DIR, { recursive: true });

for (const page of PAGES) {
    const source = path.join(shotDir, `${page}.png`);
    if (!fs.existsSync(source)) {
        console.error(`缺少旧版截图：${page}.png`);
        process.exit(1);
    }

    fs.copyFileSync(source, path.join(BASELINE_DIR, `${page}.png`));
}

console.log(`基线已更新：${path.relative(ROOT, BASELINE_DIR)}（提交 ${commit}，${PAGES.length} 页）`);
