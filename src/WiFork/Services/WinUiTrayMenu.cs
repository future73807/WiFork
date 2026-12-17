// WinUiTrayMenu.cs - 托盘右键菜单（WinUI 3 MenuFlyout）
//
// 菜单项来自 WinUI 3 的 MenuFlyout（系统面板用的同一套控件）：
// 图标位、行高、悬停高亮、键盘导航、点外部关闭都由 Windows App SDK 提供。
// 这里只负责：挂锚点、填条目、定位到光标左上、把用户选中的项返回给调用方。

using Microsoft.UI;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Controls.Primitives;
using Microsoft.UI.Xaml.Hosting;
using Microsoft.UI.Xaml.Media;
namespace WiFork.Services;

/// <summary>菜单项标识，与 TrayService 的分派保持一致。</summary>
public enum TrayMenuCommand
{
    None = 0,
    ShowWindow = 1,
    Toggle = 2,
    Emergency = 3,
    Quit = 4
}

/// <summary>用系统 WinUI 3 控件弹出的托盘菜单。</summary>
public static class WinUiTrayMenu
{
    /// <summary>
    /// 在光标位置弹出菜单，等用户选完后返回命令号。
    /// 必须在 UI 线程调用；点菜单外或按 Esc 返回 None。
    /// </summary>
    public static async Task<TrayMenuCommand> ShowAsync(
        WinUiMenuHost host,
        bool active,
        bool adminOk,
        int screenX,
        int screenY)
    {
        var source = new DesktopWindowXamlSource();

        try
        {
            var windowId = Win32Interop.GetWindowIdFromWindow(host.AnchorWindow);
            source.Initialize(windowId);
            source.ShouldConstrainPopupsToWorkArea = true;

            var anchor = new Border { Width = 1, Height = 1 };

            // 合并 WinUI 的 Fluent 主题资源：菜单的圆角、底色、分隔线内缩、
            // 悬停高亮都在这个字典里。XamlControlsResources 在 WPF 宿主里构造会抛
            // 「Cannot find a resource ... AcrylicBackgroundFillColorDefaultBrush」，
            // 所以直接按 URI 合并同一个 themeresources.xaml。
            // 依赖同目录下的 WiFork.pri（VS 的 PRI 工具链生成）。
            anchor.Resources.MergedDictionaries.Add(new Microsoft.UI.Xaml.ResourceDictionary
            {
                Source = new Uri("ms-appx:///Microsoft.UI.Xaml/Themes/themeresources.xaml")
            });

            var loaded = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            anchor.Loaded += (_, _) => loaded.TrySetResult(true);
            source.Content = anchor;

            host.MoveAnchor(screenX, screenY);

            // Loaded 没到就 ShowAt，菜单会静默不打开（isOpen 一直是 False）
            await loaded.Task;

            var picked = new TaskCompletionSource<TrayMenuCommand>(TaskCreationOptions.RunContinuationsAsynchronously);

            var flyout = new MenuFlyout();
            flyout.Closed += (_, _) => picked.TrySetResult(TrayMenuCommand.None);

            AddItem(flyout, TrayMenuCommand.ShowWindow, "显示主界面", "\uE80F", true, picked);
            AddSeparator(flyout);
            AddItem(flyout, TrayMenuCommand.Toggle, active ? "关闭分流" : "开启分流",
                active ? "\uE769" : "\uE768", adminOk, picked);
            AddItem(flyout, TrayMenuCommand.Emergency, "急救重置", "\uE945", true, picked);
            AddSeparator(flyout);
            AddItem(flyout, TrayMenuCommand.Quit, "退出", "\uE7E8", true, picked);

            // 弹出菜单的外框用系统菜单的圆角（OverlayCornerRadius = 8），
            // 并且不留外边距：系统菜单的行与分隔线直接顶到外框。
            // 底色透明，由 DWM 的亚克力合成（见 ApplyPopupAcrylicAsync）；
            // 外框不描边，与系统菜单一致。
            var presenterStyle = new Microsoft.UI.Xaml.Style(typeof(MenuFlyoutPresenter));
            presenterStyle.Setters.Add(new Microsoft.UI.Xaml.Setter(
                MenuFlyoutPresenter.CornerRadiusProperty, new Microsoft.UI.Xaml.CornerRadius(8)));
            presenterStyle.Setters.Add(new Microsoft.UI.Xaml.Setter(
                Control.PaddingProperty, new Microsoft.UI.Xaml.Thickness(0)));
            presenterStyle.Setters.Add(new Microsoft.UI.Xaml.Setter(
                Control.BackgroundProperty,
                new SolidColorBrush(Windows.UI.Color.FromArgb(0, 0, 0, 0))));
            presenterStyle.Setters.Add(new Microsoft.UI.Xaml.Setter(
                Control.BorderBrushProperty,
                new SolidColorBrush(Windows.UI.Color.FromArgb(0, 0, 0, 0))));
            flyout.MenuFlyoutPresenterStyle = presenterStyle;

            // 托盘图标在右下角：菜单贴在锚点上方向左展开
            flyout.ShowAt(anchor, new FlyoutShowOptions
            {
                Position = new Windows.Foundation.Point(0, 0),
                Placement = FlyoutPlacementMode.TopEdgeAlignedRight
            });

            _ = ApplyPopupAcrylicAsync(picked.Task);

            var result = await picked.Task;

            // Closed 与点击的先后顺序不固定，点击结果以 picked 的第一次结果为准
            return result;
        }
        finally
        {
            try
            {
                source.Dispose();
            }
            catch (Exception)
            {
                // 释放失败不影响下次弹菜单
            }
        }
    }

