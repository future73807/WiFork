// RulesPage.xaml.cs - 规则列表与网卡分区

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

public partial class RulesPage : UserControl
{
    private AppServices _services = null!;
    private MainWindow _window = null!;
    private List<RuleConfig> _rules = new();
    private List<AdapterInfo> _adapters = new();
    private bool _busy;

    public RulesPage()
    {
        InitializeComponent();
    }

    public void Attach(AppServices services, MainWindow window)
    {
        _services = services;
        _window = window;
    }

    public async Task RefreshAsync()
    {
        var config = _services.Store.LoadConfig();
        _rules = config.Rules.Select(rule => rule.Clone()).ToList();

        try
        {
            _adapters = (await _services.Split.ListAdaptersAsync()).ToList();
        }
        catch (BridgeException ex)
        {
            _services.Store.AppendLog($"读取网卡失败：{ex.Message}");
            _adapters = new List<AdapterInfo>();
        }

        Apply();
    }

    private void Apply()
    {
        CountText.Text = $"共 {_rules.Count} 条规则，启用 {_rules.Count(r => r.Enabled)} 条";

        if (_rules.Count == 0)
        {
            RulesList.Visibility = Visibility.Collapsed;
            RulesEmpty.Visibility = Visibility.Visible;
            RulesEmpty.Text = "还没有规则\n点「新增规则」，填要访问的地址，再选它该走哪张网卡。其余流量不受影响。";
        }
        else
        {
            RulesList.ItemsSource = _rules.Select(RenderRuleRow).ToList();
            RulesList.Visibility = Visibility.Visible;
            RulesEmpty.Visibility = Visibility.Collapsed;
        }

        // 网卡分两组：物理直接展示，虚拟折叠
        var usedIndexes = _rules.Select(rule => rule.AdapterIndex).ToHashSet();

        var physical = _adapters.Where(a => a.IsPhysical).ToList();
        var virtualAdapters = _adapters.Where(a => !a.IsPhysical).ToList();

        PhysicalList.ItemsSource = physical.Select(a => RenderAdapterCard(a, usedIndexes)).ToList();

        PhysicalList.Visibility = physical.Count > 0 ? Visibility.Visible : Visibility.Collapsed;

        VirtualExpander.Header = $"虚拟 / 系统网卡（{virtualAdapters.Count} 张）";
        VirtualExpander.IsEnabled = virtualAdapters.Count > 0;
        VirtualList.ItemsSource = virtualAdapters.Select(a => RenderAdapterCard(a, usedIndexes)).ToList();

        _window.SetSubtitle($"共 {_rules.Count} 条规则，启用 {_rules.Count(r => r.Enabled)} 条");
    }

