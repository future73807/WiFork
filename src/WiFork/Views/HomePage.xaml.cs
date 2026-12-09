// HomePage.xaml.cs - 首页：状态卡、指标、明细路由、急救

using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using UiFluentWindow = Wpf.Ui.Controls.FluentWindow;
using UiButton = Wpf.Ui.Controls.Button;
using UiTextBox = Wpf.Ui.Controls.TextBox;
using UiToggleSwitch = Wpf.Ui.Controls.ToggleSwitch;
using UiSymbolIcon = Wpf.Ui.Controls.SymbolIcon;
using SymbolRegular = Wpf.Ui.Controls.SymbolRegular;
using ControlAppearance = Wpf.Ui.Controls.ControlAppearance;
using InfoBarSeverity = Wpf.Ui.Controls.InfoBarSeverity;
using WiFork.Models;
using WiFork.Services;

namespace WiFork.Views;

public partial class HomePage : UserControl
{
    private AppServices _services = null!;
    private MainWindow _window = null!;
    private bool _busy;

    public HomePage()
    {
        InitializeComponent();
    }

    public void Attach(AppServices services, MainWindow window)
    {
        _services = services;
        _window = window;

        // 主进程状态变化后由外部调用，托盘动作也走这里
        Loaded += async (_, _) => await RefreshAsync();
    }

    public async Task RefreshAsync()
    {
        var status = await _services.Split.GetStatusAsync();
        var adapters = await SafeAdaptersAsync();
        Apply(status, adapters);
    }

    private async Task<IReadOnlyList<AdapterInfo>> SafeAdaptersAsync()
    {
        try
        {
            return await _services.Split.ListAdaptersAsync();
        }
        catch (BridgeException ex)
        {
            _services.Store.AppendLog($"读取网卡失败：{ex.Message}");
            return Array.Empty<AdapterInfo>();
        }
    }

    private void Apply(SplitStatus status, IReadOnlyList<AdapterInfo> adapters)
    {
        StatusTitle.Text = status.Active ? "分流已开启" : "分流已关闭";

        StatusDesc.Text = status.Active
            ? $"{status.Routes.Count} 条明细路由生效中，启动于 {FormatTime(status.StartedAt)}"
            : "当前所有流量按系统默认路径转发";


        ToggleButton.Content = status.Active ? "关闭分流" : "开启分流";
        ToggleButton.Icon = new UiSymbolIcon { Symbol = status.Active ? SymbolRegular.Stop24 : SymbolRegular.Play24 };
        ToggleButton.Appearance = status.Active
            ? ControlAppearance.Secondary
            : ControlAppearance.Primary;

        MetricRoutes.Text = status.Routes.Count.ToString();
        MetricRules.Text = status.EnabledRules.ToString();

        var names = status.Routes
            .Select(route => route.InterfaceIndex)
            .Distinct()
            .Select(index => adapters.FirstOrDefault(a => a.Index == index)?.Name ?? $"if#{index}")
            .ToList();

        MetricAdapter.Text = names.Count > 0 ? string.Join("、", names) : "未指定";

        // 明细路由表
        var rows = status.Routes.Select(route => new RouteRow(
            route.Prefix,
            adapters.FirstOrDefault(a => a.Index == route.InterfaceIndex)?.Name ?? $"if#{route.InterfaceIndex}",
            string.IsNullOrEmpty(route.NextHop) ? "On-link" : route.NextHop)).ToList();

        if (rows.Count == 0)
        {
            RoutesGrid.Visibility = Visibility.Collapsed;
            RoutesEmpty.Visibility = Visibility.Visible;
            RoutesEmpty.Text = "暂无生效路由\n点击「开启分流」后，这里会列出实际写入系统的每条明细路由";
        }
        else
        {
            RoutesGrid.ItemsSource = rows;
            RoutesGrid.Visibility = Visibility.Visible;
            RoutesEmpty.Visibility = Visibility.Collapsed;
        }

        _window.SetSubtitle(status.Active ? $"分流中 / {status.Routes.Count} 条路由" : "分流路由");
        _window.SyncTray(status.Active, true);
    }

    private static string FormatTime(string? iso)
    {
        if (string.IsNullOrWhiteSpace(iso))
        {
            return "—";
        }

        return DateTime.TryParse(iso, out var time) ? time.ToLocalTime().ToString("yyyy-MM-dd HH:mm") : iso;
    }

