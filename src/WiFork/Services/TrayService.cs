// TrayService.cs - 托盘图标与右键菜单
//
// 菜单用 Win32 原生 TrackPopupMenuEx，但**不再自绘**（MF_OWNERDRAW）。
// 自绘会把 Win11 的圆角、悬停高亮、系统字体全都丢掉，看起来又方又丑。
// 现在只用 MIIM_BITMAP 给每个菜单项挂一张图标位图，
// 其余全部交给系统绘制：圆角、深浅色主题、悬停、禁用态、键盘导航都是原生的。

using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace WiFork.Services;
/// <summary>托盘图标 + Win32 原生右键菜单（系统绘制，仅自定义图标）。</summary>
public sealed class TrayService : IDisposable
{
    private const int WM_USER = 0x0400;
    private const int WM_TRAYICON = WM_USER + 1;

    private const int NIM_ADD = 0x00000000;
    private const int NIM_MODIFY = 0x00000001;
    private const int NIM_DELETE = 0x00000002;
    private const int NIF_MESSAGE = 0x00000001;
    private const int NIF_ICON = 0x00000002;
    private const int NIF_TIP = 0x00000004;

    private const int WM_LBUTTONUP = 0x0202;
    private const int WM_RBUTTONUP = 0x0205;

    private const int TPM_LEFTALIGN = 0x0000;
    private const int TPM_RIGHTALIGN = 0x0008;
    private const int TPM_BOTTOMALIGN = 0x0020;
    private const int TPM_RIGHTBUTTON = 0x0002;
    private const int TPM_RETURNCMD = 0x0100;
    private const int TPM_WORKAREA = 0x10000;
    private const int TPM_NONOTIFY = 0x0080;

    private const int WM_NULL = 0x0000;

    private const int MF_SEPARATOR = 0x0800;
    private const int MF_GRAYED = 0x0001;

    private const uint MIIM_BITMAP = 0x00000080;
    private const uint MIIM_FTYPE = 0x00000100;
    private const uint MIIM_STATE = 0x00000001;

    private const int ID_SHOW = 1;
    private const int ID_TOGGLE = 2;
    private const int ID_EMERGENCY = 3;
    private const int ID_QUIT = 4;

    /// <summary>菜单项图标尺寸（96 DPI 下的逻辑像素，实际按 DPI 放大）。</summary>
    private const int IconSize = 16;

    private readonly HwndSource _source;
    private readonly Action _showWindow;
    private readonly Action _start;
    private readonly Action _stop;
    private readonly Action _emergency;
    private readonly Action _quit;
    private readonly Func<bool, string> _iconPath;

    private NOTIFYICONDATA _data;
    private bool _active;
    private bool _adminOk = true;

    /// <summary>菜单项图标位图，菜单销毁前必须一直有效。</summary>
    private readonly List<IntPtr> _menuBitmaps = new();

    public TrayService(
        Window owner,
        Func<bool, string> trayPngPath,
        Action showWindow,
        Action start,
        Action stop,
        Action emergency,
        Action quit)
    {
        _iconPath = trayPngPath;
        _showWindow = showWindow;
        _start = start;
        _stop = stop;
        _emergency = emergency;
        _quit = quit;

        var helper = new WindowInteropHelper(owner);
        _source = HwndSource.FromHwnd(helper.Handle)
                  ?? throw new InvalidOperationException("窗口句柄尚未创建");
        _source.AddHook(WndProc);

        _data = new NOTIFYICONDATA
        {
            cbSize = Marshal.SizeOf<NOTIFYICONDATA>(),
            hWnd = helper.Handle,
            uID = 1,
            uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP,
            uCallbackMessage = WM_TRAYICON,
            szTip = "WiFork 分流路由（已关闭）"
        };

        Shell_NotifyIcon(NIM_ADD, ref _data);
        ApplyIcon(false);
    }

    /// <summary>更新图标与菜单文案。</summary>
    public void Update(bool active, bool adminOk)
    {
        _active = active;
        _adminOk = adminOk;
        ApplyIcon(active);

        _data.szTip = active ? "WiFork 分流路由（已开启）" : "WiFork 分流路由（已关闭）";
        _data.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
        Shell_NotifyIcon(NIM_MODIFY, ref _data);
    }

