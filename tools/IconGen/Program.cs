// IconGen - 用 System.Drawing 生成应用图标与托盘图标，不依赖 Electron。
// 图形：左下圆点 + 向右弯折的箭头，即「一条路径分出去」的意思。
//
// 两个关键点：
//   1. GDI+ 的 Pen 宽度是「世界坐标单位」，会随 Graphics 变换自动缩放。
//      所以在缩放后的坐标系里直接给设计值，不能再乘 scale，否则笔宽会爆炸。
//   2. ICO 的小尺寸用 32 位 DIB（BMP）而不是 PNG 压缩条目。
//      Windows Shell 提取 exe 资源图标时，对 ICO 内的 PNG 条目支持不一致，
//      会显示成黑块或空白；DIB 是兼容性最好的写法。

using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

namespace IconGen;

internal static class Program
{
    private const int Grid = 24;

    private static readonly int[] IcoSizes = [16, 20, 24, 32, 48, 64, 128, 256];

    private static readonly int[] TraySizes = [16, 20, 24, 32];

    private static readonly Color Ink = Color.FromArgb(0x1B, 0x1B, 0x1B);

    private static readonly Color Idle = Color.FromArgb(0x6E, 0x6E, 0x6E);

    private static readonly Color Active = Color.FromArgb(0x0E, 0x70, 0x0E);

    private static int Main(string[] args)
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;

