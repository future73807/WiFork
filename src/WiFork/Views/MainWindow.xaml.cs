// MainWindow.xaml.cs - 主窗口：导航切换、托盘挂载、关闭行为

using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows;
using System.Windows.Automation.Peers;
using System.Windows.Automation.Provider;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using UiFluentWindow = Wpf.Ui.Controls.FluentWindow;
using UiButton = Wpf.Ui.Controls.Button;
using UiTextBox = Wpf.Ui.Controls.TextBox;
using UiToggleSwitch = Wpf.Ui.Controls.ToggleSwitch;
using UiSymbolIcon = Wpf.Ui.Controls.SymbolIcon;
using SymbolRegular = Wpf.Ui.Controls.SymbolRegular;
using ControlAppearance = Wpf.Ui.Controls.ControlAppearance;
using InfoBarSeverity = Wpf.Ui.Controls.InfoBarSeverity;
using WiFork.Services;

namespace WiFork.Views;

public partial class MainWindow : UiFluentWindow
{
    private readonly AppServices _services;

    private TrayService? _tray;

    public MainWindow(AppServices services)
    {
        _services = services;
        InitializeComponent();

        // 任务栏 / Alt+Tab 图标（不设则取窗口类默认图标，可能取不到）
        if (AppIcon.Window is not null)
        {
            Icon = AppIcon.Window;
        }

        HomeView.Attach(services, this);
        RulesView.Attach(services, this);
        BackupsView.Attach(services, this);
        AboutView.Attach(services, this);

        // 托盘需要窗口句柄，必须等 Loaded 之后再挂
        SwitchPage("home");

        Loaded += async (_, _) =>
        {
            SetupTray();
            await HomeView.RefreshAsync();
        };
    }

    private void SetupTray()
    {
        try
        {
            var tray = new TrayService(
                this,
                active => AppPaths.TrayIcon(active, GetDpiScale()),
                ShowFromTray,
                () => RunSafe(() => HomeView.StartAsync()),
                () => RunSafe(() => HomeView.StopAsync()),
                () => RunSafe(() => HomeView.EmergencyAsync()),
                QuitApp,
                message => _services.Store.AppendLog(message));

            _services.AttachTray(tray);
            _tray = tray;
        }
        catch (Exception ex)
        {
            _services.Store.AppendLog($"托盘初始化失败：{ex.Message}");
        }
    }

    /// <summary>托盘服务，截图脚本需要用它渲染右键菜单。</summary>
    public TrayService? TrayRef => _tray;

    private static double GetDpiScale()
    {
        try
        {
            var source = PresentationSource.FromVisual(Application.Current.MainWindow!);
            return source?.CompositionTarget?.TransformToDevice.M11 ?? 1.0;
        }
        catch (Exception)
        {
            return 1.0;
        }
    }

    private async void RunSafe(Func<Task> action)
    {
        try
        {
            await action();
        }
        catch (Exception ex)
        {
            _services.Store.AppendLog($"托盘操作失败：{ex.Message}");
        }
    }

    private void ShowFromTray()
    {
        Show();
        WindowState = WindowState.Normal;
        Activate();
    }

    private void QuitApp()
    {
        App.IsQuitting = true;
        Close();
    }

