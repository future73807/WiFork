// HomePage.xaml.cs - 首页：状态卡、指标、明细路由、急救

using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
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

    /// <summary>「开启分流」按钮的屏幕中心点，供自动化点击测试当对照点使用。</summary>
    public Point GetToggleCenterOnScreen()
    {
        UpdateLayout();
        return ToggleButton.PointToScreen(
            new Point(ToggleButton.ActualWidth / 2, ToggleButton.ActualHeight / 2));
    }

    /// <summary>
    /// 刷新首页。状态是本地文件读取（快），网卡走缓存。
    /// 先用缓存立即渲染，避免切回首页时先闪一下「0 条路由」。
    /// </summary>
    public async Task RefreshAsync()
    {
        var status = await _services.Split.GetStatusAsync();

        var cached = _services.Split.CachedAdapters;
        if (cached is not null)
        {
            Apply(status, cached);
        }
        else
        {
            // 首次还没有网卡缓存：先把状态渲染出来，网卡位置显示「正在读取」
            Apply(status, Array.Empty<AdapterInfo>());
            ShowAdapterLoading();
        }

        var adapters = await SafeAdaptersAsync();
        Apply(status, adapters);
    }

    /// <summary>网卡还在读取时，把与网卡相关的字段标成读取中，而不是显示「未指定」。</summary>
    private void ShowAdapterLoading()
    {
        MetricAdapter.Text = "正在读取…";
        MetricAdapter.Foreground = (Brush)FindResource("TextTertiaryBrush");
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


        ToggleText.Text = status.Active ? "关闭分流" : "开启分流";
        ToggleIcon.Data = (Geometry)FindResource(status.Active ? "IconStop" : "IconPlay");
        ToggleButton.Style = (Style)FindResource(status.Active ? "BtnSecondary" : "BtnPrimary");

        // 开启中时按钮是次按钮，图标要跟着换回深色
        ToggleIcon.Foreground = status.Active
            ? (Brush)FindResource("TextPrimaryBrush")
            : Brushes.White;

        // 状态球：开启时换成成功色底
        StatusOrb.Fill = status.Active
            ? (Brush)FindResource("OkSoftBrush")
            : (Brush)FindResource("LayerSubtleBrush");
        OrbIcon.Foreground = status.Active
            ? (Brush)FindResource("OkBrush")
            : (Brush)FindResource("TextTertiaryBrush");

        MetricRoutes.Text = status.Routes.Count.ToString();
        MetricRules.Text = status.EnabledRules.ToString();

        var names = status.Routes
            .Select(route => route.InterfaceIndex)
            .Distinct()
            .Select(index => adapters.FirstOrDefault(a => a.Index == index)?.Name ?? $"if#{index}")
            .ToList();

        MetricAdapter.Text = names.Count > 0 ? string.Join("、", names) : "未指定";
        // 读取完成后恢复主文字色，避免停在加载态的灰色
        MetricAdapter.Foreground = (Brush)FindResource("TextPrimaryBrush");

        // 明细路由表
        var rows = status.Routes.Select(route => new RouteRow(
            route.Prefix,
            adapters.FirstOrDefault(a => a.Index == route.InterfaceIndex)?.Name ?? $"if#{route.InterfaceIndex}",
            string.IsNullOrEmpty(route.NextHop) ? "On-link" : route.NextHop)).ToList();

        if (rows.Count == 0)
        {
            RoutesBox.Visibility = Visibility.Collapsed;
            RoutesEmptyBox.Visibility = Visibility.Visible;
        }
        else
        {
            RoutesList.ItemsSource = rows.Select(RenderRouteRow).ToList();
            RoutesBox.Visibility = Visibility.Visible;
            RoutesEmptyBox.Visibility = Visibility.Collapsed;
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

    /// <summary>明细路由的一行：三列等宽，底部一根细线。</summary>
    private FrameworkElement RenderRouteRow(RouteRow row)
    {
        var grid = new Grid { Height = 34 };

        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });

        // 分隔线要跨满所有列，否则只画在第一列下方
        var separator = new Border
        {
            BorderBrush = (Brush)FindResource("StrokeBrush"),
            BorderThickness = new Thickness(0, 0, 0, 1)
        };
        Grid.SetColumnSpan(separator, 3);
        grid.Children.Add(separator);

        AddCell(grid, 0, row.Prefix, 16);
        AddCell(grid, 1, row.AdapterName, 16);
        AddCell(grid, 2, row.NextHop, 16);

        return grid;
    }

    private void AddCell(Grid grid, int column, string text, double leftMargin)
    {
        var cell = new TextBlock
        {
            Text = text,
            FontSize = 14,
            Foreground = (Brush)FindResource("TextPrimaryBrush"),
            VerticalAlignment = VerticalAlignment.Center,
            TextTrimming = TextTrimming.CharacterEllipsis,
            Margin = new Thickness(column == 0 ? leftMargin : 0, 0, 12, 0)
        };

        Grid.SetColumn(cell, column);
        grid.Children.Add(cell);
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

    /// <summary>处理中的按钮：图标换成刷新 + 进行中文案。</summary>
    private async Task RunWithBusyAsync(Func<Task> action)
    {
        _busy = true;
        ToggleButton.IsEnabled = false;
        EmergencyButton.IsEnabled = false;

        var previousText = ToggleText.Text;
        var previousIcon = ToggleIcon.Data;

        ToggleText.Text = "处理中…";
        ToggleIcon.Data = (Geometry)FindResource("IconRefresh");

        try
        {
            await action();
        }
        finally
        {
            _busy = false;
            ToggleButton.IsEnabled = true;
            EmergencyButton.IsEnabled = true;
            ToggleText.Text = previousText;
            ToggleIcon.Data = previousIcon;
        }
    }

    private void ShowInfo(string title, string message, InfoBarSeverity severity)
    {
        _services.Store.AppendLog($"{title}：{message.Replace('\n', ' ')}");

        // 自定义弹窗：系统 MessageBox 是 Win32 老样式，和整体风格不搭
        MessageDialog.Show(
            title,
            message,
            severity switch
            {
                InfoBarSeverity.Error => MessageKind.Error,
                InfoBarSeverity.Warning => MessageKind.Warning,
                InfoBarSeverity.Success => MessageKind.Success,
                _ => MessageKind.Info
            });
    }

    private bool ShowConfirm(string title, string message)
    {
        return MessageDialog.Confirm(title, message, MessageKind.Warning, okText: "继续", cancelText: "取消");
    }

    /// <summary>
    /// 指标卡片排版检查：左栏标题与文字介绍（有逗号的按逗号换行），
    /// 右栏数值，数值靠右并垂直居中。
    /// </summary>
    public IReadOnlyList<string> ReportMetricLayout()
    {
        UpdateLayout();

        var lines = new List<string>
        {
            "指标卡片排版检查（左栏标题+介绍 / 右栏数值，数值靠右居中）",
            string.Empty
        };

        var cards = new (string Name, Border Card, TextBlock Desc, TextBlock Value)[]
        {
            ("生效路由", MetricRoutesCard, MetricRoutesDesc, MetricRoutes),
            ("启用规则", MetricRulesCard, MetricRulesDesc, MetricRules),
            ("目标网卡", MetricAdapterCard, MetricAdapterDesc, MetricAdapter)
        };

        var allOk = true;

        foreach (var (name, card, desc, value) in cards)
        {
            if (!card.IsVisible || card.ActualWidth <= 0)
            {
                lines.Add($"  {name}：未显示，跳过");
                continue;
            }

            var cardRect = card.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, card.ActualWidth, card.ActualHeight));
            var descRect = desc.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, desc.ActualWidth, desc.ActualHeight));
            var valueRect = value.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, value.ActualWidth, value.ActualHeight));

            // 介绍必须整块落在卡片内
            var insideOk = descRect.Left >= cardRect.Left + 8 - 0.5
                           && descRect.Right <= cardRect.Right - 8 + 0.5
                           && descRect.Top >= cardRect.Top - 0.5
                           && descRect.Bottom <= cardRect.Bottom + 0.5;

            // 介绍贴左栏内边距（卡片 padding 16）
            var leftAlignedOk = Math.Abs(descRect.Left - (cardRect.Left + 16)) <= 2;

            // 左右结构：介绍在数值左边，数值在卡片右半边
            var descOnLeftOk = descRect.Right <= valueRect.Left - 4 + 0.5;
            var valueOnRightOk = valueRect.Left >= cardRect.Left + cardRect.Width / 2 - 0.5;
            var valueInsideOk = valueRect.Right <= cardRect.Right - 8 + 0.5;

            // 数值垂直居中：数值中心与卡片中心相差不超过 2px
            var valueCenter = (valueRect.Top + valueRect.Bottom) / 2;
            var cardCenter = (cardRect.Top + cardRect.Bottom) / 2;
            var centeredOk = Math.Abs(valueCenter - cardCenter) <= 2;

            // 「实际写入系统的条目，一条规则可能展开成多条」必须按逗号换行成两行
            var commaWrapOk = desc != MetricRoutesDesc
                              || (desc.Text.Contains("，\n") && desc.ActualHeight >= 2 * 19 - 1);

            var cardOk = insideOk && leftAlignedOk && descOnLeftOk && valueOnRightOk
                         && valueInsideOk && centeredOk && commaWrapOk;
            allOk &= cardOk;

            lines.Add($"  {name}");
            lines.Add($"      卡片 左={cardRect.Left:F0} 右={cardRect.Right:F0} 中心={cardCenter:F1}");
            lines.Add($"      介绍 左={descRect.Left:F0} 右={descRect.Right:F0} 高={descRect.Height:F0}");
            lines.Add($"      数值 左={valueRect.Left:F0} 右={valueRect.Right:F0} 中心={valueCenter:F1}");
            lines.Add($"      不出卡片={(insideOk ? "是" : "否")}  介绍贴左={(leftAlignedOk ? "是" : "否")}"
                      + $"  介绍在左={(descOnLeftOk ? "是" : "否")}  数值靠右={(valueOnRightOk && valueInsideOk ? "是" : "否")}"
                      + $"  数值居中={(centeredOk ? "是" : "否")}  按逗号换行={(commaWrapOk ? "是" : "否")}"
                      + $"  判定={(cardOk ? "通过" : "不通过")}");
        }

        lines.Add(string.Empty);
        lines.Add($"整体判定：{(allOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add("说明：介绍按逗号换行、数值占据右栏并垂直居中；数值跑回左栏或介绍超卡片都视为不合格。");

        return lines;
    }

    /// <summary>明细路由表的行模型。</summary>
    public sealed record RouteRow(string Prefix, string AdapterName, string NextHop);
}