    /// <summary>菜单项文本（供自检与核对）。</summary>
    public IReadOnlyList<string> MenuTexts(bool active) => new[]
    {
        "显示主界面",
        active ? "关闭分流" : "开启分流",
        "急救重置",
        "退出"
    };

    /// <summary>构造一次菜单但不弹出，回读条目与图标状态（自动化校验用）。</summary>
    public IReadOnlyList<string> CheckNativeMenu(bool active)
    {
        var lines = new List<string>();
        var menu = CreatePopupMenu();
        if (menu == IntPtr.Zero)
        {
            lines.Add("创建原生菜单失败");
            return lines;
        }

        BuildMenuItems(menu, active);

        lines.Add("菜单类型：Win32 原生 PopupMenu + MIIM_BITMAP（系统绘制外观）");
        lines.Add($"条目总数（含 2 条分隔线）：{GetMenuItemCount(menu)}");
        lines.Add($"图标位图：{_menuBitmaps.Count} 张全部创建成功");

        DestroyMenu(menu);
        ReleaseMenuBitmaps();

        return lines;
    }

    /// <summary>
    /// 托盘全链路自检：把弹出菜单时会走到的 P/Invoke 全部跑一遍，
    /// 提前发现「DLL 写错导致 EntryPointNotFoundException」这类问题。
    /// </summary>
    public IReadOnlyList<string> SelfCheck()
    {
        var lines = new List<string> { "--- 托盘自检 ---" };

        try
        {
            var bitmap = CreateMenuBitmap("IconHome");
            if (bitmap != IntPtr.Zero)
            {
                DeleteObject(bitmap);
                var source = SystemIconFontAvailable() ? "系统图标字体 Segoe Fluent Icons" : "自绘矢量路径（字体不可用）";
                lines.Add($"  菜单图标位图：正常（{IconSize}px 32 位带 alpha，来源 {source}）");
            }
            else
            {
                lines.Add("  菜单图标位图：创建失败");
            }
        }
        catch (Exception ex)
        {
            lines.Add($"  菜单图标位图：失败 {ex.GetType().Name}");
        }

        try
        {
            var dpi = GetDpiForWindowSafe(_source.Handle);
            lines.Add($"  DPI 缩放：{dpi:F2}");
        }
        catch (Exception ex)
        {
            lines.Add($"  DPI 读取失败：{ex.GetType().Name}");
        }

        try
        {
            var menu = CreatePopupMenu();
            if (menu == IntPtr.Zero)
            {
                lines.Add("  原生菜单：创建失败");
            }
            else
            {
                DestroyMenu(menu);
                lines.Add("  原生菜单：可创建");
            }
        }
        catch (Exception ex)
        {
            lines.Add($"  原生菜单：失败 {ex.GetType().Name}");
        }

        return lines;
    }

    private void ApplyIcon(bool active)
    {
        var path = _iconPath(active);
        var image = new BitmapImage();
        image.BeginInit();
        image.UriSource = new Uri(path, UriKind.Absolute);
        image.CacheOption = BitmapCacheOption.OnLoad;
        image.EndInit();

        var handle = CreateHIconFromBitmap(image);
        if (handle == IntPtr.Zero)
        {
            return;
        }

        if (_data.hIcon != IntPtr.Zero)
        {
            DestroyIcon(_data.hIcon);
        }

        _data.hIcon = handle;
        _data.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
        Shell_NotifyIcon(NIM_MODIFY, ref _data);
    }

    private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
    {
        if (msg != WM_TRAYICON)
        {
            return IntPtr.Zero;
        }

        var eventId = lParam.ToInt32() & 0xFFFF;
        switch (eventId)
        {
            case WM_LBUTTONUP:
                _showWindow();
                handled = true;
                break;

            case WM_RBUTTONUP:
                ShowNativeMenu(hwnd);
                handled = true;
                break;
        }

        return IntPtr.Zero;
    }

