// build-icon.js - 生成应用图标 src/assets/icon.ico
// 用 Electron 渲染 SVG 成 PNG，再打包成多尺寸 ICO，避免引入原生图像库

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow, nativeImage } = require('electron');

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

// 托盘图标：与程序图标同一枚官方箭头，只是不带白底。
// 小尺寸下要做两件事：
// 1. 给字形加一圈描边，让细线在缩到 16px 后仍有足够宽度（否则一阈值化就断线）
// 2. 降采样后做 Alpha 阈值化，把灰晕滤掉；阈值取 96，实测能与 1.0 描边配合保持全图连通
function buildTrayGlyph(inner, canvas, glyph) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas}" height="${canvas}" viewBox="0 0 20 20">
    <g fill="${glyph}" stroke="${glyph}" stroke-width="1" stroke-linejoin="round" stroke-linecap="round">
        ${inner}
    </g>
</svg>`;
}

// 半透明边缘按阈值判决，消除缩小时产生的灰晕
// 96 而不是 128：128 会把只剩一半覆盖的细线整段抹掉，图形中间就断开了
const TRAY_ALPHA_THRESHOLD = 96;

function hardenAlpha(image) {
    const size = image.getSize();
    const src = image.toBitmap();
    const out = Buffer.from(src);

    for (let i = 0; i < out.length; i += 4) {
        const alpha = src[i + 3];
        if (alpha === 0 || alpha === 255) { continue; }
        if (alpha >= TRAY_ALPHA_THRESHOLD) {
            out[i] = src[i];
            out[i + 1] = src[i + 1];
            out[i + 2] = src[i + 2];
            out[i + 3] = 255;
        }
        else {
            out[i + 3] = 0;
        }
    }

    return nativeImage.createFromBitmap(out, { width: size.width, height: size.height });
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

    // 程序图标用 24 字形（画布 256，viewBox 24）
    const inner24 = readFluentIcon('arrow_routing_24_filled');
    // 托盘用官方 20 字形：24 字形缩到 16-20px 笔画不足一像素，必发糊，
    // 微软为 20 尺寸单独画过一套笔画比例，直接用才能清晰
    const inner20 = readFluentIcon('arrow_routing_20_filled');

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
        const svg = buildSvg(inner24, variant.glyph);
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

        // 托盘位图：把官方 20px 字形直接铺满 128 画布，再精确降采样到各尺寸。
        // 不做额外缩放是因为程序图标里该字形也是铺满的，这样两者视觉大小一致
        const traySvgPath = path.join(os.tmpdir(), 'wifork-tray-icon.svg');
        const trayCanvas = 128;
        fs.writeFileSync(traySvgPath, buildTrayGlyph(inner20, trayCanvas, variant.glyph), 'utf8');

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
            const scaled = trayBase.resize({ width: item.size, height: item.size, quality: 'best' });
            const final = hardenAlpha(scaled);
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
