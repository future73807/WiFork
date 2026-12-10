// MainWindow.xaml.cs - 主窗口：导航切换、托盘挂载、关闭行为

using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows;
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
                QuitApp);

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

    /// <summary>最小化。</summary>
    private void OnMinimizeClick(object sender, RoutedEventArgs e)
    {
        WindowState = WindowState.Minimized;
    }

    /// <summary>最大化 / 还原；还原后同步按钮字形。</summary>
    private void OnMaximizeClick(object sender, RoutedEventArgs e)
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