    /// <summary>一行规则：目标与网卡，右侧按钮组，启用开关在最右。</summary>
    private FrameworkElement RenderRuleRow(RuleConfig rule)
    {
        var outer = new Border
        {
            Background = (Brush)Application.Current.Resources["ControlFillColorDefaultBrush"],
            BorderBrush = (Brush)Application.Current.Resources["ControlStrokeColorDefaultBrush"],
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(8),
            Padding = new Thickness(18, 12, 16, 12),
            Margin = new Thickness(0, 0, 0, 8),
            Opacity = rule.Enabled ? 1 : 0.6
        };

        var grid = new Grid();
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

        // 左：名称 + 目标 chips + 备注
        var left = new StackPanel();

        left.Children.Add(new TextBlock
        {
            Text = rule.Name,
            FontWeight = FontWeights.SemiBold
        });

        var chips = new WrapPanel { Margin = new Thickness(0, 4, 0, 0) };
        foreach (var target in rule.Targets)
        {
            chips.Children.Add(new Border
            {
                Background = rule.Type == "domain"
                    ? (Brush)Application.Current.Resources["ControlFillColorSecondaryBrush"]
                    : (Brush)Application.Current.Resources["AccentFillColorDefaultBrush"],
                CornerRadius = new CornerRadius(999),
                Padding = new Thickness(8, 1, 8, 1),
                Margin = new Thickness(0, 0, 6, 0),
                Child = new TextBlock
                {
                    Text = target,
                    FontSize = 12,
                    Foreground = rule.Type == "domain"
                        ? (Brush)Application.Current.Resources["TextFillColorPrimaryBrush"]
                        : Brushes.White
                }
            });
        }
        left.Children.Add(chips);

        if (!string.IsNullOrWhiteSpace(rule.Note))
        {
            left.Children.Add(new TextBlock
            {
                Text = rule.Note,
                FontSize = 12,
                Foreground = (Brush)Application.Current.Resources["TextFillColorTertiaryBrush"],
                Margin = new Thickness(0, 4, 0, 0),
                TextWrapping = TextWrapping.Wrap
            });
        }

        // 网卡名与下一跳
        var adapter = _adapters.FirstOrDefault(a => a.Index == rule.AdapterIndex);
        var adapterName = adapter?.Name ?? (string.IsNullOrEmpty(rule.AdapterName) ? "未指定" : rule.AdapterName);
        var nextHop = !string.IsNullOrWhiteSpace(rule.NextHop)
            ? rule.NextHop
            : adapter?.Gateways.FirstOrDefault() ?? "无网关";

        left.Children.Add(new TextBlock
        {
            Text = $"{adapterName}　下一跳 {nextHop}",
            FontSize = 12,
            Foreground = (Brush)Application.Current.Resources["TextFillColorTertiaryBrush"],
            Margin = new Thickness(0, 6, 0, 0)
        });

        Grid.SetColumn(left, 0);
        grid.Children.Add(left);

        // 右：编辑 / 删除 / 开关
        var tools = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            VerticalAlignment = VerticalAlignment.Center,
            Margin = new Thickness(10, 0, 0, 0)
        };

        var editButton = new UiButton
        {
            Content = "编辑",
            Icon = new UiSymbolIcon { Symbol = SymbolRegular.Edit24 },
            Appearance = ControlAppearance.Secondary,
            Margin = new Thickness(0, 0, 6, 0)
        };
        editButton.Click += (_, _) => OpenRuleDialog(rule);

        var deleteButton = new UiButton
        {
            Content = "删除",
            Icon = new UiSymbolIcon { Symbol = SymbolRegular.Delete24 },
            Appearance = ControlAppearance.Secondary,
            Margin = new Thickness(0, 0, 10, 0)
        };
        deleteButton.Click += async (_, _) => await DeleteRuleAsync(rule);

        var toggle = new UiToggleSwitch
        {
            IsChecked = rule.Enabled,
            VerticalAlignment = VerticalAlignment.Center
        };
        toggle.Click += async (_, _) => await ToggleRuleAsync(rule, toggle.IsChecked == true);

        tools.Children.Add(editButton);
        tools.Children.Add(deleteButton);
        tools.Children.Add(toggle);

        Grid.SetColumn(tools, 1);
        grid.Children.Add(tools);

