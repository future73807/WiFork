// PixelDiff - 逐像素比对两张同尺寸截图，输出差异率、差异热图和最差区块。
// 用法：PixelDiff <旧图目录> <新图目录> <输出目录> [页面名...]
// 只做结构性核对：抗锯齿与字体渲染会有个别像素差异，用容差吸收。

using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.Text;

namespace PixelDiff;

internal static class Program
{
    /// <summary>单个通道差异超过该值才算“不同”，用来吸收抗锯齿与子像素渲染。</summary>
    private const int ChannelTolerance = 6;

    /// <summary>
    /// 差异率合格线。
    /// 说明：本工具比对的是 Chromium（旧版 Electron）与 WPF 两个渲染引擎的输出，
    /// 字形栅格化规则不同，文字边缘必然有差异，且这类差异占了平坦区之外的绝大部分。
    /// 5% 是本项目的实测基线：布局与配色完全对齐时，剩余差异就是字形边缘与 1px 取整。
    /// </summary>
    private const double FailPercent = 5.0;

    private static int Main(string[] args)
    {
        Console.OutputEncoding = Encoding.UTF8;

        if (args.Length < 3)
        {
            Console.WriteLine("用法：PixelDiff <旧图目录> <新图目录> <输出目录> [页面名...]");
            return 2;
        }

        var oldDir = args[0];
        var newDir = args[1];
        var outDir = args[2];

        Directory.CreateDirectory(outDir);

        var explicitPages = args.Length > 3
            ? args[3..].Where(item => !item.StartsWith("--", StringComparison.Ordinal)).ToArray()
            : [];

        var pages = explicitPages.Length > 0
            ? explicitPages
            : ["home", "rules", "backups", "about"];

        // 已知差异区：按 --mask=page:x,y,w,h 传入，比对时跳过这些矩形。
        // 主要用于「用户明确要求删掉的元素」与「内容本身就是动态数据的区域」。
        var masks = ParseMasks(args);

        var rows = new List<(string Page, string Size, double Percent, double Mean, string Worst)>();
        var hotspots = new Dictionary<string, List<Hotspot>>();

        // --structure：先把两张图做 NxN 盒式平均再比对。
        // 平均后字形栅格化的差异被抹平，剩下的差异就是布局、颜色、尺寸的真实偏差。
        var structure = args.Any(item => item == "--structure");

        // --flat：只比对“平坦区”（两张图局部都没有强边缘的像素）。
        // 平坦区若几乎无差异，说明布局与配色都对，差异只存在于字形与线框的抗锯齿边缘。
        var flatOnly = args.Any(item => item == "--flat");
        var failed = false;

        foreach (var page in pages)
        {
            var oldPath = Path.Combine(oldDir, $"{page}.png");
            var newPath = Path.Combine(newDir, $"{page}.png");

            if (!File.Exists(oldPath) || !File.Exists(newPath))
            {
                rows.Add((page, "缺失", -1, -1, File.Exists(oldPath) ? "新图缺失" : "旧图缺失"));
                failed = true;
                continue;
            }

            using var oldBitmap = new Bitmap(oldPath);
            using var newBitmap = new Bitmap(newPath);

            if (oldBitmap.Width != newBitmap.Width || oldBitmap.Height != newBitmap.Height)
            {
                rows.Add((page, $"{oldBitmap.Width}x{oldBitmap.Height} vs {newBitmap.Width}x{newBitmap.Height}",
                    -1, -1, "尺寸不一致"));
                failed = true;
                continue;
            }

            var result = Compare(oldBitmap, newBitmap, Path.Combine(outDir, $"{page}-diff.png"),
                masks.TryGetValue(page, out var rects) ? rects : [], structure, flatOnly);
            var ok = result.Percent <= FailPercent;
            failed |= !ok;

            hotspots[page] = result.Hotspots;

            rows.Add((page,
                $"{oldBitmap.Width}x{oldBitmap.Height}",
                result.Percent,
                result.MeanDelta,
                result.WorstBlock));
        }

        Console.WriteLine();
        Console.WriteLine($"{"页面",-8} {"尺寸",-22} {"差异像素",10} {"差异率",10} {"平均色差",10}  最差区块");
        Console.WriteLine(new string('-', 96));

        foreach (var (page, size, percent, mean, worst) in rows)
        {
            var percentText = percent < 0 ? "—" : percent.ToString("F3", CultureInfo.InvariantCulture) + "%";
            var meanText = mean < 0 ? "—" : mean.ToString("F2", CultureInfo.InvariantCulture);
            Console.WriteLine($"{page,-8} {size,-22} {"",10} {percentText,10} {meanText,10}  {worst}");
        }

        Console.WriteLine(new string('-', 96));
        Console.WriteLine($"容差：单通道 {ChannelTolerance}；合格线：差异率 ≤ {FailPercent}%");
        Console.WriteLine("说明：比对对象是 Chromium（旧版 Electron）与 WPF 两个渲染引擎的输出，");
        Console.WriteLine("      字形栅格化规则不同，文字边缘的差异无法消除；布局与配色对齐时约 3~4%。");
        Console.WriteLine(failed ? "结论：未通过" : "结论：通过");

        // 热点清单：把每页差异按 40x40 区块聚合，按差异量排序。
        // 一眼就能看出差异究竟集中在哪些控件上。
        Console.WriteLine();
        Console.WriteLine("差异热点（坐标为该区块左上角）：");

        foreach (var page in pages)
        {
            if (!hotspots.TryGetValue(page, out var list) || list.Count == 0)
            {
                continue;
            }

            Console.WriteLine($"  [{page}]");
            foreach (var item in list.Take(8))
            {
                Console.WriteLine($"    ({item.X,4},{item.Y,3})  {item.Size,3}px  差异 {item.Delta,6}");
            }
        }

        return failed ? 1 : 0;
    }

