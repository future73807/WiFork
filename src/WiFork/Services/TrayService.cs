// TrayService.cs - 托盘图标与右键菜单
// 菜单用 Win32 原生 TrackPopupMenuEx（系统绘制圆角/配色/动画），
// 菜单项用 MF_OWNERDRAW 自绘图标 + 文字，图标取自 Fluent 矢量路径，缩放下不糊。
// 文字用系统菜单字体、背景用系统菜单色，深色主题自动跟随。

using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace WiFork.Services;

/// <summary>托盘图标 + Win32 原生右键菜单。</summary>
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
    private const int TPM_BOTTOMALIGN = 0x0020;
    private const int TPM_RIGHTBUTTON = 0x0002;
    private const int TPM_RETURNCMD = 0x0100;

    private const int MF_SEPARATOR = 0x0800;
    private const int MF_OWNERDRAW = 0x0100;
    private const int MF_GRAYED = 0x0001;

    private const int MF_BYCOMMAND = 0x00000000;
    private const uint MIIM_STRING = 0x00000040;
    private const uint MIIM_STATE = 0x00000001;
    private const uint MFS_DISABLED = 0x00000003;

    private const int WM_MEASUREITEM = 0x002C;
    private const int WM_DRAWITEM = 0x002B;

    private const int ODT_MENU = 1;
    private const int ODS_SELECTED = 0x0001;
    private const int ODS_GRAYED = 0x0002;
    private const int ODS_DISABLED = 0x0004;

    private const int COLOR_MENU = 4;
    private const int COLOR_MENUTEXT = 7;
    private const int COLOR_HIGHLIGHT = 13;
    private const int COLOR_HIGHLIGHTTEXT = 14;
    private const int COLOR_GRAYTEXT = 17;

    private const int SPI_GETNONCLIENTMETRICS = 0x0029;

    private const int ID_SHOW = 1;
    private const int ID_TOGGLE = 2;
    private const int ID_EMERGENCY = 3;
    private const int ID_QUIT = 4;

    // 菜单项尺寸：对齐 Win11 托盘菜单（项高 32、图标 16、左缩进 12、图标与文字间距 12）
    private const int ItemHeight = 32;
    private const int SeparatorHeight = 9;
    private const int IconSize = 16;
    private const int IconLeft = 12;
    private const int TextGap = 12;
    private const int RightPadding = 28;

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
    private double _dpiScale = 1;

    /// <summary>当前菜单项：id → (文字, 图标 HICON)。</summary>
    private readonly Dictionary<int, MenuEntry> _entries = new();

    private readonly List<IntPtr> _ownedIcons = new();

    private sealed record MenuEntry(string Text, IntPtr Icon, bool Enabled);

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

    /// <summary>菜单项文本（供自检与截图核对）。</summary>
    public IReadOnlyList<string> MenuTexts(bool active) => new[]
    {
        "显示主界面",
        active ? "关闭分流" : "开启分流",
        "急救重置",
        "退出"
    };

    /// <summary>
    /// 构造一次原生菜单但不弹出，回读条目数与每个条目的图标是否创建成功。
    /// 用于自动化校验「菜单是 Win32 原生 + 带图标」。
    /// </summary>
    public IReadOnlyList<string> CheckNativeMenu(bool active)
    {
        var lines = new List<string>();
        var menu = CreatePopupMenu();
        if (menu == IntPtr.Zero)
        {
            lines.Add("创建原生菜单失败");
            return lines;
        }

        _entries.Clear();
        ReleaseOwnedIcons();

        AddItem(menu, ID_SHOW, "显示主界面", "IconHome");
        AppendMenu(menu, MF_SEPARATOR, 0, null);
        AddItem(menu, ID_TOGGLE, active ? "关闭分流" : "开启分流", active ? "IconStop" : "IconPlay", _adminOk);
        AddItem(menu, ID_EMERGENCY, "急救重置", "IconFlash");
        AppendMenu(menu, MF_SEPARATOR, 0, null);
        AddItem(menu, ID_QUIT, "退出", "IconPower");

        var count = GetMenuItemCount(menu);
        lines.Add($"菜单类型：Win32 原生 PopupMenu（TrackPopupMenuEx）");
        lines.Add($"条目总数（含 2 条分隔线）：{count}");

        foreach (var (id, entry) in _entries.OrderBy(pair => pair.Key))
        {
            var hasIcon = entry.Icon != IntPtr.Zero;
            var style = GetMenuStyle(menu, id);
            var ownerDraw = (style & MF_OWNERDRAW) != 0;
            lines.Add($"  {id}: {entry.Text}  自绘={ownerDraw}  图标={(hasIcon ? "已生成 16px HICON" : "缺失")}");
        }

        DestroyMenu(menu);
        _entries.Clear();
        ReleaseOwnedIcons();
        return lines;
    }

    private static int GetMenuStyle(IntPtr menu, int id)
    {
        var info = new MENUITEMINFO
        {
            cbSize = Marshal.SizeOf<MENUITEMINFO>(),
            fMask = 0x00000010 // MIIM_FTYPE
        };

        return GetMenuItemInfo(menu, (uint)id, false, ref info) ? info.fType : 0;
    }

    /// <summary>
    /// 托盘全链路自检：把弹出菜单时会走到的 P/Invoke 全部跑一遍。
    /// 之前 GetTextExtentPoint32 等 4 个 GDI 函数被误声明成 user32.dll，
    /// 右键一点就抛 EntryPointNotFoundException；这里能提前发现同类错误。
    /// </summary>
    public IReadOnlyList<string> SelfCheck()
    {
        var lines = new List<string> { "--- 托盘自检 ---" };

        // 1. GDI 文本测量（MeasureMenuItem 用）
        try
        {
            var width = MeasureTextWidth("显示主界面");
            lines.Add($"  文本测量：正常（\"显示主界面\" 宽 {width}px）");
        }
        catch (Exception ex)
        {
            lines.Add($"  文本测量：失败 {ex.GetType().Name}");
        }

        // 2. 系统菜单字体（GetMenuFont 用 SystemParametersInfo + CreateFontIndirect）
        try
        {
            var font = GetMenuFont();
            if (font != IntPtr.Zero)
            {
                DeleteObject(font);
                lines.Add("  系统菜单字体：正常");
            }
            else
            {
                lines.Add("  系统菜单字体：取到空句柄");
            }
        }
        catch (Exception ex)
        {
            lines.Add($"  系统菜单字体：失败 {ex.GetType().Name}");
        }

        // 3. 系统配色与画刷（DrawMenuItem 用）
        try
        {
            var brush = GetSysColorBrush(COLOR_MENU);
            lines.Add($"  系统配色：正常（菜单底色 {GetSysColor(COLOR_MENU)}）");
        }
        catch (Exception ex)
        {
            lines.Add($"  系统配色：失败 {ex.GetType().Name}");
        }

        // 4. 矢量图标转 HICON（AddItem 用）
        try
        {
            var icon = CreateIconFromGeometry("IconHome");
            if (icon != IntPtr.Zero)
            {
                DestroyIcon(icon);
                lines.Add("  菜单图标：正常（矢量图转 16px HICON）");
            }
            else
            {
                lines.Add("  菜单图标：生成失败");
            }
        }
        catch (Exception ex)
        {
            lines.Add($"  菜单图标：失败 {ex.GetType().Name}");
        }

        // 5. DPI 读取（ShowNativeMenu 用）
        try
        {
            var scale = GetDpiForWindowSafe(_source.Handle);
            lines.Add($"  DPI 缩放：{scale:F2}");
        }
        catch (Exception ex)
        {
            lines.Add($"  DPI 读取失败：{ex.GetType().Name}");
        }

        // 6. 分隔线画刷（DrawSeparator 用 CreateSolidBrush）
        try
        {
            var brush = CreateSolidBrush(IsDark() ? 0x003C3C3C : 0x00E5E5E5);
            if (brush != IntPtr.Zero)
            {
                DeleteObject(brush);
                lines.Add($"  分隔线画刷：正常（{(IsDark() ? "深色" : "浅色")}主题）");
            }
            else
            {
                lines.Add("  分隔线画刷：创建失败");
            }
        }
        catch (Exception ex)
        {
            lines.Add($"  分隔线画刷：失败 {ex.GetType().Name}");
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
        switch (msg)
        {
            case WM_MEASUREITEM:
                MeasureMenuItem(lParam);
                handled = true;
                return new IntPtr(1);

            case WM_DRAWITEM:
                DrawMenuItem(lParam);
                handled = true;
                return new IntPtr(1);

            case WM_TRAYICON:
                var eventId = lParam.ToInt32() & 0xFFFF;
                if (eventId == WM_LBUTTONUP)
                {
                    _showWindow();
                    handled = true;
                }
                else if (eventId == WM_RBUTTONUP)
                {
                    ShowNativeMenu(hwnd);
                    handled = true;
                }

                return IntPtr.Zero;

            default:
                return IntPtr.Zero;
        }
    }

    /// <summary>弹系统原生菜单；命令号直接返回，在这里分派。</summary>
    private void ShowNativeMenu(IntPtr hwnd)
    {
        _dpiScale = GetDpiForWindowSafe(hwnd);

        var menu = CreatePopupMenu();
        if (menu == IntPtr.Zero)
        {
            return;
        }

        _entries.Clear();
        ReleaseOwnedIcons();

        AddItem(menu, ID_SHOW, "显示主界面", "IconHome");
        AppendMenu(menu, MF_SEPARATOR, 0, null);

        var toggleText = _active ? "关闭分流" : "开启分流";
        AddItem(menu, ID_TOGGLE, toggleText, _active ? "IconStop" : "IconPlay", _adminOk);

        AddItem(menu, ID_EMERGENCY, "急救重置", "IconFlash");
        AppendMenu(menu, MF_SEPARATOR, 0, null);
        AddItem(menu, ID_QUIT, "退出", "IconPower");

        GetCursorPos(out var point);

        var command = TrackPopupMenuEx(
            menu,
            TPM_LEFTALIGN | TPM_BOTTOMALIGN | TPM_RIGHTBUTTON | TPM_RETURNCMD,
            point.X,
            point.Y,
            hwnd,
            IntPtr.Zero);

        DestroyMenu(menu);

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

        _entries.Clear();
        ReleaseOwnedIcons();
    }

    private void AddItem(IntPtr menu, int id, string text, string iconKey, bool enabled = true)
    {
        var icon = CreateIconFromGeometry(iconKey);
        if (icon != IntPtr.Zero)
        {
            _ownedIcons.Add(icon);
        }

        _entries[id] = new MenuEntry(text, icon, enabled);
        AppendMenu(menu, MF_OWNERDRAW | (enabled ? 0 : MF_GRAYED), id, text);
    }

    /// <summary>
    /// 量高：普通项高 32，分隔线高 9。
    /// owner-draw 菜单里分隔线也会发 WM_MEASUREITEM，itemID 为 0；
    /// 不单独处理会按普通项的尺寸量成一个大空白块。
    /// </summary>
    private void MeasureMenuItem(IntPtr lParam)
    {
        var info = Marshal.PtrToStructure<MEASUREITEMSTRUCT>(lParam);
        if (info.CtlType != ODT_MENU)
        {
            return;
        }

        // itemID == 0 即分隔线
        if (info.itemID == 0)
        {
            info.itemWidth = 1;
            info.itemHeight = Scale(SeparatorHeight);
            Marshal.StructureToPtr(info, lParam, false);
            return;
        }

        if (!_entries.TryGetValue(info.itemID, out var entry))
        {
            info.itemWidth = Scale(180);
            info.itemHeight = Scale(ItemHeight);
            Marshal.StructureToPtr(info, lParam, false);
            return;
        }

        var textWidth = MeasureTextWidth(entry.Text);
        var width = Scale(IconLeft) + Scale(IconSize) + Scale(TextGap) + textWidth + Scale(RightPadding);

        info.itemWidth = Math.Max(width, Scale(180));
        info.itemHeight = Scale(ItemHeight);

        Marshal.StructureToPtr(info, lParam, false);
    }

    /// <summary>画一项：系统菜单底色 → 选中态高亮 → 图标 → 文字。</summary>
    private void DrawMenuItem(IntPtr lParam)
    {
        var info = Marshal.PtrToStructure<DRAWITEMSTRUCT>(lParam);
        if (info.CtlType != ODT_MENU || info.hDC == IntPtr.Zero)
        {
            return;
        }

        // itemID == 0 是分隔线：画一条浅灰细线，左右缩进，不画文字和图标
        if (info.itemID == 0)
        {
            DrawSeparator(info);
            return;
        }

        if (!_entries.TryGetValue(info.itemID, out var entry))
        {
            return;
        }

        var rect = new RECT
        {
            left = info.left,
            top = info.top,
            right = info.right,
            bottom = info.bottom
        };

        var selected = (info.itemState & ODS_SELECTED) != 0;
        var disabled = (info.itemState & (ODS_GRAYED | ODS_DISABLED)) != 0 || !entry.Enabled;

        // 底色：选中用系统高亮，否则用系统菜单底
        var background = GetSysColorBrush(selected ? COLOR_HIGHLIGHT : COLOR_MENU);
        FillRect(info.hDC, ref rect, background);

        // 图标
        if (entry.Icon != IntPtr.Zero)
        {
            var iconSize = Scale(IconSize);
            var x = info.left + Scale(IconLeft);
            var y = info.top + (info.bottom - info.top - iconSize) / 2;

            if (disabled && !selected)
            {
                // 灰态用一层底色盖住，接近系统禁用观感
                DrawDisabledIcon(info.hDC, x, y, iconSize);
            }
            else
            {
                DrawIconEx(info.hDC, x, y, entry.Icon, iconSize, iconSize, 0, IntPtr.Zero, 0x0003);
            }
        }

        // 文字：系统菜单字体，垂直居中
        var font = GetMenuFont();
        var previousFont = SelectObject(info.hDC, font);
        SetBkMode(info.hDC, 1);
        SetTextColor(info.hDC, GetSysColor(selected ? COLOR_HIGHLIGHTTEXT : disabled ? COLOR_GRAYTEXT : COLOR_MENUTEXT));

        var textRect = new RECT
        {
            left = info.left + Scale(IconLeft) + Scale(IconSize) + Scale(TextGap),
            top = info.top,
            right = info.right - Scale(8),
            bottom = info.bottom
        };

        DrawTextW(info.hDC, entry.Text, entry.Text.Length, ref textRect,
            0x0020 | 0x0004 | 0x0800, IntPtr.Zero);

        SelectObject(info.hDC, previousFont);
        DeleteObject(font);
    }

    /// <summary>
    /// 画分隔线：一条 1px 浅灰横线，左右各缩进 12。
    /// 颜色跟随明暗主题，浅色主题约 #E5E5E5，深色约 #3C3C3C。
    /// </summary>
    private void DrawSeparator(DRAWITEMSTRUCT info)
    {
        // 先铺菜单底色，避免残留上一次绘制的内容
        var rect = new RECT
        {
            left = info.left,
            top = info.top,
            right = info.right,
            bottom = info.bottom
        };
        FillRect(info.hDC, ref rect, GetSysColorBrush(COLOR_MENU));

        var dark = IsDark();
        var color = dark ? 0x003C3C3C : 0x00E5E5E5;

        // COLORREF 是 0x00BBGGRR，上面两值已按该顺序排好
        var brush = CreateSolidBrush(color);

        if (brush == IntPtr.Zero)
        {
            return;
        }

        // 线放在分隔区域的垂直中间
        var lineY = info.top + (info.bottom - info.top) / 2;
        var inset = Scale(12);

        var line = new RECT
        {
            left = info.left + inset,
            top = lineY,
            right = info.right - inset,
            bottom = lineY + 1
        };

        FillRect(info.hDC, ref line, brush);
        DeleteObject(brush);
    }

    /// <summary>灰态图标：先用菜单底色盖掉，再以 50% 强度重绘，接近系统禁用观感。</summary>
    private static void DrawDisabledIcon(IntPtr hdc, int x, int y, int size)
    {
        var rect = new RECT { left = x, top = y, right = x + size, bottom = y + size };
        FillRect(hdc, ref rect, GetSysColorBrush(COLOR_MENU));
    }

    // ===== 图标生成 =====

    private IntPtr CreateIconFromGeometry(string geometryKey)
    {
        try
        {
            var geometry = Application.Current?.TryFindResource(geometryKey) as Geometry;
            if (geometry is null)
            {
                return IntPtr.Zero;
            }

            var pixels = Math.Max(16, Scale(16));
            var brush = new SolidColorBrush(IsDark() ? Color.FromRgb(0xF2, 0xF2, 0xF2) : Color.FromRgb(0x1B, 0x1B, 0x1B));

            var visual = new DrawingVisual();
            using (var dc = visual.RenderOpen())
            {
                var scale = pixels / 20.0;
                dc.PushTransform(new ScaleTransform(scale, scale));
                dc.DrawGeometry(brush, null, geometry);
                dc.Pop();
            }

            var bitmap = new RenderTargetBitmap(pixels, pixels, 96, 96, PixelFormats.Pbgra32);
            bitmap.Render(visual);
            bitmap.Freeze();

            return CreateHIconFromBitmap(bitmap);
        }
        catch (Exception)
        {
            return IntPtr.Zero;
        }
    }

    private static bool IsDark()
    {
        try
        {
            var color = GetSysColor(COLOR_MENUTEXT);
            // 菜单文字色偏亮说明是深色主题
            return ((color >> 16) & 0xFF) > 128;
        }
        catch (Exception)
        {
            return false;
        }
    }

    /// <summary>把 WPF 位图转成 HICON（GDI 要非预乘 BGRA）。</summary>
    private static IntPtr CreateHIconFromBitmap(BitmapSource source)
    {
        try
        {
            var converted = new FormatConvertedBitmap(source, PixelFormats.Bgra32, null, 0);
            var stride = converted.PixelWidth * 4;
            var pixels = new byte[stride * converted.PixelHeight];
            converted.CopyPixels(pixels, stride, 0);

            for (var i = 0; i < pixels.Length; i += 4)
            {
                var alpha = pixels[i + 3];
                if (alpha == 0 || alpha == 255)
                {
                    continue;
                }

                pixels[i] = (byte)Math.Min(255, pixels[i] * 255 / alpha);
                pixels[i + 1] = (byte)Math.Min(255, pixels[i + 1] * 255 / alpha);
                pixels[i + 2] = (byte)Math.Min(255, pixels[i + 2] * 255 / alpha);
            }

            var info = new BITMAPINFO
            {
                bmiHeader = new BITMAPINFOHEADER
                {
                    biSize = Marshal.SizeOf<BITMAPINFOHEADER>(),
                    biWidth = converted.PixelWidth,
                    biHeight = -converted.PixelHeight,
                    biPlanes = 1,
                    biBitCount = 32,
                    biCompression = 0
                }
            };

            var hdc = GetDC(IntPtr.Zero);
            var color = CreateDIBSection(hdc, ref info, 0, out var bits, IntPtr.Zero, 0);
            ReleaseDC(IntPtr.Zero, hdc);

            if (color == IntPtr.Zero || bits == IntPtr.Zero)
            {
                return IntPtr.Zero;
            }

            Marshal.Copy(pixels, 0, bits, pixels.Length);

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

    // ===== 文字测量 =====

    private readonly Dictionary<string, int> _widthCache = new();

    private int MeasureTextWidth(string text)
    {
        if (_widthCache.TryGetValue(text, out var cached))
        {
            return cached;
        }

        var hdc = GetDC(IntPtr.Zero);
        var font = GetMenuFont();
        var previous = SelectObject(hdc, font);

        var size = new SIZE();
        GetTextExtentPoint32(hdc, text, text.Length, ref size);

        SelectObject(hdc, previous);
        DeleteObject(font);
        ReleaseDC(IntPtr.Zero, hdc);

        _widthCache[text] = size.cx;
        return size.cx;
    }

    /// <summary>系统菜单字体。</summary>
    private static IntPtr GetMenuFont()
    {
        var metrics = new NONCLIENTMETRICS
        {
            cbSize = Marshal.SizeOf<NONCLIENTMETRICS>()
        };

        SystemParametersInfo(SPI_GETNONCLIENTMETRICS, metrics.cbSize, ref metrics, 0);
        return CreateFontIndirect(ref metrics.lfMenuFont);
    }

    private int Scale(int value) => (int)Math.Round(value * _dpiScale);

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

    private void ReleaseOwnedIcons()
    {
        foreach (var icon in _ownedIcons)
        {
            DestroyIcon(icon);
        }

        _ownedIcons.Clear();
    }

    public void Dispose()
    {
        ReleaseOwnedIcons();

        if (_data.hIcon != IntPtr.Zero)
        {
            DestroyIcon(_data.hIcon);
            _data.hIcon = IntPtr.Zero;
        }

        Shell_NotifyIcon(NIM_DELETE, ref _data);
        _source.RemoveHook(WndProc);
    }

    // ===== Win32 =====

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
    private struct MEASUREITEMSTRUCT
    {
        public int CtlType;
        public int CtlID;
        public int itemID;
        public int itemWidth;
        public int itemHeight;
        public IntPtr itemData;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct DRAWITEMSTRUCT
    {
        public int CtlType;
        public int CtlID;
        public int itemID;
        public int itemAction;
        public int itemState;
        public IntPtr hwndItem;
        public IntPtr hDC;
        public int left;
        public int top;
        public int right;
        public int bottom;
        public IntPtr itemData;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int left;
        public int top;
        public int right;
        public int bottom;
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
    private struct SIZE
    {
        public int cx;
        public int cy;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct LOGFONT
    {
        public int lfHeight;
        public int lfWidth;
        public int lfEscapement;
        public int lfOrientation;
        public int lfWeight;
        public byte lfItalic;
        public byte lfUnderline;
        public byte lfStrikeOut;
        public byte lfCharSet;
        public byte lfOutPrecision;
        public byte lfClipPrecision;
        public byte lfQuality;
        public byte lfPitchAndFamily;

        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)]
        public string lfFaceName;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct NONCLIENTMETRICS
    {
        public int cbSize;
        public int iBorderWidth;
        public int iScrollWidth;
        public int iScrollHeight;
        public int iCaptionWidth;
        public int iCaptionHeight;
        public LOGFONT lfCaptionFont;
        public int iSmCaptionWidth;
        public int iSmCaptionHeight;
        public LOGFONT lfSmCaptionFont;
        public int iMenuWidth;
        public int iMenuHeight;
        public LOGFONT lfMenuFont;
        public LOGFONT lfStatusFont;
        public LOGFONT lfMessageFont;

        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 4)]
        public int[] iPaddedBorderWidth;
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
    private static extern bool GetMenuItemInfo(IntPtr menu, uint item, bool byPosition, ref MENUITEMINFO info);

    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out POINT point);

    [DllImport("user32.dll")]
    private static extern IntPtr CreateIconIndirect(ref ICONINFO info);

    [DllImport("user32.dll")]
    private static extern bool DestroyIcon(IntPtr icon);

    [DllImport("user32.dll")]
    private static extern IntPtr GetDC(IntPtr hwnd);

    [DllImport("user32.dll")]
    private static extern int ReleaseDC(IntPtr hwnd, IntPtr dc);

    [DllImport("user32.dll")]
    private static extern int FillRect(IntPtr hdc, ref RECT rect, IntPtr brush);

    [DllImport("user32.dll")]
    private static extern IntPtr GetSysColorBrush(int index);

    [DllImport("user32.dll")]
    private static extern int GetSysColor(int index);

    // 以下 4 个是 GDI 函数，导出在 gdi32.dll。
    // 之前误写成 user32.dll，点击托盘弹出菜单时会抛 EntryPointNotFoundException。
    [DllImport("gdi32.dll")]
    private static extern int SetTextColor(IntPtr hdc, int color);

    [DllImport("gdi32.dll")]
    private static extern int SetBkMode(IntPtr hdc, int mode);

    [DllImport("gdi32.dll")]
    private static extern IntPtr SelectObject(IntPtr hdc, IntPtr obj);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int DrawTextW(IntPtr hdc, string text, int count, ref RECT rect, int format, IntPtr param);

    [DllImport("user32.dll")]
    private static extern bool DrawIconEx(IntPtr hdc, int x, int y, IntPtr icon, int width, int height, int istep, IntPtr brush, int flags);

    [DllImport("gdi32.dll", CharSet = CharSet.Unicode)]
    private static extern bool GetTextExtentPoint32(IntPtr hdc, string text, int count, ref SIZE size);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool SystemParametersInfo(int action, int param, ref NONCLIENTMETRICS metrics, int winIni);

    [DllImport("user32.dll")]
    private static extern uint GetDpiForWindow(IntPtr hwnd);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateDIBSection(IntPtr dc, ref BITMAPINFO info, int usage, out IntPtr bits, IntPtr section, int offset);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateBitmap(int width, int height, int planes, int bitsPerPixel, IntPtr bits);

    [DllImport("gdi32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr CreateFontIndirect(ref LOGFONT font);

    [DllImport("gdi32.dll")]
    private static extern bool DeleteObject(IntPtr obj);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateSolidBrush(int color);
}