    /// <summary>
    /// 标题栏拖动：单击拖窗口，双击切换最大化。
    /// 点在窗口按钮上时不进入拖动（ButtonBase 已把 MouseDown 标记为处理，
    /// 这里再按 OriginalSource 防一层，避免任何情况下把按钮点击吃掉）。
    /// </summary>
    private void OnTitleBarMouseDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ChangedButton != MouseButton.Left)
        {
            return;
        }

        if (FindAncestor<System.Windows.Controls.Button>(e.OriginalSource as DependencyObject) is not null)
        {
            return;
        }

        if (e.ClickCount == 2)
        {
            ToggleMaximize();
            e.Handled = true;
            return;
        }

        try
        {
            DragMove();
        }
        catch (InvalidOperationException)
        {
            // 鼠标已抬起时会抛，忽略即可
        }
    }

    /// <summary>在可视树里往上找指定类型的祖先。</summary>
    private static T? FindAncestor<T>(DependencyObject? node) where T : DependencyObject
    {
        while (node is not null)
        {
            if (node is T match)
            {
                return match;
            }

            node = VisualTreeHelper.GetParent(node);
        }

        return null;
    }

    /// <summary>最小化。</summary>
    private void OnMinimizeClick(object sender, RoutedEventArgs e)
    {
        WindowState = WindowState.Minimized;
    }

    /// <summary>最大化 / 还原；还原后同步按钮字形。</summary>
    private void OnMaximizeClick(object sender, RoutedEventArgs e) => ToggleMaximize();

    /// <summary>在最大化与还原之间切换。</summary>
    private void ToggleMaximize()
    {
        WindowState = WindowState == WindowState.Maximized
            ? WindowState.Normal
            : WindowState.Maximized;

        SyncMaximizeGlyph();
    }

    /// <summary>最大化时字形变成两个叠放的小方框，与系统行为一致。</summary>
    private void SyncMaximizeGlyph()
    {
        if (MaximizeGlyph is null)
        {
            return;
        }

        MaximizeGlyph.Data = Geometry.Parse(WindowState == WindowState.Maximized
            ? "M 4.9,4.9 L 12.1,4.9 L 12.1,12.1 L 4.9,12.1 Z M 3.9,6.9 L 3.9,12.1 L 9.1,12.1"
            : "M 3.9,3.9 L 12.1,3.9 L 12.1,12.1 L 3.9,12.1 Z");
    }

    /// <summary>关闭：按设置决定最小化到托盘还是真退出。</summary>
    private void OnCloseClick(object sender, RoutedEventArgs e)
    {
        Close();
    }

    private void SwitchPage(string page)
    {
        HomeView.Visibility = page == "home" ? Visibility.Visible : Visibility.Collapsed;
        RulesView.Visibility = page == "rules" ? Visibility.Visible : Visibility.Collapsed;
        BackupsView.Visibility = page == "backups" ? Visibility.Visible : Visibility.Collapsed;
        AboutView.Visibility = page == "about" ? Visibility.Visible : Visibility.Collapsed;

        var (title, subtitle) = page switch
        {
            "rules" => ("规则与网卡", "配置哪些目标走哪张网卡，并查看本机全部网卡"),
            "backups" => ("路由备份", "每次开启与关闭前都会自动备份完整路由表"),
            "about" => ("信息与设置", "主题、行为、权限与运行日志"),
            _ => ("首页", "把指定目标的流量切到另一张网卡，其余流量保持原路径")
        };

        PageTitle.Text = title;
        PageSubtitle.Text = subtitle;

        HighlightNav(page);

        switch (page)
        {
            case "rules":
                _ = RulesView.RefreshAsync();
                break;
            case "backups":
                _ = BackupsView.RefreshAsync();
                break;
            case "about":
                _ = AboutView.RefreshAsync();
                break;
            default:
                _ = HomeView.RefreshAsync();
                break;
        }
    }

    private void HighlightNav(string page)
    {
        var buttons = new Dictionary<string, (System.Windows.Controls.Button Button, Controls.Icon Icon)>
        {
            ["home"] = (NavHome, NavHomeIcon),
            ["rules"] = (NavRules, NavRulesIcon),
            ["backups"] = (NavBackups, NavBackupsIcon),
            ["about"] = (NavAbout, NavAboutIcon)
        };

        var accent = (Brush)FindResource("AccentBrush");
        var normal = (Brush)FindResource("TextPrimaryBrush");

        foreach (var (key, item) in buttons)
        {
            // 选中项：白底 + 左侧强调条 + 加粗；图标同步换成强调色
            var active = key == page;
            item.Button.Tag = active ? "active" : null;
            item.Icon.Foreground = active ? accent : normal;
        }
    }

    /// <summary>供截图脚本切换页面。</summary>
    public void SwitchPageForCapture(string page)
    {
        SwitchPage(page);
    }

    /// <summary>切换页面并等数据加载完成，供截图脚本使用。</summary>
    public async Task SwitchPageAndWaitAsync(string page)
    {
        SwitchPage(page);

        switch (page)
        {
            case "rules":
                await RulesView.RefreshAsync();
                break;
            case "backups":
                await BackupsView.RefreshAsync();
                break;
            case "about":
                await AboutView.RefreshAsync();
                break;
            default:
                await HomeView.RefreshAsync();
                break;
        }
    }

    /// <summary>
    /// 把当前界面渲染成 PNG。WPF 走硬件合成，GDI 截图拿不到内容，必须用 RenderTargetBitmap 自绘。
    /// 渲染的是窗口内容根而非 Window 本体：Window 含 DWM 背景层，直接渲染会漏画控件。
    /// 固定 96 DPI 输出，得到与旧版 Electron 截图完全一致的 1180x760 像素尺寸，才能做像素比对。
    /// </summary>
    public void RenderToPng(string path)
    {
        UpdateLayout();

        if (Content is not Visual root)
        {
            return;
        }

        var width = (int)Math.Round(ActualWidth);
        var height = (int)Math.Round(ActualHeight);
        if (width <= 0 || height <= 0)
        {
            return;
        }

        // 先铺一层窗口底色，透明区域在 PNG 里会变成全黑
        var backdrop = new DrawingVisual();
        using (var dc = backdrop.RenderOpen())
        {
            dc.DrawRectangle(new SolidColorBrush(System.Windows.Media.Color.FromRgb(0xF3, 0xF3, 0xF3)), null, new Rect(0, 0, width, height));
        }

        var rtb = new RenderTargetBitmap(width, height, 96, 96, PixelFormats.Pbgra32);
        rtb.Render(backdrop);
        rtb.Render(root);

        var encoder = new PngBitmapEncoder();
        encoder.Frames.Add(BitmapFrame.Create(rtb));

        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
        {
            Directory.CreateDirectory(dir);
        }

        using var stream = File.Create(path);
        encoder.Save(stream);
    }

    /// <summary>
    /// 把三个标题栏按钮的屏幕坐标写出来，供自动化点击测试使用。
    /// 这样测试脚本点的位置就是按钮真实所在位置，不靠猜。
    /// </summary>
    public void WriteButtonProbe(string path)
    {
        UpdateLayout();

        var lines = new List<string>();

        var buttons = new (string Name, System.Windows.Controls.Button Button)[]
        {
            ("minimize", MinimizeButton),
            ("maximize", MaximizeButton),
            ("close", CloseButton)
        };

        foreach (var (name, button) in buttons)
        {
            var center = button.PointToScreen(
                new System.Windows.Point(button.ActualWidth / 2, button.ActualHeight / 2));

            lines.Add($"{name}={Math.Round(center.X)};{Math.Round(center.Y)}");
        }

        // 窗口自身的位置，供测试脚本核对坐标系
        var origin = PointToScreen(new System.Windows.Point(0, 0));
        lines.Add($"window={Math.Round(origin.X)};{Math.Round(origin.Y)}");
        lines.Add($"size={Math.Round(ActualWidth)};{Math.Round(ActualHeight)}");

        // DPI 缩放：上面的坐标是物理像素，未声明 DPI 感知的进程需要按这个比例换算
        lines.Add($"dpi={GetDpiScale():F4}");

        // 对照点：内容区里一个已知可用的按钮，用来判定测试脚本本身是否可信
        try
        {
            var reference = HomeView.GetToggleCenterOnScreen();
            lines.Add($"reference={Math.Round(reference.X)};{Math.Round(reference.Y)}");
        }
        catch (Exception ex)
        {
            lines.Add($"referenceError={ex.GetType().Name}");
        }

        var dir = Path.GetDirectoryName(path);
        if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
        {
            Directory.CreateDirectory(dir);
        }

        File.WriteAllLines(path, lines);
    }

    /// <summary>
    /// 进程内自测：通过 UIAutomation 的调用接口真正点击三个标题栏按钮，
    /// 每一步都记录窗口状态变化。不依赖鼠标注入，因此不受 DPI / 窗口层级影响。
    /// 关闭按钮不在这里点（会退出程序），只校验它的事件绑定与可点击性。
    /// </summary>
    public IReadOnlyList<string> RunCaptionButtonSelfTest()
    {
        var lines = new List<string>();

        lines.Add("触发方式：ButtonAutomationPeer.IInvokeProvider.Invoke()（走真实点击的 Click 通道）");
        lines.Add("说明：WindowState 是异步生效的，所以每次改完都等状态真正落地再读，否则会读到旧值。");
        lines.Add(string.Empty);

        // 先恢复到正常状态
        WindowState = WindowState.Normal;
        WaitForState(WindowState.Normal, "初始恢复");

        // 最小化
        Invoke(MinimizeButton);
        var minOk = WaitForState(WindowState.Minimized, "最小化");
        lines.Add($"最小化：点一次 -> 期望 Minimized，实际 {WindowState}  判定={(minOk ? "通过" : "不通过")}");

        // 还原
        WindowState = WindowState.Normal;
        WaitForState(WindowState.Normal, "还原");

        // 最大化
        Invoke(MaximizeButton);
        var maxOk = WaitForState(WindowState.Maximized, "最大化");
        lines.Add($"最大化：点一次 -> 期望 Maximized，实际 {WindowState}  判定={(maxOk ? "通过" : "不通过")}");

        // 再点一次应还原
        Invoke(MaximizeButton);
        var restoreOk = WaitForState(WindowState.Normal, "再点一次还原");
        lines.Add($"还原：再点一次 -> 期望 Normal，实际 {WindowState}  判定={(restoreOk ? "通过" : "不通过")}");

        // 关闭按钮：不实际点（会退出），只检查绑定与可点击性
        var closeReady = CloseButton.IsVisible && CloseButton.IsEnabled
                         && System.Windows.Shell.WindowChrome.GetIsHitTestVisibleInChrome(CloseButton);
        lines.Add($"关闭按钮就绪：可见={CloseButton.IsVisible} 启用={CloseButton.IsEnabled} "
                  + $"chrome可点={System.Windows.Shell.WindowChrome.GetIsHitTestVisibleInChrome(CloseButton)} "
                  + $"判定={(closeReady ? "通过" : "不通过")}");

        lines.Add(string.Empty);
        var allOk = minOk && maxOk && restoreOk && closeReady;
        lines.Add($"整体判定：{(allOk ? "通过" : "不通过")}");

        return lines;
    }

    /// <summary>等窗口状态真正变成目标值；期间持续泵消息，否则状态永远不会推进。</summary>
    private bool WaitForState(WindowState expected, string label)
    {
        var deadline = DateTime.UtcNow.AddMilliseconds(2000);

        while (DateTime.UtcNow < deadline)
        {
            Dispatcher.Invoke(() => { }, System.Windows.Threading.DispatcherPriority.Background);

            if (WindowState == expected)
            {
                // 再多泵两拍，确保图形与布局跟上
                Dispatcher.Invoke(() => { }, System.Windows.Threading.DispatcherPriority.ApplicationIdle);
                return true;
            }

            System.Threading.Thread.Sleep(40);
        }

        Debug.WriteLine($"等待状态超时：{label} 期望 {expected}，实际 {WindowState}");
        return false;
    }

    /// <summary>通过 UIAutomation 点击一个按钮，走的是与真实点击相同的 Click 通道。</summary>
    private static void Invoke(System.Windows.Controls.Button button)
    {
        var peer = new ButtonAutomationPeer(button);
        var provider = (IInvokeProvider)peer.GetPattern(PatternInterface.Invoke);
        provider.Invoke();
    }

    private void OnNavHome(object sender, RoutedEventArgs e) => SwitchPage("home");

    private void OnNavRules(object sender, RoutedEventArgs e) => SwitchPage("rules");

    private void OnNavBackups(object sender, RoutedEventArgs e) => SwitchPage("backups");

    private void OnNavAbout(object sender, RoutedEventArgs e) => SwitchPage("about");

    /// <summary>供各页面更新标题栏副标题。</summary>
    public void SetSubtitle(string text)
    {
        TitleSubtitle.Text = text;
    }

    /// <summary>供托盘同步调用。</summary>
    public void SyncTray(bool active, bool adminOk)
    {
        _services.Tray?.Update(active, adminOk);
    }

    protected override async void OnClosing(System.ComponentModel.CancelEventArgs e)
    {
        if (!App.IsQuitting)
        {
            var settings = _services.Store.LoadConfig().Settings;
            if (settings.MinimizeToTray)
            {
                // 最小化到托盘，避免误关闭后路由残留
                e.Cancel = true;
                Hide();
                return;
            }
        }

        base.OnClosing(e);

        if (!App.IsQuitting)
        {
            return;
        }

        // 自动化模式只渲染界面，不去动系统路由
        if (App.IsAutomationMode)
        {
            return;
        }

        try
        {
            await _services.Split.CleanupAsync();
        }
        catch (Exception ex)
        {
            _services.Store.AppendLog($"关闭时清理失败：{ex.Message}");
        }
    }
}