        outer.Child = grid;
        return outer;
    }

    /// <summary>一张网卡卡片：图标 + 名称 + 描述，右上角新建入口，下面是状态与参数。</summary>
    private FrameworkElement RenderAdapterCard(AdapterInfo adapter, HashSet<int> usedIndexes)
    {
        var isUsed = usedIndexes.Contains(adapter.Index);

        var outer = new Border
        {
            Background = (Brush)Application.Current.Resources["ControlFillColorDefaultBrush"],
            BorderBrush = (Brush)Application.Current.Resources["ControlStrokeColorDefaultBrush"],
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(8),
            Padding = new Thickness(16, 14, 16, 14),
            Margin = new Thickness(0, 0, 0, 8)
        };

        var stack = new StackPanel();

        // 标题行：图标 + 名称 + 右上角按钮
        var head = new Grid();
        head.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        head.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

        var nameRow = new StackPanel { Orientation = Orientation.Horizontal };

        nameRow.Children.Add(new UiSymbolIcon
        {
            Symbol = adapter.Kind switch
            {
                "wired" => SymbolRegular.PlugConnected24,
                "wireless" => SymbolRegular.Wifi124,
                "bluetooth" => SymbolRegular.Bluetooth24,
                _ => SymbolRegular.Globe24
            },
            FontSize = 18,
            VerticalAlignment = VerticalAlignment.Center
        });

        var titleBox = new StackPanel { Margin = new Thickness(10, 0, 0, 0) };
        titleBox.Children.Add(new TextBlock { Text = adapter.Name, FontWeight = FontWeights.SemiBold });
        titleBox.Children.Add(new TextBlock
        {
            Text = string.IsNullOrWhiteSpace(adapter.Description) ? "无描述" : adapter.Description,
            FontSize = 12,
            Foreground = (Brush)Application.Current.Resources["TextFillColorTertiaryBrush"],
            TextTrimming = TextTrimming.CharacterEllipsis
        });
        nameRow.Children.Add(titleBox);

        Grid.SetColumn(nameRow, 0);
        head.Children.Add(nameRow);

        if (adapter.Usable)
        {
            var useButton = new UiButton
            {
                Content = "用它新建规则",
                Icon = new UiSymbolIcon { Symbol = SymbolRegular.Add24 },
                Appearance = ControlAppearance.Secondary,
                VerticalAlignment = VerticalAlignment.Top
            };
            useButton.Click += (_, _) => OpenRuleDialog(null, adapter);

            Grid.SetColumn(useButton, 1);
            head.Children.Add(useButton);
        }

        stack.Children.Add(head);

        // 状态标签
        var tags = new WrapPanel { Margin = new Thickness(0, 10, 0, 0) };
        tags.Children.Add(MakeTag(adapter.IsUp ? "已连接" : adapter.Status, adapter.IsUp ? "#0E700E" : "#8A8A8A", adapter.IsUp));
        tags.Children.Add(MakeTag(adapter.KindLabel, "#5C5C5C", false));
        if (isUsed)
        {
            tags.Children.Add(MakeTag("规则在用", "#0F6CBD", true));
        }
        stack.Children.Add(tags);

        // 参数：IPv4 / 网关 / 速度 / 索引
        var stats = new Grid { Margin = new Thickness(0, 10, 0, 0) };
        stats.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        stats.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });

        var ipv4 = new TextBlock
        {
            FontSize = 12,
            Foreground = (Brush)Application.Current.Resources["TextFillColorSecondaryBrush"],
            Text = $"IPv4 {(adapter.Ipv4.Count > 0 ? string.Join(", ", adapter.Ipv4) : "未分配")}"
        };
        var gateway = new TextBlock
        {
            FontSize = 12,
            Foreground = (Brush)Application.Current.Resources["TextFillColorSecondaryBrush"],
            Text = $"网关 {(adapter.Gateways.Count > 0 ? string.Join(", ", adapter.Gateways) : "无")}"
        };
        var speed = new TextBlock
        {
            FontSize = 12,
            Foreground = (Brush)Application.Current.Resources["TextFillColorSecondaryBrush"],
            Text = $"速度 {(string.IsNullOrWhiteSpace(adapter.Speed) ? "—" : adapter.Speed)}"
        };
        var indexText = new TextBlock
        {
            FontSize = 12,
            Foreground = (Brush)Application.Current.Resources["TextFillColorSecondaryBrush"],
            Text = $"索引 {adapter.Index}"
        };

        Grid.SetColumn(ipv4, 0);
        Grid.SetRow(ipv4, 0);
        stats.Children.Add(ipv4);
        Grid.SetColumn(gateway, 1);
        stats.Children.Add(gateway);

        var stats2 = new Grid { Margin = new Thickness(0, 4, 0, 0) };
        stats2.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        stats2.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        Grid.SetColumn(speed, 0);
        stats2.Children.Add(speed);
        Grid.SetColumn(indexText, 1);
        stats2.Children.Add(indexText);

        stack.Children.Add(stats);
        stack.Children.Add(stats2);

        outer.Child = stack;
        return outer;
    }

    private static FrameworkElement MakeTag(string text, string color, bool filled)
    {
        var brush = (Color)ColorConverter.ConvertFromString(color);
        return new Border
        {
            Background = new SolidColorBrush(filled ? Color.FromArgb(30, brush.R, brush.G, brush.B) : Colors.Transparent),
            BorderBrush = filled ? Brushes.Transparent : new SolidColorBrush(Color.FromArgb(40, brush.R, brush.G, brush.B)),
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(999),
            Padding = new Thickness(8, 1, 8, 1),
            Margin = new Thickness(0, 0, 6, 0),
            Child = new TextBlock
            {
                Text = text,
                FontSize = 12,
                Foreground = new SolidColorBrush(brush)
            }
        };
    }

    private async Task ToggleRuleAsync(RuleConfig rule, bool next)
    {
        if (_busy)
        {
            return;
        }

        _busy = true;
        var target = _rules.FirstOrDefault(item => item.Id == rule.Id);
        var previous = target?.Enabled ?? false;

        try
        {
            if (target is not null)
            {
                target.Enabled = next;
            }

            await PersistAsync();
            await RefreshAsync();
        }
        catch (Exception ex)
        {
            if (target is not null)
            {
                target.Enabled = previous;
            }
            ShowMessage("保存失败", ex.Message, MessageBoxImage.Error);
        }
        finally
        {
            _busy = false;
        }
    }

    private async Task DeleteRuleAsync(RuleConfig rule)
    {
        var confirmed = MessageBox.Show(
            $"确定删除「{rule.Name}」吗？\n\n如果分流正在运行，受影响的流量在下次开启前不会改变。",
            "删除规则", MessageBoxButton.OKCancel, MessageBoxImage.Warning) == MessageBoxResult.OK;

        if (!confirmed)
        {
            return;
        }

        _rules.RemoveAll(item => item.Id == rule.Id);

        try
        {
            await PersistAsync();
            await RefreshAsync();
        }
        catch (Exception ex)
        {
            ShowMessage("删除失败", ex.Message, MessageBoxImage.Error);
        }
    }

    private async Task PersistAsync()
    {
        var config = _services.Store.LoadConfig();
        config.Rules = _rules.Select(rule => rule.Clone()).ToList();
        _services.Store.SaveConfig(config);
        _services.Store.AppendLog($"保存配置：{config.Rules.Count} 条规则");
        await Task.CompletedTask;
    }

    private void OnAdd(object sender, RoutedEventArgs e) => OpenRuleDialog(null);

    /// <summary>新增或编辑规则：打开表单弹窗，保存后写回配置。</summary>
    public void OpenRuleDialog(RuleConfig? existing, AdapterInfo? presetAdapter = null)
    {
        var dialog = new RuleDialog(_services, _adapters, existing, presetAdapter)
        {
            Owner = _window
        };

        if (dialog.ShowDialog() != true || dialog.Result is null)
        {
            return;
        }

        var rule = dialog.Result;

        if (existing is null)
        {
            rule.Id = $"rule-{DateTime.UtcNow.Ticks:x}-{Random.Shared.Next(100000, 999999):x}";
            _rules.Add(rule);
        }
        else
        {
            var index = _rules.FindIndex(item => item.Id == existing.Id);
            rule.Id = existing.Id;
            if (index >= 0)
            {
                _rules[index] = rule;
            }
        }

        _ = SaveAndRefreshAsync(existing is null);
    }

    private async Task SaveAndRefreshAsync(bool isNew)
    {
        try
        {
            await PersistAsync();
            await RefreshAsync();
            _services.Store.AppendLog(isNew ? "规则已新增" : "规则已更新");
        }
        catch (Exception ex)
        {
            ShowMessage("保存失败", ex.Message, MessageBoxImage.Error);
        }
    }

    private void ShowMessage(string title, string message, MessageBoxImage icon)
    {
        MessageBox.Show(message, title, MessageBoxButton.OK, icon);
    }
}