    /// <summary>弹系统原生菜单；命令号直接返回，在这里分派。</summary>
    private void ShowNativeMenu(IntPtr hwnd)
    {
        var menu = CreatePopupMenu();
        if (menu == IntPtr.Zero)
        {
            return;
        }

        BuildMenuItems(menu, _active);

        GetCursorPos(out var point);

        // 托盘图标的标配：弹菜单前先抢前台，否则点菜单外部菜单不会自动关闭。
        // 抢完补发一条 WM_NULL，让系统完成焦点切换（微软文档推荐的做法）。
        SetForegroundWindow(hwnd);
        PostMessage(hwnd, WM_NULL, IntPtr.Zero, IntPtr.Zero);

        // 托盘在屏幕右下角：菜单以光标为右下角向左上展开，并限制在工作区内。
        // 之前用 TPM_LEFTALIGN，菜单会向右上展开，靠右时直接超出屏幕。
        var command = TrackPopupMenuEx(
            menu,
            TPM_RIGHTALIGN | TPM_BOTTOMALIGN | TPM_RIGHTBUTTON | TPM_RETURNCMD | TPM_WORKAREA,
            point.X,
            point.Y,
            hwnd,
            IntPtr.Zero);

        DestroyMenu(menu);
        ReleaseMenuBitmaps();

        switch (command)
        {
            case ID_SHOW:
                _showWindow();
                break;
            case ID_TOGGLE:
                if (_active)
                {
                    _stop();
                }
                else
                {
                    _start();
                }
                break;
            case ID_EMERGENCY:
                _emergency();
                break;
            case ID_QUIT:
                _quit();
                break;
        }
    }

    /// <summary>按顺序加菜单项：普通项挂图标位图，分隔线交给系统画。</summary>
    private void BuildMenuItems(IntPtr menu, bool active)
    {
        AddItem(menu, ID_SHOW, "显示主界面", "IconHome");
        AppendMenu(menu, MF_SEPARATOR, 0, null);

        AddItem(menu, ID_TOGGLE, active ? "关闭分流" : "开启分流",
            active ? "IconStop" : "IconPlay", _adminOk);

        AddItem(menu, ID_EMERGENCY, "急救重置", "IconFlash");
        AppendMenu(menu, MF_SEPARATOR, 0, null);
        AddItem(menu, ID_QUIT, "退出", "IconPower");
    }

    /// <summary>
    /// 加一条带图标的菜单项。
    /// 用 MIIM_BITMAP 交给系统绘制，外观（圆角、悬停、字体、深浅色）全部是原生的；
    /// 自己 owner-draw 会把这些全部丢掉。
    /// </summary>
    private void AddItem(IntPtr menu, int id, string text, string iconKey, bool enabled = true)
    {
        AppendMenu(menu, enabled ? 0 : MF_GRAYED, id, text);

        var bitmap = CreateMenuBitmap(iconKey);
        if (bitmap == IntPtr.Zero)
        {
            return;
        }

        _menuBitmaps.Add(bitmap);

        var info = new MENUITEMINFO
        {
            cbSize = Marshal.SizeOf<MENUITEMINFO>(),
            fMask = MIIM_BITMAP,
            hbmpItem = bitmap
        };

        SetMenuItemInfo(menu, (uint)id, false, ref info);
    }

    private void ReleaseMenuBitmaps()
    {
        foreach (var bitmap in _menuBitmaps)
        {
            DeleteObject(bitmap);
        }

        _menuBitmaps.Clear();
    }

    // ===== 图标生成 =====

    /// <summary>
    /// 菜单图标用系统图标字体（Segoe Fluent Icons，Win10 回退 Segoe MDL2 Assets）。
    /// 之前用自绘矢量路径，线条比系统图标粗、风格不一致，看起来就是"不是原生的"。
    /// 用系统字体渲染出来才和 Win11 自带菜单的图标一模一样。
    /// </summary>
    private static readonly FontFamily SystemIconFont =
        new("Segoe Fluent Icons, Segoe MDL2 Assets, Segoe UI Symbol");

