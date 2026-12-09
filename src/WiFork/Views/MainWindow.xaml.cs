// MainWindow.xaml.cs - 主窗口：导航切换、托盘挂载、关闭行为

using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows;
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
        }
        catch (Exception ex)
        {
            _services.Store.AppendLog($"托盘初始化失败：{ex.Message}");
        }
    }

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
        var buttons = new Dictionary<string, UiButton>
        {
            ["home"] = NavHome,
            ["rules"] = NavRules,
            ["backups"] = NavBackups,
            ["about"] = NavAbout
        };

        foreach (var (key, button) in buttons)
        {
            // 选中项用强调色，其余用透明，保证四项都看得见
            button.Appearance = key == page ? ControlAppearance.Primary : ControlAppearance.Transparent;
            button.FontWeight = key == page ? FontWeights.SemiBold : FontWeights.Normal;
        }
    }

    /// <summary>供截图脚本切换页面。</summary>
    public void SwitchPageForCapture(string page)
    {
        SwitchPage(page);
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