    private static void AddItem(
        MenuFlyout flyout,
        TrayMenuCommand command,
        string text,
        string glyph,
        bool enabled,
        TaskCompletionSource<TrayMenuCommand> picked)
    {
        var item = new MenuFlyoutItem
        {
            Text = text,
            Icon = new FontIcon
            {
                Glyph = glyph,
                FontFamily = new FontFamily("Segoe Fluent Icons, Segoe MDL2 Assets")
            },
            IsEnabled = enabled,
            // 系统菜单行高 35 DIP、左右内缩 14（图标左缘 16、文字起点 44，与系统面板一致）
            Height = 35,
            Padding = new Microsoft.UI.Xaml.Thickness(14, 0, 14, 0)
        };

        item.Click += (_, _) => picked.TrySetResult(command);
        flyout.Items.Add(item);
    }

    /// <summary>分隔线：系统菜单里分隔线占 1 DIP，上下不留空、左右顶满，颜色只比底色暗约 6%。</summary>
    private static void AddSeparator(MenuFlyout flyout)
    {
        flyout.Items.Add(new MenuFlyoutSeparator
        {
            Background = new SolidColorBrush(Windows.UI.Color.FromArgb(0x10, 0, 0, 0)),
            Padding = new Microsoft.UI.Xaml.Thickness(0)
        });
    }

    /// <summary>
    /// 给弹出菜单的顶层窗口（PopupWindowSiteBridge）加亚克力模糊。
    /// WPF 进程里的 XAML Island 用不了 SystemBackdrop，只能对弹出层窗口调
    /// SetWindowCompositionAttribute（ACCENT_ENABLE_ACRYLICBLURBEHIND）：
    /// 它把菜单背后按桌面亚克力模糊，再用浅色半透明（0xE0 F3F3F3）染一层，
    /// 观感与系统面板菜单一致。弹出窗口刚建好时可能还没完成布局，
    /// 所以菜单未关闭前持续重设几遍。
    /// </summary>
    private static async Task ApplyPopupAcrylicAsync(Task untilClosed)
    {
        var pid = (uint)Environment.ProcessId;
        var policy = new ACCENT_POLICY
        {
            AccentState = 4,
            AccentFlags = 0,
            GradientColor = unchecked((int)0xE0F3F3F3)
        };
        var size = System.Runtime.InteropServices.Marshal.SizeOf<ACCENT_POLICY>();
        var data = System.Runtime.InteropServices.Marshal.AllocHGlobal(size);
        System.Runtime.InteropServices.Marshal.StructureToPtr(policy, data, false);

        try
        {
            while (!untilClosed.IsCompleted)
            {
                EnumWindows((hwnd, _) =>
                {
                    if (!IsWindowVisible(hwnd))
                    {
                        return true;
                    }

                    GetWindowThreadProcessId(hwnd, out var windowPid);
                    if (windowPid != pid)
                    {
                        return true;
                    }

                    var name = new System.Text.StringBuilder(256);
                    GetClassName(hwnd, name, name.Capacity);
                    if (name.ToString().Contains("PopupWindowSiteBridge", StringComparison.Ordinal))
                    {
                        var attr = new WINCOMPATTRDATA { Attribute = 19, Data = data, SizeOfData = size };
                        SetWindowCompositionAttribute(hwnd, ref attr);
                    }

                    return true;
                }, IntPtr.Zero);

                await Task.Delay(15);
            }
        }
        finally
        {
            System.Runtime.InteropServices.Marshal.FreeHGlobal(data);
        }
    }

    private delegate bool EnumWindowsProc(IntPtr hwnd, IntPtr param);

    [System.Runtime.InteropServices.DllImport("user32.dll")]
    private static extern bool EnumWindows(EnumWindowsProc proc, IntPtr param);

    [System.Runtime.InteropServices.DllImport("user32.dll")]
    private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);

    [System.Runtime.InteropServices.DllImport("user32.dll")]
    private static extern bool IsWindowVisible(IntPtr hwnd);

    [System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
    private static extern int GetClassName(IntPtr hwnd, System.Text.StringBuilder name, int max);

    [System.Runtime.InteropServices.DllImport("user32.dll")]
    private static extern int SetWindowCompositionAttribute(IntPtr hwnd, ref WINCOMPATTRDATA data);

    [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential)]
    private struct ACCENT_POLICY
    {
        public int AccentState;
        public int AccentFlags;
        public int GradientColor;
        public int AnimationId;
    }

    [System.Runtime.InteropServices.StructLayout(System.Runtime.InteropServices.LayoutKind.Sequential)]
    private struct WINCOMPATTRDATA
    {
        public int Attribute;
        public IntPtr Data;
        public int SizeOfData;
    }
}
