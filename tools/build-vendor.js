// build-vendor.js - 把 Fluent Web Components 打包成单文件
// file:// 协议下无法解析裸模块名，必须先打包成自包含的 bundle 再给渲染进程引用

const path = require('path');
const fs = require('fs');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const ENTRY = path.join(ROOT, 'src', 'renderer', 'vendor-entry.js');
const OUT_DIR = path.join(ROOT, 'src', 'renderer', 'vendor');
const OUT_FILE = path.join(OUT_DIR, 'fluent.js');

async function main() {
    if (!fs.existsSync(ENTRY)) {
        console.error(`找不到 Fluent 入口：${ENTRY}`);
        process.exit(1);
    }

    if (!fs.existsSync(OUT_DIR)) {
        fs.mkdirSync(OUT_DIR, { recursive: true });
    }

    const result = await esbuild.build({
        entryPoints: [ENTRY],
        bundle: true,
        format: 'esm',
        outfile: OUT_FILE,
        minify: true,
        sourcemap: false,
        target: ['chrome120'],
        legalComments: 'none',
        logLevel: 'warning'
    });

    if (result.errors && result.errors.length > 0) {
        console.error('打包失败');
        process.exit(1);
    }

    const size = fs.statSync(OUT_FILE).size;
    console.log(`Fluent bundle 已生成：src/renderer/vendor/fluent.js（${Math.round(size / 1024)} KB）`);
}

main().catch((e) => {
    console.error('打包异常：', e.message);
    process.exit(1);
});