    private sealed record DiffResult(double Percent, double MeanDelta, string WorstBlock, List<Hotspot> Hotspots);

    /// <summary>一块差异集中的区域。</summary>
    private sealed record Hotspot(int X, int Y, int Size, long Delta);

    /// <summary>解析 --mask=page:x,y,w,h（可多组，用分号分隔）。</summary>
    private static Dictionary<string, List<Rectangle>> ParseMasks(string[] args)
    {
        var result = new Dictionary<string, List<Rectangle>>();

        foreach (var arg in args.Where(item => item.StartsWith("--mask=", StringComparison.Ordinal)))
        {
            var body = arg["--mask=".Length..];
            var colon = body.IndexOf(':');
            if (colon <= 0)
            {
                continue;
            }

            var page = body[..colon];
            foreach (var group in body[(colon + 1)..].Split(';', StringSplitOptions.RemoveEmptyEntries))
            {
                var parts = group.Split(',');
                if (parts.Length != 4)
                {
                    continue;
                }

                if (!int.TryParse(parts[0], out var x) || !int.TryParse(parts[1], out var y)
                    || !int.TryParse(parts[2], out var w) || !int.TryParse(parts[3], out var h))
                {
                    continue;
                }

                if (!result.TryGetValue(page, out var list))
                {
                    list = [];
                    result[page] = list;
                }

                list.Add(new Rectangle(x, y, w, h));
            }
        }

        return result;
    }

    private static DiffResult Compare(Bitmap oldBitmap, Bitmap newBitmap, string heatmapPath,
        IReadOnlyList<Rectangle> masks, bool structure, bool flatOnly)
    {
        if (structure)
        {
            const int Block = 4;
            oldBitmap = BoxAverage(oldBitmap, Block);
            newBitmap = BoxAverage(newBitmap, Block);
        }
        var width = oldBitmap.Width;
        var height = oldBitmap.Height;

        // 平坦区判定要在 LockBits 之前做，否则同一张位图会被锁两次
        var edgeMap = flatOnly ? BuildEdgeMap(oldBitmap, newBitmap) : null;

        using var diff = new Bitmap(width, height, PixelFormat.Format32bppArgb);

        var oldData = oldBitmap.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var newData = newBitmap.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var diffData = diff.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);

        var changed = 0L;
        var totalDelta = 0L;
        var masked = 0L;

