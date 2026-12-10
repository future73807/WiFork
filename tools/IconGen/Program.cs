// IconGen - 用 System.Drawing 生成应用图标与托盘图标，不依赖 Electron。
// 图形：左下圆点 + 向右弯折的箭头，即「一条路径分出去」的意思。
// 设计网格 24x24，所有尺寸都从大图高质量缩放，小尺寸也保持边缘干净。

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
        var outDir = Path.GetFullPath(args.Length > 0 ? args[0] : Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "src", "assets"));
        Directory.CreateDirectory(outDir);

        // 应用图标：白色圆角方底 + 深色标记
        using (var app = RenderApp(1024, Ink))
        {
            WriteIco(Path.Combine(outDir, "icon.ico"), app);
            SavePng(Resize(app, 256), Path.Combine(outDir, "icon.png"));
        }

        // 已分流状态的应用图标：绿色标记
        using (var appOn = RenderApp(1024, Active))
        {
            WriteIco(Path.Combine(outDir, "icon-on.ico"), appOn);
        }

        // 托盘图标：透明底，只有标记本身
        foreach (var size in TraySizes)
        {
            using (var idle = RenderMark(size, Idle))
            {
                SavePng(idle, Path.Combine(outDir, $"tray-idle-{size}.png"));
            }

            using (var active = RenderMark(size, Active))
            {
                SavePng(active, Path.Combine(outDir, $"tray-active-{size}.png"));
            }
        }

        Console.WriteLine($"图标已生成：{outDir}");
        Console.WriteLine($"  icon.ico / icon-on.ico（{string.Join("/", IcoSizes)} 多尺寸）");
        Console.WriteLine($"  icon.png（256）");
        Console.WriteLine($"  tray-idle/active-{{{string.Join(",", TraySizes)}}}.png");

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

        // 小尺寸要加粗，缩到 16px 时线条才不会消失；大尺寸要收细，否则糊成一团
        var penWidth = size switch
        {
            <= 16 => 2.4f,
            <= 20 => 2.0f,
            <= 24 => 1.7f,
            _ => 1.4f
        };

        DrawMark(graphics, color, size, 0, 0, penWidth);
        return bitmap;
    }

    /// <summary>在指定方形区域内画标记；内部按 24 网格设计，再由 size 缩放。</summary>
    private static void DrawMark(Graphics graphics, Color color, float area, float offsetX, float offsetY, float penWidth = 2.2f)
    {
        var state = graphics.Save();

        var scale = area / Grid;
        graphics.TranslateTransform(offsetX, offsetY);
        graphics.ScaleTransform(scale, scale);

        // GDI+ 的笔宽是设备像素，不随变换缩放，必须自己乘上比例
        using var pen = new Pen(color, penWidth * scale)
        {
            StartCap = LineCap.Round,
            EndCap = LineCap.Round,
            LineJoin = LineJoin.Round
        };

        using (var brush = new SolidBrush(color))
        {
            // 左下圆点
            graphics.FillEllipse(brush, 3.4f, 14.4f, 6.0f, 6.0f);
        }

        // 从圆点向右上弯折，再水平伸出去
        using (var path = new GraphicsPath())
        {
            path.AddBezier(
                new PointF(9.2f, 15.6f),
                new PointF(12.8f, 14.0f),
                new PointF(12.8f, 8.2f),
                new PointF(15.6f, 8.2f));
            path.AddLine(new PointF(15.6f, 8.2f), new PointF(18.6f, 8.2f));
            graphics.DrawPath(pen, path);
        }

        // 箭头头
        using (var head = new GraphicsPath())
        {
            head.AddLine(new PointF(16.2f, 5.6f), new PointF(19.4f, 8.2f));
            head.AddLine(new PointF(19.4f, 8.2f), new PointF(16.2f, 10.8f));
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

    /// <summary>写多尺寸 ICO；每个尺寸用 PNG 压缩条目（Vista 起支持）。</summary>
    private static void WriteIco(string path, Bitmap source)
    {
        var images = IcoSizes
            .Select(size => (Size: size, Bytes: ToPngBytes(Resize(source, size))))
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

    private static byte[] ToPngBytes(Bitmap bitmap)
    {
        using var buffer = new MemoryStream();
        bitmap.Save(buffer, ImageFormat.Png);
        bitmap.Dispose();
        return buffer.ToArray();
    }

    private static void SavePng(Bitmap bitmap, string path)
    {
        using (bitmap)
        {
            bitmap.Save(path, ImageFormat.Png);
        }
    }
}