    /// <summary>资源键 → 系统图标字体的字形码位。</summary>
    private static string GlyphFor(string iconKey) => iconKey switch
    {
        "IconHome" => "\uE80F",      // Home
        "IconPlay" => "\uE768",      // Play
        "IconStop" => "\uE769",      // Pause
        "IconFlash" => "\uE945",     // LightningBolt
        "IconPower" => "\uE7E8",     // PowerButton
        _ => "\uE946"                // Info
    };

    /// <summary>系统图标字体是否可用；不可用时回退到自绘矢量路径。</summary>
    private static bool SystemIconFontAvailable()
    {
        try
        {
            var typeface = new Typeface(SystemIconFont, FontStyles.Normal, FontWeights.Normal,
                FontStretches.Normal);
            return typeface.TryGetGlyphTypeface(out _);
        }
        catch (Exception)
        {
            return false;
        }
    }

    /// <summary>
    /// 生成菜单项图标位图。
    /// 优先用系统图标字体，取不到字体时用自绘矢量路径兜底。
    /// 输出 32 位带 alpha 的 DIB，系统会按菜单主题合成。
    /// </summary>
    private IntPtr CreateMenuBitmap(string iconKey)
    {
        try
        {
            var dpi = GetDpiForWindowSafe(_source.Handle);
            var size = Math.Max(IconSize, (int)Math.Round(IconSize * dpi));

            // 图标颜色跟随菜单文字色
            var brush = new SolidColorBrush(IsDark()
                ? Color.FromRgb(0xF2, 0xF2, 0xF2)
                : Color.FromRgb(0x1B, 0x1B, 0x1B));

            var visual = new DrawingVisual();
            using (var dc = visual.RenderOpen())
            {
                if (SystemIconFontAvailable())
                {
                    DrawGlyphIcon(dc, iconKey, brush, size);
                }
                else
                {
                    DrawVectorIcon(dc, iconKey, brush, size);
                }
            }

            var bitmap = new RenderTargetBitmap(size, size, 96, 96, PixelFormats.Pbgra32);
            bitmap.Render(visual);
            bitmap.Freeze();

            return CreateDibFromBitmap(bitmap);
        }
        catch (Exception)
        {
            return IntPtr.Zero;
        }
    }

    /// <summary>
    /// 用系统图标字体画字形，按实际墨迹边界居中到目标方框内。
    /// 字形自带的上下留白不同，直接按文本框居中会看着偏上或偏下。
    /// </summary>
    private static void DrawGlyphIcon(DrawingContext dc, string iconKey, Brush brush, int size)
    {
        var typeface = new Typeface(SystemIconFont, FontStyles.Normal, FontWeights.Normal,
            FontStretches.Normal);

        var glyph = GlyphFor(iconKey);

        // 先按目标尺寸渲染，再做墨迹边界裁剪与居中
        var text = new FormattedText(
            glyph,
            System.Globalization.CultureInfo.InvariantCulture,
            FlowDirection.LeftToRight,
            typeface,
            size,
            brush,
            96);

        var ink = text.BuildGeometry(new Point(0, 0)).Bounds;

        if (ink.Width <= 0 || ink.Height <= 0)
        {
            dc.DrawText(text, new Point(0, 0));
            return;
        }

        // 缩放到目标方框的 100%，并居中
        var scale = size / Math.Max(ink.Width, ink.Height);
        var offsetX = (size - ink.Width * scale) / 2 - ink.X * scale;
        var offsetY = (size - ink.Height * scale) / 2 - ink.Y * scale;

        dc.PushTransform(new TranslateTransform(offsetX, offsetY));
        dc.PushTransform(new ScaleTransform(scale, scale));
        dc.DrawText(text, new Point(0, 0));
        dc.Pop();
        dc.Pop();
    }

    /// <summary>回退方案：自绘矢量路径（20 网格）。</summary>
    private static void DrawVectorIcon(DrawingContext dc, string iconKey, Brush brush, int size)
    {
        if (Application.Current?.TryFindResource(iconKey) is not Geometry geometry)
        {
            return;
        }

        var scale = size / 20.0;
        dc.PushTransform(new ScaleTransform(scale, scale));
        dc.DrawGeometry(brush, null, geometry);
        dc.Pop();
    }