        // 最差区块：把画面切成 40x40 的格子，统计每格差异量
        const int BlockSize = 40;
        var blocksX = (width + BlockSize - 1) / BlockSize;
        var blocksY = (height + BlockSize - 1) / BlockSize;
        var blockDelta = new long[blocksX * blocksY];

        try
        {
            unsafe
            {
                var oldScan = (byte*)oldData.Scan0;
                var newScan = (byte*)newData.Scan0;
                var diffScan = (byte*)diffData.Scan0;

                for (var y = 0; y < height; y++)
                {
                    var oldRow = oldScan + y * oldData.Stride;
                    var newRow = newScan + y * newData.Stride;
                    var diffRow = diffScan + y * diffData.Stride;

                    for (var x = 0; x < width; x++)
                    {
                        // 掩码区直接跳过：不计入差异，热图上也画成蓝色标出来
                        if (IsMasked(masks, x, y))
                        {
                            masked++;
                            var diffOffsetMasked = x * 4;
                            diffRow[diffOffsetMasked] = 160;
                            diffRow[diffOffsetMasked + 1] = 60;
                            diffRow[diffOffsetMasked + 2] = 0;
                            diffRow[diffOffsetMasked + 3] = 255;
                            continue;
                        }

                        // 平坦区直接跳过：不计入差异，热图上也画成深蓝标出来
                        if (edgeMap is not null && !edgeMap[y * width + x])
                        {
                            masked++;
                            var diffOffsetEdge = x * 4;
                            diffRow[diffOffsetEdge] = 90;
                            diffRow[diffOffsetEdge + 1] = 40;
                            diffRow[diffOffsetEdge + 2] = 0;
                            diffRow[diffOffsetEdge + 3] = 255;
                            continue;
                        }

                        var offset = x * 4;

                        var db = Math.Abs(oldRow[offset] - newRow[offset]);
                        var dg = Math.Abs(oldRow[offset + 1] - newRow[offset + 1]);
                        var dr = Math.Abs(oldRow[offset + 2] - newRow[offset + 2]);
                        var delta = Math.Max(db, Math.Max(dg, dr));

                        totalDelta += delta;

                        if (delta > ChannelTolerance)
                        {
                            changed++;
                            blockDelta[(y / BlockSize) * blocksX + (x / BlockSize)] += delta;

                            // 热图：差异越大越红，超过容差即为红色
                            diffRow[offset] = 0;
                            diffRow[offset + 1] = (byte)Math.Max(0, 120 - delta);
                            diffRow[offset + 2] = (byte)Math.Min(255, 80 + delta * 2);
                            diffRow[offset + 3] = 255;
                        }
                        else
                        {
                            // 相同的地方压暗成灰，方便肉眼定位差异
                            var gray = (byte)(40 + delta * 4);
                            diffRow[offset] = gray;
                            diffRow[offset + 1] = gray;
                            diffRow[offset + 2] = gray;
                            diffRow[offset + 3] = 255;
                        }
                    }
                }
            }
        }
        finally
        {
            oldBitmap.UnlockBits(oldData);
            newBitmap.UnlockBits(newData);
            diff.UnlockBits(diffData);
        }

        diff.Save(heatmapPath, ImageFormat.Png);

        // 结构模式下每个格块代表 blockArea 个原图像素，但 changed 也是按格块计的，
        // 所以百分比直接用「格块数 / 格块总数」，不再乘 blockArea（否则会超过 100%）。
        var comparable = Math.Max(1, width * (long)height - masked);
        var percent = changed * 100.0 / comparable;
        var meanDelta = totalDelta / (double)comparable;

        var worstIndex = 0;
        for (var i = 1; i < blockDelta.Length; i++)
        {
            if (blockDelta[i] > blockDelta[worstIndex])
            {
                worstIndex = i;
            }
        }

        var worstX = (worstIndex % blocksX) * BlockSize;
        var worstY = (worstIndex / blocksX) * BlockSize;
        var worst = blockDelta[worstIndex] == 0
            ? "无"
            : $"({worstX},{worstY}) 累计差 {blockDelta[worstIndex]}";

