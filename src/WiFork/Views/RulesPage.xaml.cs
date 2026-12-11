// RulesPage.xaml.cs - 规则列表与网卡分区

using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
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

        // 网卡卡片按行宽均分，等价于旧版 grid-template-columns: repeat(auto-fill, minmax(280px, 1fr))
        SizeChanged += (_, _) => ApplyAdapterWidths();
    }

    /// <summary>最小 280，列间距 10，按可用宽度算每行几张、每张多宽。</summary>
    private void ApplyAdapterWidths()
    {
        // 用页面宽度算：WrapPanel 的 ActualWidth 是内容宽，会自我收缩，不能用
        var available = ActualWidth;
        if (available <= 0)
        {
            return;
        }

        const double minimum = 280;
        const double gap = 10;

        var columns = (int)Math.Floor((available + gap) / (minimum + gap));
        columns = Math.Max(1, columns);

        // 列间距 10 只在卡片之间留，行尾那张不留，右边才和页面对齐
        var width = Math.Floor((available - gap * (columns - 1)) / columns);

        foreach (var list in new[] { PhysicalList, VirtualList })
        {
            var index = 0;
            foreach (var item in list.Items)
            {
                if (item is FrameworkElement element)
                {
                    element.Width = width;

                    // WrapPanel 自己不产生间距，间距必须写在卡片外边距上
                    var isRowEnd = (index % columns) == columns - 1;
                    element.Margin = new Thickness(0, 0, isRowEnd ? 0 : gap, 10);
                }

                index++;
            }
        }
    }

    /// <summary>展开虚拟网卡分组，供截图核对列间距。</summary>
    public void ExpandVirtual()
    {
        VirtualHeader.Tag = "open";
        VirtualList.Visibility = Visibility.Visible;
        VirtualChevronRotate.Angle = 0;
        UpdateLayout();
    }

    /// <summary>
    /// 规则行左栏排版检查：名称与目标必须在同一行，备注在下面，三者整体垂直居中。
    /// </summary>
    public IReadOnlyList<string> ReportRuleRowLayout()
    {
        UpdateLayout();

        var lines = new List<string>
        {
            "规则行左栏排版检查（名称+目标同一行，备注在下，整体垂直居中）",
            string.Empty
        };

        var rows = new List<FrameworkElement>();
        foreach (var item in RulesList.Items)
        {
            if (item is FrameworkElement element && element.IsVisible)
            {
                rows.Add(element);
            }
        }

        if (rows.Count == 0)
        {
            lines.Add("  当前没有规则行，跳过");
            lines.Add(string.Empty);
            lines.Add("整体判定：通过");
            return lines;
        }

        var allOk = true;

        for (var index = 0; index < rows.Count; index++)
        {
            var row = rows[index];
            var rowRect = row.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, row.ActualWidth, row.ActualHeight));

            var name = FindByName<TextBlock>(row, "RuleName");
            var note = FindByName<TextBlock>(row, "RuleNote");
            var headLine = FindByName<WrapPanel>(row, "RuleHeadLine");

            if (name is null || headLine is null)
            {
                lines.Add($"  第 {index + 1} 行：找不到名称或首行容器，跳过");
                continue;
            }

            var nameRect = name.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, name.ActualWidth, name.ActualHeight));
            var headRect = headLine.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, headLine.ActualWidth, headLine.ActualHeight));

            // 第一个标签（目标）必须和名称在同一行：垂直中心对齐
            var tag = headLine.Children.OfType<Border>().FirstOrDefault();
            var sameLine = true;
            var tagInfo = "无目标标签";

            if (tag is not null)
            {
                var tagRect = tag.TransformToAncestor(this)
                    .TransformBounds(new Rect(0, 0, tag.ActualWidth, tag.ActualHeight));

                var centerDiff = Math.Abs((nameRect.Top + nameRect.Height / 2) - (tagRect.Top + tagRect.Height / 2));
                sameLine = centerDiff <= 1;

                tagInfo = $"目标左={tagRect.Left:F0} 中心={tagRect.Top + tagRect.Height / 2:F1}"
                          + $"  与名称中心差={centerDiff:F1}";
            }

            lines.Add($"  第 {index + 1} 行「{name.Text}」");
            lines.Add($"      名称 左={nameRect.Left:F0} 上={nameRect.Top:F0} 中心={(nameRect.Top + nameRect.Height / 2):F1}");
            lines.Add($"      {tagInfo}  判定={(sameLine ? "同一行" : "不在同一行")}");

            var noteOk = true;
            if (note is not null)
            {
                var noteRect = note.TransformToAncestor(this)
                    .TransformBounds(new Rect(0, 0, note.ActualWidth, note.ActualHeight));

                // 备注必须在首行下面：顶边不低于首行底边
                noteOk = noteRect.Top >= headRect.Bottom - 0.5;
                lines.Add($"      备注 上={noteRect.Top:F1}  首行底={headRect.Bottom:F1}  判定={(noteOk ? "在下一行" : "压到首行了")}");
            }
            else
            {
                lines.Add("      备注：本行没有备注，跳过");
            }

            // 左栏整体垂直居中：首行顶到底边的中点，与卡片内区中点相差不超过 2px
            var contentTop = headRect.Top;
            var contentBottom = note is not null
                ? note.TransformToAncestor(this)
                    .TransformBounds(new Rect(0, 0, note.ActualWidth, note.ActualHeight)).Bottom
                : headRect.Bottom;

            var contentCenter = (contentTop + contentBottom) / 2;
            var cardCenter = (rowRect.Top + rowRect.Bottom) / 2;
            var centerDiff2 = Math.Abs(contentCenter - cardCenter);
            var centerOk = centerDiff2 <= 2;

            lines.Add($"      左栏中心={contentCenter:F1}  卡片中心={cardCenter:F1}  差={centerDiff2:F1}  判定={(centerOk ? "居中" : "未居中")}");

            allOk &= sameLine && noteOk && centerOk;
        }

        lines.Add(string.Empty);
        lines.Add($"整体判定：{(allOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add("说明：名称与目标中心差 ≤1px 才算同一行；左栏中心与卡片中心差 ≤2px 才算垂直居中。");

        return lines;
    }

    /// <summary>在子树里按名字找控件。</summary>
    private static T? FindByName<T>(DependencyObject root, string name) where T : FrameworkElement
    {
        if (root is T match && match.Name == name)
        {
            return match;
        }

        var count = VisualTreeHelper.GetChildrenCount(root);
        for (var i = 0; i < count; i++)
        {
            var found = FindByName<T>(VisualTreeHelper.GetChild(root, i), name);
            if (found is not null)
            {
                return found;
            }
        }

        return null;
    }

    /// <summary>
    /// 网卡卡片列间距检查：同一行相邻卡片之间必须留出间隙，
    /// 不能贴在一起（贴在一起看着就是一大块，分不清是几张卡）。
    /// </summary>
    public IReadOnlyList<string> ReportCardGaps()
    {
        UpdateLayout();

        var lines = new List<string>
        {
            "网卡卡片列间距检查（同一行相邻卡片之间必须留间隙）",
            string.Empty
        };

        var allOk = true;

        foreach (var (name, list) in new (string, ItemsControl)[]
                 {
                     ("物理网卡", PhysicalList),
                     ("虚拟网卡", VirtualList)
                 })
        {
            var boxes = new List<Rect>();

            foreach (var item in list.Items)
            {
                if (item is not FrameworkElement element || !element.IsVisible || element.ActualWidth <= 0)
                {
                    continue;
                }

                boxes.Add(element.TransformToAncestor(this)
                    .TransformBounds(new Rect(0, 0, element.ActualWidth, element.ActualHeight)));
            }

            if (boxes.Count == 0)
            {
                lines.Add($"  {name}：无卡片，跳过");
                continue;
            }

            // 按行分组：同一行的顶边一致（容差 1px）
            var rows = boxes
                .GroupBy(box => Math.Round(box.Top, 0))
                .OrderBy(group => group.Key)
                .ToList();

            var gaps = new List<double>();

            foreach (var row in rows)
            {
                var ordered = row.OrderBy(box => box.Left).ToList();
                for (var i = 1; i < ordered.Count; i++)
                {
                    gaps.Add(ordered[i].Left - ordered[i - 1].Right);
                }
            }

            if (gaps.Count == 0)
            {
                lines.Add($"  {name}：{boxes.Count} 张卡片，每行只 1 张，无相邻卡片可比");
                continue;
            }

            var min = gaps.Min();
            var max = gaps.Max();
            var ok = min >= 8 && max <= 12;
            allOk &= ok;

            lines.Add($"  {name}：{boxes.Count} 张卡片，{rows.Count} 行，相邻间距 {min:F0}~{max:F0}px  判定={(ok ? "通过" : "不通过（应为 8~12px）")}");

            // 最后一张卡片的右边缘要贴住页面右缘，不能留出多一列的空隙
            var lastRight = boxes.Max(box => box.Right);
            var pageRight = ActualWidth;
            var edgeOk = Math.Abs(lastRight - pageRight) <= 12;
            allOk &= edgeOk;
            lines.Add($"      最右卡片右缘={lastRight:F0}  页面右缘={pageRight:F0}  判定={(edgeOk ? "通过" : "不通过（右侧多出空隙）")}");
        }

        lines.Add(string.Empty);
        lines.Add($"整体判定：{(allOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add("说明：间距为 0 表示卡片贴在一起，视觉上会连成一片，分不清有几张卡。");

        return lines;
    }

    public void Attach(AppServices services, MainWindow window)
    {
        _services = services;
        _window = window;
    }

    /// <summary>
    /// 刷新规则与网卡。
    /// 分两段：先用已有缓存立即渲染（切页不再空白），再异步补齐网卡。
    /// 之前每次都等 PowerShell 读完网卡才渲染，所以每次打开都会闪一下空白。
    /// </summary>
    public async Task RefreshAsync()
    {
        var config = _services.Store.LoadConfig();
        _rules = config.Rules.Select(rule => rule.Clone()).ToList();

        // 第一段：有缓存就立即渲染，用户马上看到内容
        var cached = _services.Split.CachedAdapters;
        if (cached is not null)
        {
            _adapters = cached.ToList();
            Apply();
        }
        else
        {
            // 完全没有缓存：先给一个明确的加载提示，而不是一片空白
            ShowLoading();
        }

        // 第二段：补齐网卡。缓存新鲜就直接返回，不重复起 PowerShell
        try
        {
            _adapters = (await _services.Split.ListAdaptersAsync()).ToList();
            Apply();
        }
        catch (BridgeException ex)
        {
            _services.Store.AppendLog($"读取网卡失败：{ex.Message}");

            // 读失败时保留上一份缓存，不要清空界面
            if (cached is null)
            {
                _adapters = new List<AdapterInfo>();
                Apply();
            }
        }
    }

    /// <summary>首次尚无缓存时的占位：告诉用户正在读，而不是空白。</summary>
    private void ShowLoading()
    {
        CountText.Text = "正在读取网卡…";

        RulesList.Visibility = Visibility.Collapsed;
        RulesEmpty.Visibility = Visibility.Visible;
        RulesEmptyTitle.Text = "正在读取网卡…";
        RulesEmptyDesc.Text = "首次打开需要读取本机网卡列表，读完会自动刷新。";

        PhysicalGroup.Visibility = Visibility.Collapsed;
        VirtualGroup.Visibility = Visibility.Collapsed;
    }

    private void Apply()
    {
        CountText.Text = $"共 {_rules.Count} 条规则，启用 {_rules.Count(r => r.Enabled)} 条";

        if (_rules.Count == 0)
        {
            RulesList.Visibility = Visibility.Collapsed;
            RulesEmpty.Visibility = Visibility.Visible;
            RulesEmptyTitle.Text = "还没有规则";
            RulesEmptyDesc.Text = "点「新增规则」，填要访问的地址，再选它该走哪张网卡。其余流量不受影响。";
        }
        else
        {
            RulesList.ItemsSource = _rules.Select(RenderRuleRow).ToList();
            RulesList.Visibility = Visibility.Visible;
            RulesEmpty.Visibility = Visibility.Collapsed;
        }

        // 网卡分两组：物理直接展示，虚拟默认折叠
        var usedIndexes = _rules.Select(rule => rule.AdapterIndex).ToHashSet();

        var physical = _adapters.Where(a => a.IsPhysical).ToList();
        var virtualAdapters = _adapters.Where(a => !a.IsPhysical).ToList();

        PhysicalList.ItemsSource = physical.Select(a => RenderAdapterCard(a, usedIndexes)).ToList();
        PhysicalCount.Text = $"({physical.Count} 张)";
        PhysicalGroup.Visibility = physical.Count > 0 ? Visibility.Visible : Visibility.Collapsed;

        VirtualList.ItemsSource = virtualAdapters.Select(a => RenderAdapterCard(a, usedIndexes)).ToList();
        VirtualCount.Text = $"({virtualAdapters.Count} 张)";
        VirtualGroup.Visibility = virtualAdapters.Count > 0 ? Visibility.Visible : Visibility.Collapsed;

        _window.SetSubtitle($"共 {_rules.Count} 条规则，启用 {_rules.Count(r => r.Enabled)} 条");

        ApplyAdapterWidths();
    }

    /// <summary>折叠 / 展开物理网卡分组。</summary>
    private void OnTogglePhysical(object sender, RoutedEventArgs e)
    {
        var open = (PhysicalHeader.Tag as string) != "open";
        PhysicalHeader.Tag = open ? "open" : "closed";
        PhysicalList.Visibility = open ? Visibility.Visible : Visibility.Collapsed;
        PhysicalChevron.RenderTransform = new RotateTransform(open ? 0 : -90);
        PhysicalChevron.RenderTransformOrigin = new Point(0.5, 0.5);
    }

    /// <summary>折叠 / 展开虚拟网卡分组。</summary>
    private void OnToggleVirtual(object sender, RoutedEventArgs e)
    {
        var open = (VirtualHeader.Tag as string) != "open";
        VirtualHeader.Tag = open ? "open" : "closed";
        VirtualList.Visibility = open ? Visibility.Visible : Visibility.Collapsed;
        VirtualChevronRotate.Angle = open ? 0 : -90;
    }

    /// <summary>一行规则：目标与网卡，右侧按钮组，启用开关在最右。</summary>
    private FrameworkElement RenderRuleRow(RuleConfig rule)
    {
        var outer = new Border
        {
            Background = (Brush)FindResource("LayerBrush"),
            BorderBrush = (Brush)FindResource("StrokeBrush"),
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(8),
            Padding = new Thickness(18, 12, 16, 12),
            Margin = new Thickness(0, 0, 0, 8),
            Effect = (System.Windows.Media.Effects.Effect)FindResource("CardShadow"),
            Opacity = rule.Enabled ? 1 : 0.6
        };

        // 目标 / 网卡 / 操作 三栏，开关在最右
        var grid = new Grid();
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star), MinWidth = 150, MaxWidth = 190 });
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

        // 左：名称 + 目标 chips 排在同一行，备注另起一行，整体垂直居中
        var left = new StackPanel { VerticalAlignment = VerticalAlignment.Center };

        // 名称与目标同一行：目标多时在行内自动换行，不会把名称挤没
        var headLine = new WrapPanel { Name = "RuleHeadLine" };
        headLine.Children.Add(new TextBlock
        {
            Name = "RuleName",
            Text = rule.Name,
            FontSize = 14,
            FontWeight = FontWeights.SemiBold,
            Foreground = (Brush)FindResource("TextPrimaryBrush"),
            TextTrimming = TextTrimming.CharacterEllipsis,
            Margin = new Thickness(0, 0, 8, 0),
            VerticalAlignment = VerticalAlignment.Center
        });

        foreach (var target in rule.Targets)
        {
            headLine.Children.Add(MakeTag(target, rule.Type == "domain" ? "default" : "accent"));
        }

        left.Children.Add(headLine);

        if (!string.IsNullOrWhiteSpace(rule.Note))
        {
            left.Children.Add(new TextBlock
            {
                Name = "RuleNote",
                Text = rule.Note,
                FontSize = 12,
                Foreground = (Brush)FindResource("TextTertiaryBrush"),
                Margin = new Thickness(0, 4, 0, 0),
                TextWrapping = TextWrapping.Wrap
            });
        }

        Grid.SetColumn(left, 0);
        grid.Children.Add(left);

        // 中：网卡名与下一跳
        var adapter = _adapters.FirstOrDefault(a => a.Index == rule.AdapterIndex);
        var adapterName = adapter?.Name ?? (string.IsNullOrEmpty(rule.AdapterName) ? "未指定" : rule.AdapterName);
        var nextHop = !string.IsNullOrWhiteSpace(rule.NextHop)
            ? rule.NextHop
            : adapter?.Gateways.FirstOrDefault() ?? "无网关";

        var middle = new StackPanel { VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(16, 0, 16, 0) };
        middle.Children.Add(new TextBlock
        {
            Text = adapterName,
            FontSize = 12,
            Foreground = (Brush)FindResource("TextSecondaryBrush"),
            TextTrimming = TextTrimming.CharacterEllipsis
        });
        middle.Children.Add(new TextBlock
        {
            Text = $"下一跳 {nextHop}",
            FontSize = 12,
            Foreground = (Brush)FindResource("TextTertiaryBrush"),
            Margin = new Thickness(0, 2, 0, 0),
            TextTrimming = TextTrimming.CharacterEllipsis
        });

        Grid.SetColumn(middle, 1);
        grid.Children.Add(middle);

        // 右：编辑 / 删除 / 开关
        var tools = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            VerticalAlignment = VerticalAlignment.Center
        };

        var editButton = new Button
        {
            Style = (Style)FindResource("BtnSecondary"),
            Margin = new Thickness(0, 0, 6, 0),
            Content = BuildIconText("IconEdit", "编辑")
        };
        editButton.Click += (_, _) => OpenRuleDialog(rule);

        var deleteButton = new Button
        {
            Style = (Style)FindResource("BtnSecondary"),
            Margin = new Thickness(0, 0, 10, 0),
            Content = BuildIconText("IconDelete", "删除")
        };
        deleteButton.Click += async (_, _) => await DeleteRuleAsync(rule);

        var toggle = new Controls.Toggle
        {
            IsOn = rule.Enabled,
            VerticalAlignment = VerticalAlignment.Center,
            Margin = new Thickness(10, 0, 0, 0)
        };
        toggle.Click += async (_, _) => await ToggleRuleAsync(rule, toggle.IsOn);

        tools.Children.Add(editButton);
        tools.Children.Add(deleteButton);
        tools.Children.Add(toggle);

        Grid.SetColumn(tools, 2);
        grid.Children.Add(tools);

        outer.Child = grid;
        return outer;
    }

    /// <summary>一张网卡卡片：左边缘强调条 + 图标 + 名称 + 右上角新建入口，下面状态与参数。</summary>
    private FrameworkElement RenderAdapterCard(AdapterInfo adapter, HashSet<int> usedIndexes)
    {
        var isUsed = usedIndexes.Contains(adapter.Index);

        var grid = new Grid { MinWidth = 280 };

        var outer = new Border
        {
            Background = (Brush)FindResource("LayerBrush"),
            BorderBrush = (Brush)FindResource("StrokeBrush"),
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(8),
            Padding = new Thickness(0),
            Margin = new Thickness(0, 0, 0, 10),
            Effect = (System.Windows.Media.Effects.Effect)FindResource("CardShadow")
        };

        // 卡片内部再包一层：左边缘 3px 强调条压在卡片内侧
        var inner = new Grid();

        var stripe = new Border
        {
            Width = 3,
            HorizontalAlignment = HorizontalAlignment.Left,
            Background = isUsed
                ? (Brush)FindResource("AccentBrush")
                : adapter.IsUp
                    ? (Brush)FindResource("OkBrush")
                    : Brushes.Transparent
        };
        inner.Children.Add(stripe);

        var stack = new StackPanel { Margin = new Thickness(16, 14, 16, 14) };

        // 标题行：图标块 + 名称 + 右上角按钮。
        // 用 Grid 的星列约束文字宽度，名称和描述才能正常截断，不会顶到按钮下面
        var head = new Grid();
        head.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        head.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });

        var nameRow = new Grid { VerticalAlignment = VerticalAlignment.Center };
        nameRow.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        nameRow.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });

        var iconBox = new Border
        {
            Width = 30,
            Height = 30,
            CornerRadius = new CornerRadius(6),
            Background = (Brush)FindResource("LayerSubtleBrush"),
            VerticalAlignment = VerticalAlignment.Center
        };
        iconBox.Child = new Controls.Icon
        {
            Data = (Geometry)FindResource(adapter.Kind switch
            {
                "wired" => "IconPlug",
                "wireless" => "IconWifi",
                _ => "IconGlobe"
            }),
            Size = 17,
            Foreground = (Brush)FindResource("TextSecondaryBrush"),
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center
        };
        Grid.SetColumn(iconBox, 0);
        nameRow.Children.Add(iconBox);

        var titleBox = new StackPanel { Margin = new Thickness(10, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center };
        titleBox.Children.Add(new TextBlock
        {
            Text = adapter.Name,
            FontSize = 14,
            FontWeight = FontWeights.SemiBold,
            Foreground = (Brush)FindResource("TextPrimaryBrush"),
            TextTrimming = TextTrimming.CharacterEllipsis
        });
        Grid.SetColumn(titleBox, 1);
        nameRow.Children.Add(titleBox);

        Grid.SetColumn(nameRow, 0);
        head.Children.Add(nameRow);

        if (adapter.Usable)
        {
            var useButton = new Button
            {
                Style = (Style)FindResource("BtnSecondary"),
                VerticalAlignment = VerticalAlignment.Top,
                Margin = new Thickness(8, 0, 0, 0),
                Content = BuildIconText("IconAdd", "用它新建规则")
            };
            useButton.Click += (_, _) => OpenRuleDialog(null, adapter);

            Grid.SetColumn(useButton, 1);
            head.Children.Add(useButton);
        }

        stack.Children.Add(head);

        // 描述单独占一行：网卡型号很长，挤在标题行里会被按钮压成省略号
        stack.Children.Add(new TextBlock
        {
            Text = string.IsNullOrWhiteSpace(adapter.Description) ? "无描述" : adapter.Description,
            FontSize = 12,
            LineHeight = 19,
            Foreground = (Brush)FindResource("TextTertiaryBrush"),
            TextWrapping = TextWrapping.Wrap,
            Margin = new Thickness(0, 4, 0, 0)
        });

        // 状态标签
        var tags = new WrapPanel { Margin = new Thickness(0, 8, 0, 0) };
        tags.Children.Add(MakeTag(
            adapter.IsUp ? "已连接" : adapter.Status,
            adapter.IsUp ? "ok" : "default"));
        tags.Children.Add(MakeTag(adapter.KindLabel, "default"));
        if (isUsed)
        {
            tags.Children.Add(MakeTag("规则在用", "accent"));
        }
        stack.Children.Add(tags);

        // 参数：两列，IPv4 / 网关，速度 / 索引
        var stats = new Grid { Margin = new Thickness(0, 8, 0, 0) };
        stats.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        stats.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });

        AddStat(stats, 0, 0, "IPv4", adapter.Ipv4.Count > 0 ? string.Join(", ", adapter.Ipv4) : "未分配");
        AddStat(stats, 1, 0, "网关", adapter.Gateways.Count > 0 ? string.Join(", ", adapter.Gateways) : "无");
        AddStat(stats, 0, 1, "速度", string.IsNullOrWhiteSpace(adapter.Speed) ? "—" : adapter.Speed);
        AddStat(stats, 1, 1, "索引", adapter.Index.ToString());
        stats.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
        stats.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });

        stack.Children.Add(stats);

        inner.Children.Add(stack);

        // 卡片圆角 8px，色条贴左边会被圆角切出去；这里按卡片实际尺寸做一次圆角裁剪
        inner.SizeChanged += (_, e) =>
        {
            if (e.NewSize.Width > 0 && e.NewSize.Height > 0)
            {
                inner.Clip = new RectangleGeometry(new Rect(e.NewSize), 8, 8);
            }
        };

        outer.Child = inner;
        grid.Children.Add(outer);
        return grid;
    }

    /// <summary>网卡参数的一格：灰色标签 + 深色数值。</summary>
    private void AddStat(Grid grid, int column, int row, string label, string value)
    {
        var panel = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            Margin = new Thickness(0, row == 0 ? 0 : 4, 12, 0)
        };

        panel.Children.Add(new TextBlock
        {
            Text = label,
            FontSize = 12,
            Foreground = (Brush)FindResource("TextSecondaryBrush")
        });

        panel.Children.Add(new TextBlock
        {
            Text = value,
            FontSize = 12,
            FontWeight = FontWeights.Medium,
            Foreground = (Brush)FindResource("TextPrimaryBrush"),
            Margin = new Thickness(6, 0, 0, 0),
            TextTrimming = TextTrimming.CharacterEllipsis
        });

        Grid.SetColumn(panel, column);
        Grid.SetRow(panel, row);
        grid.Children.Add(panel);
    }

    /// <summary>标签：默认灰底 / ok 绿底 / accent 蓝底。</summary>
    private Border MakeTag(string text, string variant)
    {
        var (background, foreground, border) = variant switch
        {
            "ok" => ("OkSoftBrush", "OkBrush", Brushes.Transparent),
            "accent" => ("AccentSoftBrush", "AccentBrush", Brushes.Transparent),
            "bad" => ("BadSoftBrush", "BadBrush", Brushes.Transparent),
            _ => ("LayerSubtleBrush", "TextSecondaryBrush", (Brush)FindResource("StrokeBrush"))
        };

        return new Border
        {
            Background = (Brush)FindResource(background),
            BorderBrush = border,
            BorderThickness = new Thickness(1),
            // 旧版 .chip：12px 文字 + 上下 1px + 边框 1px = 23 高，圆角取一半；
            // WPF 不会把 999 裁到半高，写大了圆角会变成畸形弧
            Height = 23,
            CornerRadius = new CornerRadius(11.5),
            Padding = new Thickness(8, 0, 8, 0),
            Margin = new Thickness(0, 0, 6, 0),
            VerticalAlignment = VerticalAlignment.Center,
            Child = new TextBlock
            {
                Text = text,
                FontSize = 12,
                LineHeight = 19,
                VerticalAlignment = VerticalAlignment.Center,
                Foreground = (Brush)FindResource(foreground)
            }
        };
    }

    /// <summary>图标 16px + 文字，按钮内容统一走这里。</summary>
    private StackPanel BuildIconText(string iconKey, string text)
    {
        var panel = new StackPanel { Orientation = Orientation.Horizontal };
        panel.Children.Add(new Controls.Icon
        {
            Data = (Geometry)FindResource(iconKey),
            Size = 16,
            Foreground = (Brush)FindResource("TextPrimaryBrush"),
            Margin = new Thickness(0, 0, 8, 0)
        });
        panel.Children.Add(new TextBlock { Text = text, VerticalAlignment = VerticalAlignment.Center });
        return panel;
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
        var confirmed = MessageDialog.Confirm(
            "删除规则",
            $"确定删除「{rule.Name}」吗？\n\n如果分流正在运行，受影响的流量在下次开启前不会改变。",
            MessageKind.Warning,
            okText: "删除");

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
        MessageDialog.Show(
            title,
            message,
            icon == MessageBoxImage.Error ? MessageKind.Error : MessageKind.Info);
    }
}









