// TrayService.cs - 托盘图标与右键菜单
//
// 托盘图标走 Win32 Shell_NotifyIcon；右键菜单不再用 TrackPopupMenuEx：
// 那个 API 的行高、内缩、图标尺寸都由系统写死（约 28 DIP 行高），
// 和系统自己托盘图标的菜单（34 DIP 行高、16 图标缩进、44 文字起点）差一大截。
// 现在菜单交给 TrayMenuWindow 按系统面板的度量绘制。

using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using WiFork.Views;

namespace WiFork.Services;

/// <summary>托盘图标 + 右键菜单（菜单外观见 TrayMenuWindow）。</summary>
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

    private readonly HwndSource _source;
    private readonly Action _showWindow;
    private readonly Action _start;
    private readonly Action _stop;
    private readonly Action _emergency;
    private readonly Action _quit;
    private readonly Func<bool, string> _iconPath;
    private readonly Action<string> _log;

    private NOTIFYICONDATA _data;
    private bool _active;
    private bool _adminOk = true;
    private TrayMenuWindow? _menu;
    private WinUiMenuHost? _menuHost;
    private bool _winUiReported;

    public TrayService(
        Window owner,
        Func<bool, string> trayPngPath,
        Action showWindow,
        Action start,
        Action stop,
        Action emergency,
        Action quit,
        Action<string>? log = null)
    {
        _iconPath = trayPngPath;
        _showWindow = showWindow;
        _start = start;
        _stop = stop;
        _emergency = emergency;
        _quit = quit;
        _log = log ?? (_ => { });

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
                OpenMenu();
                handled = true;
                break;
        }

        return IntPtr.Zero;
    }

    /// <summary>
    /// 弹出右键菜单。
    /// 优先用 WinUI 3 的 MenuFlyout（系统面板就是这套控件）；
    /// Windows App SDK 不可用时退回 WPF 版菜单，保证右键始终有反应。
    /// </summary>
    private async void OpenMenu()
    {
        if (_menu is { IsVisible: true })
        {
            _menu.Close();
            return;
        }

        if (_menuHost is null && !WinUiMenuHost.IsInitialized)
        {
            _menuHost = WinUiMenuHost.TryCreate(out var error);

            // 只报一次，避免每次右键都刷日志
            if (_menuHost is null && !_winUiReported)
            {
                _winUiReported = true;
                _log?.Invoke($"WinUI 菜单不可用，改用内置菜单：{error}");
            }
        }

        if (_menuHost is not null)
        {
            try
            {
                GetCursorPos(out var cursor);
                var command = await WinUiTrayMenu.ShowAsync(_menuHost, _active, _adminOk, cursor.X, cursor.Y);
                Dispatch(command);
                return;
            }
            catch (Exception ex)
            {
                // WinUI 菜单自身出错时不能把异常抛到 Dispatcher 上（会弹「界面异常」），
                // 记一次日志后改走内置菜单，保证右键始终有反应。
                _menuHost.Dispose();
                _menuHost = null;

                if (!_winUiReported)
                {
                    _winUiReported = true;
                    _log?.Invoke($"WinUI 菜单出错，改用内置菜单：{ex.Message}");
                }
            }
        }

        _menu = new TrayMenuWindow(_active, _adminOk, _showWindow, _start, _stop, _emergency, _quit);
        _menu.Show();
    }

    /// <summary>命令分派：WinUI 菜单与 WPF 菜单共用。</summary>
    private void Dispatch(TrayMenuCommand command)
    {
        switch (command)
        {
            case TrayMenuCommand.ShowWindow:
                _showWindow();
                break;
            case TrayMenuCommand.Toggle:
                if (_active)
                {
                    _stop();
                }
                else
                {
                    _start();
                }
                break;
            case TrayMenuCommand.Emergency:
                _emergency();
                break;
            case TrayMenuCommand.Quit:
                _quit();
                break;
        }
    }

    public void Dispose()
    {
        _menu?.Close();
        _menu = null;

        _menuHost?.Dispose();
        _menuHost = null;

        if (_data.hIcon != IntPtr.Zero)
        {
            DestroyIcon(_data.hIcon);
            _data.hIcon = IntPtr.Zero;
        }

        Shell_NotifyIcon(NIM_DELETE, ref _data);
        _source.RemoveHook(WndProc);
    }

    // ===== Win32 =====

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT
    {
        public int X;
        public int Y;
    }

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

    [DllImport("user32.dll")]
    private static extern IntPtr CreateIconIndirect(ref ICONINFO info);

    [DllImport("user32.dll")]
    private static extern bool DestroyIcon(IntPtr icon);

    [DllImport("user32.dll")]
    private static extern IntPtr GetDC(IntPtr hwnd);

    [DllImport("user32.dll")]
    private static extern int ReleaseDC(IntPtr hwnd, IntPtr dc);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateDIBSection(IntPtr dc, ref BITMAPINFO info, int usage,
        out IntPtr bits, IntPtr section, int offset);

    [DllImport("gdi32.dll")]
    private static extern IntPtr CreateBitmap(int width, int height, int planes, int bitsPerPixel, IntPtr bits);

    [DllImport("gdi32.dll")]
    private static extern bool DeleteObject(IntPtr obj);

    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out POINT point);

    // ===== 位图 → HICON =====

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
}
