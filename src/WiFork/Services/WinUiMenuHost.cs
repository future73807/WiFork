// WinUiMenuHost.cs - 在 WPF 进程里承载 WinUI 3 控件（XAML Island）
//
// 托盘菜单要用 WinUI 3 的 MenuFlyout（系统面板用的就是这套控件），
// 它属于 Windows App SDK，WPF 里只能通过 XAML Island 承载：
//   1. 先给当前线程建 WinUI 的 DispatcherQueue（不建会报「DispatcherQueue must exist」）
//   2. 再初始化 WindowsXamlManager
//   3. 把一个 DesktopWindowXamlSource 挂到自己的窗口上，作为菜单的锚点
//
// 锚点窗口自己做（1x1、工具窗口、置顶），这样主窗口隐藏时菜单照样能弹。

using System.Runtime.InteropServices;
using Microsoft.UI.Dispatching;
using Microsoft.UI.Xaml.Hosting;

namespace WiFork.Services;

/// <summary>WinUI 3 的 XAML Island 承载器，进程内单例。</summary>
public sealed class WinUiMenuHost : IDisposable
{
    private const int WS_POPUP = unchecked((int)0x80000000);
    private const int WS_VISIBLE = 0x10000000;
    private const int WS_EX_TOOLWINDOW = 0x00000080;
    private const int WS_EX_TOPMOST = 0x00000008;
    private const int WS_EX_NOACTIVATE = 0x08000000;

    private readonly DispatcherQueueController _queue;
    private readonly WindowsXamlManager _manager;
    private readonly IntPtr _hwnd;

    private WinUiMenuHost(DispatcherQueueController queue, WindowsXamlManager manager, IntPtr hwnd)
    {
        _queue = queue;
        _manager = manager;
        _hwnd = hwnd;
    }

    /// <summary>本线程是否已经初始化过 WinUI。</summary>
    public static bool IsInitialized { get; private set; }

    public IntPtr AnchorWindow => _hwnd;

    /// <summary>
    /// 在当前（UI）线程初始化 WinUI 运行时，并创建一个 1x1 的锚点窗口。
    /// 失败返回 null，并给出原因，调用方回退到 WPF 菜单。
    /// </summary>
    public static WinUiMenuHost? TryCreate(out string error)
    {
        error = string.Empty;

        if (IsInitialized)
        {
            error = "本线程已初始化过 WinUI，不能重复创建";
            return null;
        }

        try
        {
            var queue = DispatcherQueueController.CreateOnCurrentThread()
                        ?? throw new InvalidOperationException("DispatcherQueueController 创建失败");

            var manager = WindowsXamlManager.InitializeForCurrentThread()
                          ?? throw new InvalidOperationException("WindowsXamlManager 初始化失败");

            // 用系统内置的 static 窗口类：自己起名不注册会 CreateWindowEx 失败（错误 1407）
            var instance = CreateWindowEx(
                WS_EX_TOOLWINDOW | WS_EX_TOPMOST | WS_EX_NOACTIVATE,
                "static",
                "WiFork",
                WS_POPUP,
                0, 0, 1, 1,
                IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero);

            if (instance == IntPtr.Zero)
            {
                throw new InvalidOperationException($"锚点窗口创建失败：{Marshal.GetLastWin32Error()}");
            }

            IsInitialized = true;
            return new WinUiMenuHost(queue, manager, instance);
        }
        catch (Exception ex)
        {
            // WinRT 激活失败最常见的原因是运行环境缺 Windows App Runtime；
            // 这里把真实异常带出去，界面上要能看出到底缺什么。
            error = $"{ex.GetType().Name}：{ex.Message}";
            return null;
        }
    }

    /// <summary>把锚点窗口挪到指定屏幕坐标（物理像素），并申请焦点以便菜单能收键盘。</summary>
    public void MoveAnchor(int screenX, int screenY)
    {
        SetWindowPos(_hwnd, IntPtr.Zero, screenX, screenY, 1, 1,
            SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW);
    }

    public void Dispose()
    {
        if (_hwnd != IntPtr.Zero)
        {
            DestroyWindow(_hwnd);
        }

        _manager.Dispose();

        try
        {
            _queue.ShutdownQueueAsync().AsTask().Wait(TimeSpan.FromSeconds(2));
        }
        catch (Exception)
        {
            // 退出时队列关不掉不影响进程结束
        }

        IsInitialized = false;
    }

    private const uint SWP_NOZORDER = 0x0004;
    private const uint SWP_NOACTIVATE = 0x0010;
    private const uint SWP_SHOWWINDOW = 0x0040;

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr CreateWindowEx(int exStyle, string className, string windowName,
        int style, int x, int y, int width, int height, IntPtr parent, IntPtr menu, IntPtr instance, IntPtr param);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool DestroyWindow(IntPtr hwnd);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool SetWindowPos(IntPtr hwnd, IntPtr insertAfter, int x, int y,
        int width, int height, uint flags);
}
