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

// 程序图标（任务栏 / exe）：白底圆角 + 路由字形，Win11 应用图标都是白底无边框
function buildSvg(inner, glyph) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <rect x="0" y="0" width="256" height="256" rx="52" fill="#ffffff"/>
    <g transform="translate(44 44) scale(7)" fill="${glyph}" color="${glyph}">
        ${inner}
    </g>
</svg>`;
}

// 托盘图标：托盘位只有 16-20px，官方 arrow_routing 的笔画到这个小尺寸只剩半点像素，
// 无论怎么渲染都会糊。这里用同一语义（两端点 + 折线）单独画一个笔画粗、节点大的简化字形，
// 再以大倍数渲染后降采样，保证小尺寸下边缘干净。
function buildTrayGlyph(canvas, glyph) {
    // 16 单位坐标系：两个端点半径 2.4，连线笔画 1.8
    // 端点明显比连线粗，小尺寸下才看得出是"两个节点 + 一条通路"而不是一根胶囊
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 16 16">
    <g fill="${glyph}" stroke="${glyph}" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="4" cy="12" r="2.4" stroke="none"/>
        <circle cx="12" cy="4" r="2.4" stroke="none"/>
        <path d="M5.2 10.8 10.8 5.2" fill="none" stroke-width="1.8"/>
    </g>
</svg>`;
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

        // 托盘位图：用专门绘制的粗笔画字形，4 倍画布渲染后降采样，16px 才能锐利
        const traySvgPath = path.join(os.tmpdir(), 'wifork-tray-icon.svg');
        const trayCanvas = 256;
        fs.writeFileSync(traySvgPath, buildTrayGlyph(trayCanvas, variant.glyph), 'utf8');

        const trayWin = new BrowserWindow({
            width: trayCanvas,
            height: trayCanvas,
            show: false,
            frame: false,
            transparent: true,
            useContentSize: true,
            webPreferences: { offscreen: true }
        });

        await trayWin.loadFile(traySvgPath);
        await new Promise((resolve) => setTimeout(resolve, 320));

        const trayBase = await trayWin.webContents.capturePage({
            x: 0,
            y: 0,
            width: trayCanvas,
            height: trayCanvas
        });

        for (const item of TRAY_SIZES) {
            const final = trayBase.resize({ width: item.size, height: item.size, quality: 'best' });
            fs.writeFileSync(path.join(OUT_DIR, `${variant.trayPrefix}-${item.size}.png`), final.toPNG());
        }

        trayWin.destroy();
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