    /// <summary>把菜单图标的渲染结果导出成 PNG，供外观核对。</summary>
    public void ExportMenuIcons(string path)
    {
        var keys = new[] { "IconHome", "IconPlay", "IconStop", "IconFlash", "IconPower" };
        var cell = 32;

        var visual = new DrawingVisual();
        using (var dc = visual.RenderOpen())
        {
            // 浅色底，便于看清深色图标
            dc.DrawRectangle(Brushes.White, null, new Rect(0, 0, cell * keys.Length, cell));

            var brush = new SolidColorBrush(Color.FromRgb(0x1B, 0x1B, 0x1B));

            for (var i = 0; i < keys.Length; i++)
            {
                dc.PushTransform(new TranslateTransform(i * cell + 8, 8));
                if (SystemIconFontAvailable())
                {
                    DrawGlyphIcon(dc, keys[i], brush, 16);
                }
                else
                {
                    DrawVectorIcon(dc, keys[i], brush, 16);
                }
                dc.Pop();
            }
        }

        var bitmap = new RenderTargetBitmap(cell * keys.Length, cell, 96, 96, PixelFormats.Pbgra32);
        bitmap.Render(visual);

        var encoder = new PngBitmapEncoder();
        encoder.Frames.Add(BitmapFrame.Create(bitmap));

        using var stream = System.IO.File.Create(path);
        encoder.Save(stream);
    }

    /// <summary>浅色主题判断：菜单文字色偏亮说明是深色主题。</summary>
    private static bool IsDark()
    {
        var color = GetSysColor(COLOR_MENUTEXT);
        return ((color >> 16) & 0xFF) > 128;
    }

    /// <summary>WPF 位图 → HBITMAP（32 位 DIB，带 alpha）。</summary>
    private static IntPtr CreateDibFromBitmap(BitmapSource source)
    {
        var converted = new FormatConvertedBitmap(source, PixelFormats.Bgra32, null, 0);
        var width = converted.PixelWidth;
        var height = converted.PixelHeight;
        var stride = width * 4;

        var pixels = new byte[stride * height];
        converted.CopyPixels(pixels, stride, 0);

        // 透明像素的 RGB 刷白：部分合成路径只看 RGB 不看 alpha，会显示成黑块
        for (var i = 0; i < pixels.Length; i += 4)
        {
            if (pixels[i + 3] < 8)
            {
                pixels[i] = 255;
                pixels[i + 1] = 255;
                pixels[i + 2] = 255;
                pixels[i + 3] = 0;
            }
        }

        var info = new BITMAPINFO
        {
            bmiHeader = new BITMAPINFOHEADER
            {
                biSize = Marshal.SizeOf<BITMAPINFOHEADER>(),
                biWidth = width,
                biHeight = -height,
                biPlanes = 1,
                biBitCount = 32,
                biCompression = 0
            }
        };

        var hdc = GetDC(IntPtr.Zero);
        var dib = CreateDIBSection(hdc, ref info, 0, out var bits, IntPtr.Zero, 0);
        ReleaseDC(IntPtr.Zero, hdc);

        if (dib == IntPtr.Zero || bits == IntPtr.Zero)
        {
            return IntPtr.Zero;
        }

        Marshal.Copy(pixels, 0, bits, pixels.Length);
        return dib;
    }

    /// <summary>托盘图标要 HICON，这里把位图包装成图标。</summary>
    private static IntPtr CreateHIconFromBitmap(BitmapSource source)
    {
        try
        {
            var color = CreateDibFromBitmap(source);
            if (color == IntPtr.Zero)
            {
                return IntPtr.Zero;
            }

            var converted = new FormatConvertedBitmap(source, PixelFormats.Bgra32, null, 0);
            var mask = CreateBitmap(converted.PixelWidth, converted.PixelHeight, 1, 1, IntPtr.Zero);

            var iconInfo = new ICONINFO
            {
                fIcon = true,
                hbmMask = mask,
                hbmColor = color
            };

            var icon = CreateIconIndirect(ref iconInfo);

            DeleteObject(color);
            DeleteObject(mask);
            return icon;
        }
        catch (Exception)
        {
            return IntPtr.Zero;
        }
    }

