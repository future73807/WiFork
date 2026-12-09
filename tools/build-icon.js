// build-icon.js - 生成应用图标 src/assets/icon.ico
// 用 Electron 渲染 SVG 成 PNG，再打包成多尺寸 ICO，避免引入原生图像库

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow } = require('electron');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'src', 'assets');
const ICON_DIR = path.join(ROOT, 'node_modules', '@fluentui', 'svg-icons', 'icons');

// Windows 图标需要的尺寸
const SIZES = [16, 24, 32, 48, 64, 128, 256];

function readFluentIcon(name) {
    const file = path.join(ICON_DIR, `${name}.svg`);
    if (!fs.existsSync(file)) {
        throw new Error(`找不到图标：${name}`);
    }
    const svg = fs.readFileSync(file, 'utf8');
    return svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
}

// 白底彩标：白色圆角底 + 路由图标；glyph 决定图标颜色，与托盘状态色对应
function buildSvg(inner, glyph) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <rect x="0" y="0" width="256" height="256" rx="52" fill="#ffffff"/>
    <rect x="1" y="1" width="254" height="254" rx="51" fill="none" stroke="#dcdcdc" stroke-width="2"/>
    <g transform="translate(56 56) scale(6)" fill="${glyph}" color="${glyph}">
        ${inner}
    </g>
</svg>`;
}

// 托盘图标：与程序图标同一张图，只是尺寸更小，中间字形随状态变色
function buildTraySvg(inner, glyph) {
    return buildSvg(inner, glyph);
}

// 把若干 PNG 按 ICO 格式拼接：目录项 + 数据
function buildIco(pngList) {
    const count = pngList.length;
    const header = Buffer.alloc(6);
    header.writeUInt16LE(0, 0);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(count, 4);

    const entries = [];
    let offset = 6 + count * 16;

    for (const item of pngList) {
        const entry = Buffer.alloc(16);
        const size = item.size >= 256 ? 0 : item.size;
        entry.writeUInt8(size, 0);
        entry.writeUInt8(size, 1);
        entry.writeUInt8(0, 2);
        entry.writeUInt8(0, 3);
        entry.writeUInt16LE(1, 4);
        entry.writeUInt16LE(32, 6);
        entry.writeUInt32LE(item.data.length, 8);
        entry.writeUInt32LE(offset, 12);
        entries.push(entry);
        offset += item.data.length;
    }

    return Buffer.concat([header, ...entries, ...pngList.map((item) => item.data)]);
}

async function main() {
    await app.whenReady();

    if (!fs.existsSync(OUT_DIR)) {
        fs.mkdirSync(OUT_DIR, { recursive: true });
    }

    const inner = readFluentIcon('arrow_routing_24_filled');

    // 两版图标：默认（黑，与可执行文件图标相同）与分流开启（绿）
    // 窗口图标、托盘图标都从这里取，保证任务栏、托盘、程序本体是同一套图形
    const VARIANTS = [
        { key: 'icon', file: 'icon.ico', glyph: '#1b1b1b', trayPrefix: 'tray-idle' },
        { key: 'on', file: 'icon-on.ico', glyph: '#107c10', trayPrefix: 'tray-active' }
    ];

    // 托盘位图尺寸：对应 100% / 125% / 150% / 200% 缩放
    const TRAY_SIZES = [
        { size: 16, scale: 1 },
        { size: 20, scale: 1.25 },
        { size: 24, scale: 1.5 },
        { size: 32, scale: 2 }
    ];

    const win = new BrowserWindow({
        width: 256,
        height: 256,
        show: false,
        frame: false,
        transparent: true,
        webPreferences: { offscreen: true }
    });

    for (const variant of VARIANTS) {
        const svg = buildSvg(inner, variant.glyph);
        const svgPath = path.join(os.tmpdir(), 'wifork-icon.svg');
        fs.writeFileSync(svgPath, svg, 'utf8');

        await win.loadFile(svgPath);
        await new Promise((resolve) => setTimeout(resolve, 500));

        win.webContents.setZoomFactor(1);
        const base = await win.webContents.capturePage({ x: 0, y: 0, width: 256, height: 256 });

        const pngList = [];
        for (const size of SIZES) {
            const resized = base.resize({ width: size, height: size, quality: 'best' });
            pngList.push({ size, data: resized.toPNG() });
        }

        const ico = buildIco(pngList);
        fs.writeFileSync(path.join(OUT_DIR, variant.file), ico);
        console.log(`图标已生成：src/assets/${variant.file}（${SIZES.join('/')}，${Math.round(ico.length / 1024)} KB）`);

        // 托盘用的多尺寸 PNG：同一字形去掉白底，由主进程按缩放比例挑最合适的一张
        const traySvgPath = path.join(os.tmpdir(), 'wifork-tray-icon.svg');
        fs.writeFileSync(traySvgPath, buildTraySvg(inner, variant.glyph), 'utf8');
        await win.loadFile(traySvgPath);
        await new Promise((resolve) => setTimeout(resolve, 400));

        const trayBase = await win.webContents.capturePage({ x: 0, y: 0, width: 256, height: 256 });
        for (const item of TRAY_SIZES) {
            const resized = trayBase.resize({ width: item.size, height: item.size, quality: 'best' });
            fs.writeFileSync(path.join(OUT_DIR, `${variant.trayPrefix}-${item.size}.png`), resized.toPNG());
        }
        console.log(`托盘图标已生成：src/assets/${variant.trayPrefix}-{${TRAY_SIZES.map((item) => item.size).join(',')}}.png`);

        // 默认那版同时留一份大图，供文档与界面预览
        if (variant.key === 'icon') {
            fs.writeFileSync(path.join(OUT_DIR, 'icon.png'), pngList[pngList.length - 1].data);
        }
    }

    app.exit(0);
}

main().catch((e) => {
    console.error('生成图标失败：', e.message);
    app.exit(1);
});