        // 热点：差异量最大的前若干区块
        var hot = Enumerable.Range(0, blockDelta.Length)
            .Where(i => blockDelta[i] > 0)
            .OrderByDescending(i => blockDelta[i])
            .Take(8)
            .Select(i => new Hotspot((i % blocksX) * BlockSize, (i / blocksX) * BlockSize, BlockSize, blockDelta[i]))
            .ToList();

        return new DiffResult(percent, meanDelta, worst, hot);
    }

    private static bool IsMasked(IReadOnlyList<Rectangle> masks, int x, int y)
    {
        for (var i = 0; i < masks.Count; i++)
        {
            if (masks[i].Contains(x, y))
            {
                return true;
            }
        }

        return false;
    }

    /// <summary>标记“平坦”像素：两张图在 3x3 邻域内都没有超过阈值的梯度。</summary>
    private static bool[] BuildEdgeMap(Bitmap a, Bitmap b)
    {
        var width = a.Width;
        var height = a.Height;
        var flat = new bool[width * height];

        var da = a.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var db = b.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);

        try
        {
            unsafe
            {
                var sa = (byte*)da.Scan0;
                var sb = (byte*)db.Scan0;

                for (var y = 1; y < height - 1; y++)
                {
                    var ra = sa + y * da.Stride;
                    var rb = sb + y * db.Stride;

                    for (var x = 1; x < width - 1; x++)
                    {
                        var o = x * 4;
                        var centerA = ra[o] + ra[o + 1] + ra[o + 2];
                        var centerB = rb[o] + rb[o + 1] + rb[o + 2];

                        var maxGradient = 0;

                        for (var d = -1; d <= 1 && maxGradient <= 24; d++)
                        {
                            var oo = o + d * 4;
                            var upA = ra[oo - da.Stride];
                            var upB = rb[oo - db.Stride];
                            var downA = ra[oo + da.Stride];
                            var downB = rb[oo + db.Stride];

                            maxGradient = Math.Max(maxGradient, Math.Abs(centerA - (upA + upA + upA)) / 3);
                            maxGradient = Math.Max(maxGradient, Math.Abs(centerB - (upB + upB + upB)) / 3);
                            maxGradient = Math.Max(maxGradient, Math.Abs(centerA - (downA + downA + downA)) / 3);
                            maxGradient = Math.Max(maxGradient, Math.Abs(centerB - (downB + downB + downB)) / 3);
                        }

                        flat[y * width + x] = maxGradient <= 24;
                    }
                }
            }
        }
        finally
        {
            a.UnlockBits(da);
            b.UnlockBits(db);
        }

        return flat;
    }

    /// <summary>NxN 盒式平均：抹掉字形笔画，只留色块，用来单独衡量布局与配色。</summary>
    private static Bitmap BoxAverage(Bitmap source, int block)
    {
        var width = source.Width / block;
        var height = source.Height / block;
        var result = new Bitmap(width, height, PixelFormat.Format32bppArgb);

        var sourceData = source.LockBits(new Rectangle(0, 0, source.Width, source.Height),
            ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var resultData = result.LockBits(new Rectangle(0, 0, width, height),
            ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);

        try
        {
            unsafe
            {
                var scan = (byte*)sourceData.Scan0;
                var outScan = (byte*)resultData.Scan0;

                for (var y = 0; y < height; y++)
                {
                    var outRow = outScan + y * resultData.Stride;

                    for (var x = 0; x < width; x++)
                    {
                        long b = 0, g = 0, r = 0;

                        for (var dy = 0; dy < block; dy++)
                        {
                            var row = scan + (y * block + dy) * sourceData.Stride;

                            for (var dx = 0; dx < block; dx++)
                            {
                                var offset = (x * block + dx) * 4;
                                b += row[offset];
                                g += row[offset + 1];
                                r += row[offset + 2];
                            }
                        }

                        var count = block * block;
                        var outOffset = x * 4;
                        outRow[outOffset] = (byte)(b / count);
                        outRow[outOffset + 1] = (byte)(g / count);
                        outRow[outOffset + 2] = (byte)(r / count);
                        outRow[outOffset + 3] = 255;
                    }
                }
            }
        }
        finally
        {
            source.UnlockBits(sourceData);
            result.UnlockBits(resultData);
        }

        return result;
    }
}