    private async void OnToggle(object sender, RoutedEventArgs e)
    {
        if (_busy)
        {
            return;
        }

        try
        {
            await RunWithBusyAsync(StatusTitle.Text == "分流已开启"
                ? () => StopAsync()
                : () => StartAsync());
        }
        catch (Exception ex)
        {
            _services.Store.AppendLog($"开关失败：{ex.Message}");
        }
    }

    public async Task StartAsync()
    {
        await RunWithBusyAsync(async () =>
        {
            try
            {
                var result = await _services.Split.StartAsync();
                await RefreshAsync();

                var extra = result.Skipped.Count > 0 ? $"，跳过 {result.Skipped.Count} 条" : string.Empty;
                ShowInfo("分流已开启", $"写入 {result.Added.Count} 条路由{extra}", InfoBarSeverity.Success);

                if (result.Failed.Count > 0)
                {
                    var detail = string.Join("\n", result.Failed.Select(f => $"{f.Prefix}：{f.Error}"));
                    ShowInfo("部分目标未生效", detail, InfoBarSeverity.Warning);
                }
            }
            catch (Exception ex)
            {
                ShowInfo("操作失败", ex.Message, InfoBarSeverity.Error);
            }
        });
    }

    public async Task StopAsync()
    {
        await RunWithBusyAsync(async () =>
        {
            try
            {
                var result = await _services.Split.StopAsync();
                await RefreshAsync();

                if (result.AlreadyOff)
                {
                    ShowInfo("分流已经关闭", "没有需要删除的路由", InfoBarSeverity.Informational);
                }
                else
                {
                    ShowInfo("分流已关闭", $"删除 {result.Removed.Count} 条路由", InfoBarSeverity.Success);
                }
            }
            catch (Exception ex)
            {
                ShowInfo("操作失败", ex.Message, InfoBarSeverity.Error);
            }
        });
    }

    private async void OnEmergency(object sender, RoutedEventArgs e)
    {
        await EmergencyAsync();
    }

    public async Task EmergencyAsync()
    {
        var confirmed = ShowConfirm(
            "急救重置",
            "将立即删除本程序添加的全部路由，然后按最近一次开启前的备份还原。\n\n"
            + "用于路由异常、网络不通的情况。这个过程不备份当前路由表。");

        if (!confirmed)
        {
            return;
        }

        await RunWithBusyAsync(async () =>
        {
            try
            {
                var result = await _services.Split.EmergencyResetAsync();
                await RefreshAsync();

                var restored = result.RestoredFrom is null
                    ? "没有可用备份"
                    : $"已从 {result.RestoredFrom} 还原";
                ShowInfo("急救完成", $"删除 {result.Removed.Count} 条路由，{restored}", InfoBarSeverity.Success);
            }
            catch (Exception ex)
            {
                ShowInfo("急救失败", ex.Message, InfoBarSeverity.Error);
            }
        });
    }

    /// <summary>处理中的按钮：转圈 + 进行中文案。</summary>
    private async Task RunWithBusyAsync(Func<Task> action)
    {
        _busy = true;
        ToggleButton.IsEnabled = false;
        EmergencyButton.IsEnabled = false;

        var previous = ToggleButton.Content;
        ToggleButton.Content = "处理中…";
        ToggleButton.Icon = new UiSymbolIcon { Symbol = SymbolRegular.ArrowSync24 };

        try
        {
            await action();
        }
        finally
        {
            _busy = false;
            ToggleButton.IsEnabled = true;
            EmergencyButton.IsEnabled = true;
            ToggleButton.Content = previous;
        }
    }

    private void ShowInfo(string title, string message, InfoBarSeverity severity)
    {
        _services.Store.AppendLog($"{title}：{message.Replace('\n', ' ')}");

        // 轻量提示：用系统消息框，避免额外维护提示条宿主
        MessageBox.Show(message, title, MessageBoxButton.OK,
            severity == InfoBarSeverity.Error ? MessageBoxImage.Error
            : severity == InfoBarSeverity.Warning ? MessageBoxImage.Warning
            : MessageBoxImage.Information);
    }

    private bool ShowConfirm(string title, string message)
    {
        return MessageBox.Show(message, title, MessageBoxButton.OKCancel, MessageBoxImage.Warning)
               == MessageBoxResult.OK;
    }

    /// <summary>明细路由表的行模型。</summary>
    public sealed record RouteRow(string Prefix, string AdapterName, string NextHop);
}