    private static double GetDpiForWindowSafe(IntPtr hwnd)
    {
        try
        {
            var dpi = GetDpiForWindow(hwnd);
            return dpi <= 0 ? 1 : dpi / 96.0;
        }
        catch (Exception)
        {
            return 1;
        }
    }

    public void Dispose()
    {
        ReleaseMenuBitmaps();

        if (_data.hIcon != IntPtr.Zero)
        {
            DestroyIcon(_data.hIcon);
            _data.hIcon = IntPtr.Zero;
        }

        Shell_NotifyIcon(NIM_DELETE, ref _data);
        _source.RemoveHook(WndProc);
    }

    // ===== Win32 =====

    private const int COLOR_MENUTEXT = 7;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct NOTIFYICONDATA
    {
        public int cbSize;
        public IntPtr hWnd;
        public int uID;
        public int uFlags;
        public int uCallbackMessage;
        public IntPtr hIcon;

        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)]
        public string szTip;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct MENUITEMINFO
    {
        public int cbSize;
        public uint fMask;
        public int fType;
        public int fState;
        public int wID;
        public IntPtr hSubMenu;
        public IntPtr hbmpChecked;
        public IntPtr hbmpUnchecked;
        public IntPtr dwItemData;
        public IntPtr dwTypeData;
        public int cch;
        public IntPtr hbmpItem;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct ICONINFO
    {
        public bool fIcon;
        public int xHotspot;
        public int yHotspot;
        public IntPtr hbmMask;
        public IntPtr hbmColor;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct BITMAPINFOHEADER
    {
        public int biSize;
        public int biWidth;
        public int biHeight;
        public short biPlanes;
        public short biBitCount;
        public int biCompression;
        public int biSizeImage;
        public int biXPelsPerMeter;
        public int biYPelsPerMeter;
        public int biClrUsed;
        public int biClrImportant;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct BITMAPINFO
    {
        public BITMAPINFOHEADER bmiHeader;
    }

    [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
    private static extern bool Shell_NotifyIcon(int message, ref NOTIFYICONDATA data);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr CreatePopupMenu();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool AppendMenu(IntPtr menu, int flags, int id, string? text);

    [DllImport("user32.dll")]
    private static extern bool DestroyMenu(IntPtr menu);

    [DllImport("user32.dll")]
    private static extern int TrackPopupMenuEx(IntPtr menu, int flags, int x, int y, IntPtr hwnd, IntPtr param);

    [DllImport("user32.dll")]
    private static extern int GetMenuItemCount(IntPtr menu);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool SetMenuItemInfo(IntPtr menu, uint item, bool byPosition, ref MENUITEMINFO info);

    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out POINT point);

    [DllImport("user32.dll")]
    private static extern bool SetForegroundWindow(IntPtr hwnd);

    [DllImport("user32.dll")]
    private static extern bool PostMessage(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam);

    [DllImport("user32.dll")]
    private static extern IntPtr CreateIconIndirect(ref ICONINFO info);

    [DllImport("user32.dll")]
    private static extern bool DestroyIcon(IntPtr icon);

    [DllImport("user32.dll")]
    private static extern IntPtr GetDC(IntPtr hwnd);

    [DllImport("user32.dll")]
    private static extern int ReleaseDC(IntPtr hwnd, IntPtr dc);

    [DllImport("user32.dll")]
    private static extern int GetSysColor(int index);

    [DllImport("user32.dll")]
    private static extern uint GetDpiForWindow(IntPtr hwnd);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateDIBSection(IntPtr dc, ref BITMAPINFO info, int usage, out IntPtr bits, IntPtr section, int offset);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateBitmap(int width, int height, int planes, int bitsPerPixel, IntPtr bits);

    [DllImport("gdi32.dll")]
    private static extern bool DeleteObject(IntPtr obj);
}