// TrayService.cs - 托盘图标与右键菜单
// 直接用 Shell_NotifyIcon，避免引入 WinForms 与 WPF 的类型冲突

using System.Runtime.InteropServices;
using SymbolRegular = Wpf.Ui.Controls.SymbolRegular;
using SymbolIcon = Wpf.Ui.Controls.SymbolIcon;
using UiMenuItem = Wpf.Ui.Controls.MenuItem;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace WiFork.Services;

/// <summary>
/// 托盘图标 + 右键菜单（WPF ContextMenu 承载，外观跟随主题）。
/// 图标随分流状态切换，菜单项按状态只显示开启或关闭。
/// </summary>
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

    private readonly Window _owner;
    private readonly HwndSource _source;
    private readonly Action _showWindow;
    private readonly Action _start;
    private readonly Action _stop;
    private readonly Action _emergency;
    private readonly Action _quit;
    private readonly Func<bool, string> _iconPath;

    private NOTIFYICONDATA _data;
    private ContextMenu? _menu;
    private bool _active;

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
        _owner = owner;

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

    /// <summary>更新图标与菜单：active 控制颜色与文案。</summary>
    public void Update(bool active, bool adminOk)
    {
        _active = active;
        ApplyIcon(active);

        _data.szTip = active ? "WiFork 分流路由（已开启）" : "WiFork 分流路由（已关闭）";
        _data.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
        Shell_NotifyIcon(NIM_MODIFY, ref _data);

        _menu = BuildMenu(adminOk);
    }

    /// <summary>渲染菜单到 PNG，供界面核对。</summary>
    public void RenderMenuToPng(string path, bool adminOk)
    {
        var menu = BuildMenu(adminOk);

        // ContextMenu 必须挂在窗口上才能完成模板应用，否则 IsOpen 会抛异常
        menu.PlacementTarget = _owner;
        menu.Placement = System.Windows.Controls.Primitives.PlacementMode.Center;
        menu.HorizontalOffset = 0;
        menu.VerticalOffset = 0;
        menu.IsOpen = true;
        menu.UpdateLayout();

        var width = (int)Math.Ceiling(menu.ActualWidth);
        var height = (int)Math.Ceiling(menu.ActualHeight);
        if (width > 0 && height > 0)
        {
            // 透明区域在 PNG 里会变黑，垫一层窗口底色
            var backdrop = new DrawingVisual();
            using (var dc = backdrop.RenderOpen())
            {
                dc.DrawRectangle(new SolidColorBrush(System.Windows.Media.Color.FromRgb(0xF3, 0xF3, 0xF3)), null, new Rect(0, 0, width, height));
            }

            var rtb = new RenderTargetBitmap(width, height, 96, 96, PixelFormats.Pbgra32);
            rtb.Render(backdrop);
            rtb.Render(menu);

            var encoder = new PngBitmapEncoder();
            encoder.Frames.Add(BitmapFrame.Create(rtb));

            var dir = System.IO.Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir) && !System.IO.Directory.Exists(dir))
            {
                System.IO.Directory.CreateDirectory(dir);
            }

            using var stream = System.IO.File.Create(path);
            encoder.Save(stream);
        }

        menu.IsOpen = false;
    }

    private void ApplyIcon(bool active)
    {
        var path = _iconPath(active);
        var image = new BitmapImage();
        image.BeginInit();
        image.UriSource = new Uri(path, UriKind.Absolute);
        image.CacheOption = BitmapCacheOption.OnLoad;
        image.EndInit();

        var handle = CreateHIcon(image);
        if (handle != IntPtr.Zero)
        {
            if (_data.hIcon != IntPtr.Zero)
            {
                DestroyIcon(_data.hIcon);
            }

            _data.hIcon = handle;
            _data.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
            Shell_NotifyIcon(NIM_MODIFY, ref _data);
        }
    }

    private ContextMenu BuildMenu(bool adminOk)
    {
        var menu = new ContextMenu();
        ApplyMenuStyle(menu);

        menu.Items.Add(MakeItem("显示主界面", SymbolRegular.Home24, _showWindow));

        menu.Items.Add(new Separator());

        var toggle = MakeItem(
            _active ? "关闭分流" : "开启分流",
            _active ? SymbolRegular.Pause24 : SymbolRegular.Play24,
            _active ? _stop : _start);
        toggle.IsEnabled = adminOk;
        menu.Items.Add(toggle);

        menu.Items.Add(MakeItem("急救重置", SymbolRegular.Flash24, _emergency));

        menu.Items.Add(new Separator());
        menu.Items.Add(MakeItem("退出", SymbolRegular.Power24, _quit));

        return menu;
    }

    /// <summary>菜单整体外观：圆角卡片、无边框、跟随主题。</summary>
    private static void ApplyMenuStyle(ContextMenu menu)
    {
        menu.Padding = new Thickness(4);
        menu.HasDropShadow = true;

        // 用资源里的卡片色做底，配合窗口透明实现接近 Win11 的观感
        menu.SetResourceReference(Control.BackgroundProperty, "LayerStrongBrush");
        menu.SetResourceReference(Control.BorderBrushProperty, "StrokeBrush");
        menu.SetResourceReference(Control.ForegroundProperty, "TextPrimaryBrush");

        menu.Resources.Add(typeof(Separator), BuildSeparatorStyle());
        menu.Template = BuildMenuTemplate();
    }

    /// <summary>分隔线：1 像素细线加左右内缩，替代默认的粗横线。</summary>
    private static Style BuildSeparatorStyle()
    {
        var line = new FrameworkElementFactory(typeof(Border));
        line.SetValue(FrameworkElement.HeightProperty, 1.0);
        line.SetValue(FrameworkElement.MarginProperty, new Thickness(8, 4, 8, 4));
        line.SetResourceReference(Border.BackgroundProperty, "StrokeBrush");

        var style = new Style(typeof(Separator));
        style.Setters.Add(new Setter(Control.TemplateProperty, new ControlTemplate(typeof(Separator))
        {
            VisualTree = line
        }));

        return style;
    }

    private static ControlTemplate BuildMenuTemplate()
    {
        // Border 内必须是 ItemsPresenter，直接放 StackPanel 会触发
        // 「无法显式修改 Panel 的 Children 集合」异常
        var border = new FrameworkElementFactory(typeof(Border));
        border.SetValue(Border.CornerRadiusProperty, new CornerRadius(8));
        border.SetValue(Border.BorderThicknessProperty, new Thickness(1));
        border.SetValue(Border.SnapsToDevicePixelsProperty, true);
        border.SetResourceReference(Border.BackgroundProperty, "LayerStrongBrush");
        border.SetResourceReference(Border.BorderBrushProperty, "StrokeBrush");
        border.SetValue(Border.PaddingProperty, new Thickness(4));

        var presenter = new FrameworkElementFactory(typeof(ItemsPresenter));
        presenter.SetValue(ItemsPresenter.MarginProperty, new Thickness(0));
        border.AppendChild(presenter);

        return new ControlTemplate(typeof(ContextMenu))
        {
            VisualTree = border
        };
    }

    private static UiMenuItem MakeItem(string header, SymbolRegular symbol, Action action)
    {
        var icon = new SymbolIcon
        {
            Symbol = symbol,
            FontSize = 14,
            VerticalAlignment = VerticalAlignment.Center
        };
        icon.SetResourceReference(Control.ForegroundProperty, "TextPrimaryBrush");

        var item = new UiMenuItem
        {
            Header = header,
            Icon = icon,
            Padding = new Thickness(10, 6, 10, 6)
        };

        item.Click += (_, _) => action();
        return item;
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
                _menu ??= BuildMenu(true);
                _menu.PlacementTarget = null;
                _menu.IsOpen = true;
                handled = true;
                break;
        }

        return IntPtr.Zero;
    }

    private static IntPtr CreateHIcon(BitmapSource source)
    {
        try
        {
            var converted = new FormatConvertedBitmap(source, PixelFormats.Bgra32, null, 0);
            var stride = converted.PixelWidth * 4;
            var pixels = new byte[stride * converted.PixelHeight];
            converted.CopyPixels(pixels, stride, 0);

            // GDI 需要非预乘的 BGRA；WPF 输出是预乘，这里还原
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

            var color = CreateDIBSection(IntPtr.Zero, ref info, 0, out var bits, IntPtr.Zero, 0);
            if (color == IntPtr.Zero)
            {
                return IntPtr.Zero;
            }

            Marshal.Copy(pixels, 0, bits, pixels.Length);

            var maskBits = new byte[((converted.PixelWidth + 15) / 16 * 2) * converted.PixelHeight];
            var mask = CreateBitmap(converted.PixelWidth, converted.PixelHeight, 1, 1, maskBits);

            var iconInfo = new ICONINFO
            {
                fIcon = true,
                hbmMask = mask,
                hbmColor = color
            };

            var handle = CreateIconIndirect(ref iconInfo);
            DeleteObject(color);
            DeleteObject(mask);

            return handle;
        }
        catch (Exception)
        {
            return IntPtr.Zero;
        }
    }

    public void Dispose()
    {
        Shell_NotifyIcon(NIM_DELETE, ref _data);
        if (_data.hIcon != IntPtr.Zero)
        {
            DestroyIcon(_data.hIcon);
        }

        _source.RemoveHook(WndProc);
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct NOTIFYICONDATA
    {
        public int cbSize;
        public IntPtr hWnd;
        public uint uID;
        public int uFlags;
        public int uCallbackMessage;
        public IntPtr hIcon;

        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)]
        public string szTip;

        public uint dwState;
        public uint dwStateMask;

        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
        public string szInfo;

        public uint uVersion;

        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)]
        public string szInfoTitle;

        public uint dwInfoFlags;
        public Guid guidItem;
        public IntPtr hBalloonIcon;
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
        public int bmiColors;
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

    [DllImport("shell32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool Shell_NotifyIcon(int message, ref NOTIFYICONDATA data);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern IntPtr CreateIconIndirect(ref ICONINFO iconInfo);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool DestroyIcon(IntPtr hIcon);

    [DllImport("gdi32.dll", SetLastError = true)]
    private static extern IntPtr CreateDIBSection(IntPtr hdc, ref BITMAPINFO info, uint usage, out IntPtr bits, IntPtr section, uint offset);

    [DllImport("gdi32.dll", SetLastError = true)]
    private static extern IntPtr CreateBitmap(int width, int height, uint planes, uint bitsPerPixel, byte[] bits);

    [DllImport("gdi32.dll", SetLastError = true)]
    private static extern bool DeleteObject(IntPtr handle);
}