        var outDir = Path.GetFullPath(args.Length > 0
            ? args[0]
            : Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "src", "assets"));

        Directory.CreateDirectory(outDir);

        // 应用图标：白色圆角方底 + 深色标记
        using (var app = RenderApp(1024, Ink))
        {
            Verify(app, "应用图标", background: true);
            WriteIco(Path.Combine(outDir, "icon.ico"), app);
            using var small = Resize(app, 256);
            small.Save(Path.Combine(outDir, "icon.png"), ImageFormat.Png);
        }

        // 已分流状态的应用图标：绿色标记
        using (var appOn = RenderApp(1024, Active))
        {
            Verify(appOn, "已开启图标", background: true);
            WriteIco(Path.Combine(outDir, "icon-on.ico"), appOn);
        }

        // 托盘图标：透明底，只有标记本身
        foreach (var size in TraySizes)
        {
            using (var idle = RenderMark(size, Idle))
            {
                Verify(idle, $"托盘图标 idle-{size}", background: false);
                idle.Save(Path.Combine(outDir, $"tray-idle-{size}.png"), ImageFormat.Png);
            }

            using (var active = RenderMark(size, Active))
            {
                Verify(active, $"托盘图标 active-{size}", background: false);
                active.Save(Path.Combine(outDir, $"tray-active-{size}.png"), ImageFormat.Png);
            }
        }

        Console.WriteLine($"图标已生成：{outDir}");
        Console.WriteLine($"  icon.ico / icon-on.ico（{string.Join("/", IcoSizes)} 多尺寸，32 位 DIB）");
        Console.WriteLine("  icon.png（256）");
        Console.WriteLine($"  tray-idle/active-{{{string.Join(",", TraySizes)}}}.png");
        Console.WriteLine("  自检：全部通过");

        return 0;
    }

    /// <summary>应用图标：圆角方底 + 居中的标记。</summary>
    private static Bitmap RenderApp(int size, Color color)
    {
        var bitmap = NewCanvas(size);

        using var graphics = Graphics.FromImage(bitmap);
        graphics.SmoothingMode = SmoothingMode.AntiAlias;
        graphics.CompositingQuality = CompositingQuality.HighQuality;

        var radius = size * 0.23f;
        using (var path = RoundedRect(new RectangleF(0, 0, size, size), radius))
        using (var fill = new SolidBrush(Color.White))
        {
            graphics.FillPath(fill, path);
        }

        // 标记占边长的 62%，居中
        var inner = size * 0.62f;
        var offset = (size - inner) / 2f;
        DrawMark(graphics, color, inner, offset, offset);

        return bitmap;
    }

    /// <summary>托盘图标：透明底，标记铺满画布。</summary>
    private static Bitmap RenderMark(int size, Color color)
    {
        var bitmap = NewCanvas(size);

        using var graphics = Graphics.FromImage(bitmap);
        graphics.SmoothingMode = SmoothingMode.AntiAlias;
        graphics.CompositingQuality = CompositingQuality.HighQuality;

        // 小尺寸线条要粗一点才不会断，大尺寸要细一点才不会糊
        var penWidth = size switch
        {
            <= 16 => 2.6f,
            <= 20 => 2.3f,
            <= 24 => 2.0f,
            _ => 1.8f
        };

        DrawMark(graphics, color, size, 0, 0, penWidth);
        return bitmap;
    }

    /// <summary>
    /// 在指定方形区域内画标记。内部按 24 网格设计，再由 area/size 缩放。
    /// 注意：Pen 宽度是缩放后坐标系里的设计单位，不能乘 scale。
    /// </summary>
    private static void DrawMark(Graphics graphics, Color color, float area, float offsetX, float offsetY,
        float penWidth = 2.2f)
    {
        var state = graphics.Save();

        var scale = area / Grid;
        graphics.TranslateTransform(offsetX, offsetY);
        graphics.ScaleTransform(scale, scale);

        // 世界单位笔宽，会随上面的 ScaleTransform 一起缩放
        using var pen = new Pen(color, penWidth)
        {
            StartCap = LineCap.Round,
            EndCap = LineCap.Round,
            LineJoin = LineJoin.Round
        };

        using (var brush = new SolidBrush(color))
        {
            // 左下圆点
            graphics.FillEllipse(brush, 3.6f, 14.2f, 5.6f, 5.6f);
        }

        // 从圆点向右上弯折，再水平伸出去
        using (var path = new GraphicsPath())
        {
            path.AddBezier(
                new PointF(9.4f, 15.4f),
                new PointF(12.6f, 14.0f),
                new PointF(12.6f, 8.4f),
                new PointF(15.4f, 8.4f));
            path.AddLine(new PointF(15.4f, 8.4f), new PointF(18.2f, 8.4f));
            graphics.DrawPath(pen, path);
        }

        // 箭头头
        using (var head = new GraphicsPath())
        {
            head.AddLine(new PointF(16.1f, 6.0f), new PointF(19.2f, 8.4f));
            head.AddLine(new PointF(19.2f, 8.4f), new PointF(16.1f, 10.8f));
            graphics.DrawPath(pen, head);
        }

        graphics.Restore(state);
    }

    private static Bitmap NewCanvas(int size) => new(size, size, PixelFormat.Format32bppArgb);

    /// <summary>四角圆角矩形路径。</summary>
    private static GraphicsPath RoundedRect(RectangleF bounds, float radius)
    {
        var diameter = radius * 2;
        var path = new GraphicsPath();

        path.AddArc(bounds.X, bounds.Y, diameter, diameter, 180, 90);
        path.AddArc(bounds.Right - diameter, bounds.Y, diameter, diameter, 270, 90);
        path.AddArc(bounds.Right - diameter, bounds.Bottom - diameter, diameter, diameter, 0, 90);
        path.AddArc(bounds.X, bounds.Bottom - diameter, diameter, diameter, 90, 90);
        path.CloseFigure();

        return path;
    }

    /// <summary>高质量缩小；用平铺包裹避免边缘出现半透明黑边。</summary>
    private static Bitmap Resize(Bitmap source, int size)
    {
        var bitmap = NewCanvas(size);

        using var graphics = Graphics.FromImage(bitmap);
        graphics.CompositingMode = CompositingMode.SourceCopy;
        graphics.CompositingQuality = CompositingQuality.HighQuality;
        graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
        graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
        graphics.SmoothingMode = SmoothingMode.AntiAlias;

        using var attributes = new ImageAttributes();
        attributes.SetWrapMode(WrapMode.TileFlipXY);

        graphics.DrawImage(
            source,
            new Rectangle(0, 0, size, size),
            0,
            0,
            source.Width,
            source.Height,
            GraphicsUnit.Pixel,
            attributes);

        return bitmap;
    }

    /// <summary>
    /// 生成后自检，防止再次出现「整张图被糊成单色」这种回归。
    /// 圆角图标的四角本来就是透明，所以检查中心而不是角落。
    /// </summary>
    private static void Verify(Bitmap bitmap, string name, bool background)
    {
        // 中心必须落在标记上：不透明且是深色
        var center = bitmap.GetPixel(bitmap.Width / 2, bitmap.Height / 2);

        if (center.A < 200)
        {
            Fail($"{name}：中心像素应不透明，实际 A={center.A}");
        }

        // 扫描整图，统计深色 / 白色 / 透明像素
        var dark = 0;
        var white = 0;
        var transparent = 0;
        var total = 0;
        var step = Math.Max(1, bitmap.Width / 64);

        for (var y = 0; y < bitmap.Height; y += step)
        {
            for (var x = 0; x < bitmap.Width; x += step)
            {
                var pixel = bitmap.GetPixel(x, y);
                total++;

                if (pixel.A < 16)
                {
                    transparent++;
                }
                else if (pixel.R < 120 && pixel.G < 120 && pixel.B < 120)
                {
                    dark++;
                }
                else if (pixel is { R: > 245, G: > 245, B: > 245 })
                {
                    white++;
                }
            }
        }

        if (dark == 0)
        {
            Fail($"{name}：没有任何深色像素，标记没画上去");
        }

        // 深色像素不能占太多，否则说明标记糊成了一大片
        if (dark > total * 0.45)
        {
            Fail($"{name}：深色像素占 {dark * 100 / total}%，标记已经糊成一片");
        }

        // 有底图时白色必须占多数（圆角外允许透明）
        if (background && white < total * 0.35)
        {
            Fail($"{name}：白色底只占 {white * 100 / total}%，底图没铺好");
        }

        // 托盘图标是透明底，必须有透明像素
        if (!background && transparent < total * 0.35)
        {
            Fail($"{name}：透明像素只占 {transparent * 100 / total}%，底色没透出来");
        }
    }

    private static void Fail(string message)
    {
        Console.Error.WriteLine($"自检失败：{message}");
        Environment.Exit(1);
    }

    /// <summary>写多尺寸 ICO；每个尺寸用 32 位 DIB 条目，兼容性最好。</summary>
    private static void WriteIco(string path, Bitmap source)
    {
        var images = IcoSizes
            .Select(size =>
            {
                using var scaled = Resize(source, size);
                return (Size: size, Bytes: ToDibBytes(scaled));
            })
            .ToList();

        using var stream = File.Create(path);
        using var writer = new BinaryWriter(stream);

        writer.Write((ushort)0);                // 保留
        writer.Write((ushort)1);                // 类型：图标
        writer.Write((ushort)images.Count);

        var offset = 6 + 16 * images.Count;

        foreach (var (size, bytes) in images)
        {
            // 256 尺寸在 ICO 目录里写 0
            var dimension = (byte)(size >= 256 ? 0 : size);

            writer.Write(dimension);            // 宽
            writer.Write(dimension);            // 高
            writer.Write((byte)0);              // 调色板数量
            writer.Write((byte)0);              // 保留
            writer.Write((ushort)1);            // 平面数
            writer.Write((ushort)32);           // 位深
            writer.Write(bytes.Length);
            writer.Write(offset);

            offset += bytes.Length;
        }

        foreach (var (_, bytes) in images)
        {
            writer.Write(bytes);
        }
    }

    /// <summary>
    /// 转成 ICO 里的 32 位 DIB：
    /// BITMAPINFOHEADER（高度写两倍）+ 自下而上的 BGRA 像素 + 1bpp AND 掩码。
    /// </summary>
    private static byte[] ToDibBytes(Bitmap bitmap)
    {
        var width = bitmap.Width;
        var height = bitmap.Height;

        // 先把像素读成非预乘 BGRA。
        // 关键：完全透明的像素必须把 RGB 也刷成白色。
        // 否则 RGB 会留在 (0,0,0)，而部分图标渲染路径（Explorer 缩放、旧式提取）
        // 只看 RGB 不看 alpha，圆角外的透明角就会显示成黑角甚至整块黑。
        var pixels = new byte[width * height * 4];

        for (var y = 0; y < height; y++)
        {
            for (var x = 0; x < width; x++)
            {
                var color = bitmap.GetPixel(x, y);
                var index = (y * width + x) * 4;

                if (color.A < 8)
                {
                    // 透明区：RGB 刷白，alpha 归零
                    pixels[index] = 255;
                    pixels[index + 1] = 255;
                    pixels[index + 2] = 255;
                    pixels[index + 3] = 0;
                    continue;
                }

                pixels[index] = color.B;
                pixels[index + 1] = color.G;
                pixels[index + 2] = color.R;
                pixels[index + 3] = color.A;
            }
        }

        // AND 掩码：每行按 4 字节对齐，1 表示完全透明
        var maskStride = ((width + 31) / 32) * 4;
        var mask = new byte[maskStride * height];

        for (var y = 0; y < height; y++)
        {
            for (var x = 0; x < width; x++)
            {
                var alpha = pixels[(y * width + x) * 4 + 3];
                if (alpha == 0)
                {
                    // 位序：最高位对应最左边的像素
                    mask[(height - 1 - y) * maskStride + (x / 8)] |= (byte)(0x80 >> (x % 8));
                }
            }
        }

        using var buffer = new MemoryStream();
        using var writer = new BinaryWriter(buffer);

        // BITMAPINFOHEADER，40 字节
        writer.Write(40);                       // biSize
        writer.Write(width);                    // biWidth
        writer.Write(height * 2);               // biHeight：XOR + AND
        writer.Write((ushort)1);                // biPlanes
        writer.Write((ushort)32);               // biBitCount
        writer.Write(0);                        // biCompression = BI_RGB
        writer.Write(pixels.Length + mask.Length);
        writer.Write(0);                        // biXPelsPerMeter
        writer.Write(0);                        // biYPelsPerMeter
        writer.Write(0);                        // biClrUsed
        writer.Write(0);                        // biClrImportant

        // 像素数据自下而上
        for (var y = height - 1; y >= 0; y--)
        {
            writer.Write(pixels, y * width * 4, width * 4);
        }

        writer.Write(mask);
        writer.Flush();

        return buffer.ToArray();
    }
}