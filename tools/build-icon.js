// build-icon.js - 生成应用图标 build/icon.ico
// 用 Electron 渲染 SVG 成 PNG，再打包成多尺寸 ICO，避免引入原生图像库

const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow } = require('electron');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'build');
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

// 蓝色圆角底 + 白色路由图标，256 画布
function buildSvg(inner) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2b88d8"/>
            <stop offset="100%" stop-color="#0f6cbd"/>
        </linearGradient>
    </defs>
    <rect x="0" y="0" width="256" height="256" rx="52" fill="url(#bg)"/>
    <g transform="translate(56 56) scale(6)" fill="#ffffff" color="#ffffff">
        ${inner}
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
    const svg = buildSvg(inner);
    const svgPath = path.join(os.tmpdir(), 'wifork-icon.svg');
    fs.writeFileSync(svgPath, svg, 'utf8');

    const win = new BrowserWindow({
        width: 256,
        height: 256,
        show: false,
        frame: false,
        transparent: true,
        webPreferences: { offscreen: true }
    });

    await win.loadFile(svgPath);
    await new Promise((resolve) => setTimeout(resolve, 600));

    const pngList = [];
    for (const size of SIZES) {
        // 用 deviceScaleFactor 直接渲染目标尺寸
        win.webContents.setZoomFactor(1);
        const image = await win.webContents.capturePage({ x: 0, y: 0, width: 256, height: 256 });
        const resized = image.resize({ width: size, height: size, quality: 'best' });
        pngList.push({ size, data: resized.toPNG() });
    }

    const ico = buildIco(pngList);
    const icoPath = path.join(OUT_DIR, 'icon.ico');
    fs.writeFileSync(icoPath, ico);

    // 同时留一份 PNG 供其他用途
    const pngPath = path.join(OUT_DIR, 'icon.png');
    fs.writeFileSync(pngPath, pngList[pngList.length - 1].data);

    console.log(`图标已生成：build/icon.ico（${SIZES.join('/')}，${Math.round(ico.length / 1024)} KB）`);
    app.exit(0);
}

main().catch((e) => {
    console.error('生成图标失败：', e.message);
    app.exit(1);
});
