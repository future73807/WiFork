// RuleDialog.xaml.cs - 新增 / 编辑规则表单

using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using UiFluentWindow = Wpf.Ui.Controls.FluentWindow;
using WiFork.Models;
using WiFork.Services;

namespace WiFork.Views;

public partial class RuleDialog : UiFluentWindow
{
    private readonly AppServices _services;
    private readonly RuleConfig? _existing;
    private readonly AdapterInfo? _presetAdapter;

    public RuleConfig? Result { get; private set; }

    /// <summary>网卡下拉的显示项。</summary>
    public sealed record AdapterOption(int Index, string Label);

    public RuleDialog(AppServices services, IReadOnlyList<AdapterInfo> adapters, RuleConfig? existing, AdapterInfo? presetAdapter)
    {
        _services = services;
        _existing = existing;
        _presetAdapter = presetAdapter;

        InitializeComponent();

        if (AppIcon.Window is not null)
        {
            Icon = AppIcon.Window;
        }

        Title = existing is null ? "新增规则" : "编辑规则";
        DialogTitle.Text = Title;

        // 只列已连接的网卡
        var usable = adapters.Where(a => a.IsUp).ToList();
        AdapterCombo.ItemsSource = usable
            .Select(a => new AdapterOption(a.Index, $"{a.Name}（{a.KindLabel}{(a.Gateways.Count > 0 ? " / " + a.Gateways[0] : string.Empty)}）"))
            .ToList();

        AdapterHint.Text = usable.Count == 0 ? "当前没有已连接的网卡" : $"可用 {usable.Count} 张";

        if (existing is not null)
        {
            NameBox.Text = existing.Name;
            TargetsBox.Text = string.Join("\n", existing.Targets);
            MetricBox.Text = existing.Metric.ToString();
            NoteBox.Text = existing.Note;
            EnabledToggle.IsOn = existing.Enabled;

            TypeCombo.SelectedIndex = existing.Type switch
            {
                "cidr" => 1,
                "domain" => 2,
                _ => 0
            };

            var selected = AdapterCombo.ItemsSource.Cast<AdapterOption>()
                .FirstOrDefault(item => item.Index == existing.AdapterIndex);
            if (selected is not null)
            {
                AdapterCombo.SelectedItem = selected;
            }
        }
        else if (presetAdapter is not null)
        {
            var selected = AdapterCombo.ItemsSource.Cast<AdapterOption>()
                .FirstOrDefault(item => item.Index == presetAdapter.Index);
            if (selected is not null)
            {
                AdapterCombo.SelectedItem = selected;
            }
        }

        // 新增规则不需要「启用」开关：默认启用，开关在规则页那一行上操作
        if (existing is null)
        {
            EnabledRow.Visibility = Visibility.Collapsed;
            EnabledToggle.IsOn = true;
        }

        UpdateHint();
    }

    /// <summary>
    /// 把焦点放到「规则名称」上，用于截图核对聚焦态提示文字是否隐藏。
    /// </summary>
    public void FocusNameBox()
    {
        NameBox.Focus();
        System.Windows.Input.Keyboard.Focus(NameBox);
    }

    /// <summary>
    /// 把焦点放到「目标地址」上，核对多行输入框的提示文字是否也随聚焦隐藏。
    /// </summary>
    public void FocusTargetsBox()
    {
        TargetsBox.Focus();
        System.Windows.Input.Keyboard.Focus(TargetsBox);
    }

    /// <summary>
    /// 检查每个输入框「第一行」能否被点中。
    /// 做法：在框内第一行的位置做命中测试，命中的元素必须在这个输入框的子树里；
    /// 如果命中占位层或别的控件，说明第一行会被挡住、输不进文字。
    /// </summary>
    public IReadOnlyList<string> ProbeFields()
    {
        UpdateLayout();

        var lines = new List<string>
        {
            "输入框首行可点性检查（命中结果必须落在该输入框内部）",
            string.Empty
        };

        var fields = new (string Name, System.Windows.Controls.Control Control)[]
        {
            ("规则名称 NameBox", NameBox),
            ("目标地址 TargetsBox", TargetsBox),
            ("路由度量 MetricBox", MetricBox),
            ("备注 NoteBox", NoteBox)
        };

        var allOk = true;

        foreach (var (name, control) in fields)
        {
            if (!control.IsVisible || control.ActualWidth <= 0)
            {
                lines.Add($"  {name}：未显示，跳过");
                continue;
            }

            // 第一行的位置：左侧内边距往右一点，垂直方向取顶部内边距 + 半行高
            var x = control.Padding.Left + 6;
            var y = Math.Max(6, control.Padding.Top + 11);

            // InputHitTest 走的是输入系统的命中逻辑，会跳过 IsHitTestVisible=False 的占位层；
            // VisualTreeHelper.HitTest 不跳过，用它会把占位层误判成「挡住」。
            var hitElement = control.InputHitTest(new Point(x, y)) as DependencyObject;

            var inside = IsDescendantOf(hitElement, control);
            allOk &= inside;

            var hitName = hitElement switch
            {
                null => "未命中",
                System.Windows.Controls.TextBox textBox when ReferenceEquals(textBox, control) => "输入框本身",
                _ => hitElement.GetType().Name
            };

            lines.Add($"  {name}  ({x:F0},{y:F0}) 命中 {hitName}  判定={(inside ? "通过" : "不通过")}");
        }

        lines.Add(string.Empty);
        lines.Add($"整体判定：{(allOk ? "通过" : "不通过")}");

        return lines;
    }

    private static bool IsDescendantOf(DependencyObject? node, DependencyObject ancestor)
    {
        while (node is not null)
        {
            if (ReferenceEquals(node, ancestor))
            {
                return true;
            }

            node = VisualTreeHelper.GetParent(node);
        }

        return false;
    }

    /// <summary>
    /// 把提示文字原样写进输入框，用于像素级比对：
    /// 同一串字、同一字号，占位态与输入态的墨迹位置必须完全重合。
    /// </summary>
    public void FillWithPlaceholders()
    {
        NameBox.Text = NameBox.Placeholder;
        TargetsBox.Text = TargetsBox.Placeholder;
        NoteBox.Text = NoteBox.Placeholder;
    }

    /// <summary>多行框当前高度，用于确认长文本没有把它撑大。</summary>
    public double TargetsBoxHeight => TargetsBox.ActualHeight;

    /// <summary>
    /// 高斯模糊（亚克力）检查。
    /// 只看 XAML 属性不够：窗口没拿到真实句柄、或被不透明底盖住时，模糊都看不到。
    /// 这里直接问 DWM 这个窗口的背景类型，再核对两层底色的透明度比例。
    /// </summary>
    public IReadOnlyList<string> ReportBackdrop()
    {
        UpdateLayout();

        static double OpacityOf(Brush? brush) => brush is SolidColorBrush solid ? solid.Opacity : -1;

        var titleBar = OpacityOf(DialogTitleBar.Background);
        var content = OpacityOf(DialogBody.Background);

        var titleSee = 1 - titleBar;
        var contentSee = 1 - content;
        var ratio = contentSee > 0 ? titleSee / contentSee : 0;

        // DWMWA_SYSTEMBACKDROP_TYPE = 38；3 = DWMSBT_TRANSIENTWINDOW（亚克力）
        var backdrop = ReadDwmBackdrop();

        var lines = new List<string>
        {
            "新增规则窗口背景检查（应与主窗口同款亚克力）",
            string.Empty,
            $"WindowBackdropType 属性：{WindowBackdropType}",
            $"DWM 实际背景类型：{backdrop}（要求 3 = 亚克力）",
            string.Empty,
            $"标题栏  TitleBarBrush 不透明度 {titleBar:F2}  透出 {titleSee:P1}",
            $"正文    ContentBrush  不透明度 {content:F2}  透出 {contentSee:P1}",
            $"标题栏透出 / 正文透出 = {ratio:F2} : 1（主窗口为 4 : 1）",
            string.Empty
        };

        var backdropOk = backdrop == 3;
        var layerOk = Math.Abs(ratio - 4) <= 0.6;

        lines.Add($"DWM 背景判定：{(backdropOk ? "通过" : "不通过")}");
        lines.Add($"分层比例判定：{(layerOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add($"整体判定：{(backdropOk && layerOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add("说明：截图只渲染控件自身，不含 DWM 模糊层，所以图片里看不到模糊；");
        lines.Add("      模糊由系统背景类型保证，这里有 DWM 返回值作准。");

        return lines;
    }

    /// <summary>读 DWM 的窗口背景类型；读不到返回 -1。</summary>
    private int ReadDwmBackdrop()
    {
        const int DWMWA_SYSTEMBACKDROP_TYPE = 38;

        try
        {
            var hwnd = new System.Windows.Interop.WindowInteropHelper(this).Handle;
            if (hwnd == IntPtr.Zero)
            {
                return -1;
            }

            var value = 0;
            var hr = DwmGetWindowAttribute(hwnd, DWMWA_SYSTEMBACKDROP_TYPE, out value, sizeof(int));
            return hr == 0 ? value : -1;
        }
        catch (Exception)
        {
            return -1;
        }
    }

    [System.Runtime.InteropServices.DllImport("dwmapi.dll")]
    private static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out int value, int size);

    /// <summary>往多行框里塞远超可视高度的内容。</summary>
    public void FillTargetsWithManyLines(int count)
    {
        var lines = new List<string>();
        for (var i = 1; i <= count; i++)
        {
            lines.Add($"198.51.{(i / 250) % 250}.{i % 250}");
        }

        TargetsBox.Text = string.Join("\n", lines);
        TargetsBox.CaretIndex = TargetsBox.Text.Length;
    }

    /// <summary>
    /// 多行框滚动检查：长文本必须在框内滚动，不能把窗口或输入框撑大。
    /// </summary>
    public IReadOnlyList<string> ReportAreaScroll(double windowHeightBefore, double boxHeightBefore)
    {
        UpdateLayout();

        var lines = new List<string>
        {
            "多行输入框滚动检查（长文本不能把窗口撑大）",
            string.Empty
        };

        var windowHeightAfter = ActualHeight;
        var boxHeightAfter = TargetsBox.ActualHeight;

        var windowOk = Math.Abs(windowHeightAfter - windowHeightBefore) < 0.5;
        var boxOk = Math.Abs(boxHeightAfter - boxHeightBefore) < 0.5;

        lines.Add($"窗口高度：{windowHeightBefore:F1} -> {windowHeightAfter:F1}  判定={(windowOk ? "通过" : "不通过（被撑大了）")}");
        lines.Add($"多行框高度：{boxHeightBefore:F1} -> {boxHeightAfter:F1}  判定={(boxOk ? "通过" : "不通过（被撑大了）")}");

        var host = TargetsBox.Template.FindName("PART_ContentHost", TargetsBox) as ScrollViewer;
        var bar = host?.Template.FindName("PART_VerticalScrollBar", host) as System.Windows.Controls.Primitives.ScrollBar;

        var scrollOk = false;
        if (host is null || bar is null)
        {
            lines.Add("滚动结构：未找到 PART_ContentHost / PART_VerticalScrollBar  判定=不通过");
        }
        else
        {
            scrollOk = bar.IsVisible && host.ScrollableHeight > 0;

            lines.Add(string.Empty);
            lines.Add($"内容总高={host.ExtentHeight:F1}  可视高={host.ViewportHeight:F1}  可滚动量={host.ScrollableHeight:F1}");
            lines.Add($"竖向滚动条：可见={bar.IsVisible} 宽={bar.ActualWidth:F0} 当前偏移={host.VerticalOffset:F1}");
            lines.Add($"滚动判定：{(scrollOk ? "通过" : "不通过（内容溢出却没有滚动条）")}");

            // 滚动条必须整根落在框内，且滑块离右缘留一点，不能压住边框
            var boxRect = TargetsBox.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, TargetsBox.ActualWidth, TargetsBox.ActualHeight));
            var barRect = bar.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, bar.ActualWidth, bar.ActualHeight));
            var track = bar.Template.FindName("PART_Track", bar) as System.Windows.Controls.Primitives.Track;
            var thumb = track?.Thumb;

            var insideOk = barRect.Right <= boxRect.Right + 0.5
                           && barRect.Top >= boxRect.Top - 0.5
                           && barRect.Bottom <= boxRect.Bottom + 0.5;

            var thumbGap = -1d;
            if (thumb is not null)
            {
                var thumbRect = thumb.TransformToAncestor(this)
                    .TransformBounds(new Rect(0, 0, thumb.ActualWidth, thumb.ActualHeight));
                thumbGap = boxRect.Right - thumbRect.Right;
            }

            // 滑块离右缘 2~6px：贴死看不出来，太远又像浮在内容里
            var thumbOk = thumbGap >= 2 && thumbGap <= 6;

            lines.Add($"滚动条范围：上={barRect.Top - boxRect.Top:F1} 下={barRect.Bottom - boxRect.Top:F1}（框高 {boxRect.Height:F1}）  判定={(insideOk ? "通过" : "不通过（超出输入框）")}");
            lines.Add($"滑块离框右缘：{thumbGap:F1}px  判定={(thumbOk ? "通过" : "不通过（应为 2~6px）")}");

            scrollOk &= insideOk && thumbOk;
        }

        lines.Add(string.Empty);
        lines.Add($"整体判定：{(windowOk && boxOk && scrollOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add("说明：多行框高度固定，内容超出时在框内滚动；窗口高度不随输入内容变化。");

        return lines;
    }

    /// <summary>
    /// 占位文字与真实文字的位置测量。
    /// 直接比几何：占位层 Ph 的矩形 vs 输入框内第一个字符的矩形。
    /// 两者左边缘与垂直中心必须重合，否则聚焦时提示消失、光标跳位，看着就是错位。
    /// </summary>
    public IReadOnlyList<string> ProbeGeometry()
    {
        UpdateLayout();

        var lines = new List<string>
        {
            "占位文字与真实文字的对齐测量（差值单位：像素）",
            string.Empty,
            "字段                  左差    上差    高差    判定"
        };

        var fields = new (string Name, Controls.PlaceholderTextBox Box)[]
        {
            ("规则名称 NameBox", NameBox),
            ("目标地址 TargetsBox", TargetsBox),
            ("路由度量 MetricBox", MetricBox),
            ("备注 NoteBox", NoteBox)
        };

        var allOk = true;

        foreach (var (name, box) in fields)
        {
            if (!box.IsVisible || box.ActualWidth <= 0)
            {
                lines.Add($"  {name}：未显示，跳过");
                continue;
            }

            var ph = box.Template.FindName("Ph", box) as TextBlock;
            if (ph is null || !ph.IsVisible)
            {
                lines.Add($"  {name}：占位层不可见，跳过");
                continue;
            }

            // 占位层矩形（相对输入框左上角）
            var phRect = ph.TransformToAncestor(box)
                .TransformBounds(new Rect(0, 0, ph.ActualWidth, ph.ActualHeight));

            // 真实文字矩形：第 0 个字符的插入位置，就是光标的左上角
            var textRect = box.GetRectFromCharacterIndex(0, false);
            if (textRect.IsEmpty)
            {
                lines.Add($"  {name}：取不到字符矩形，跳过");
                continue;
            }

            var leftDiff = phRect.Left - textRect.Left;
            var topDiff = phRect.Top - textRect.Top;
            var heightDiff = phRect.Height - textRect.Height;

            // 内容宿主的位置：判断是内边距写了两遍，还是文字自己又缩了一截
            var host = box.Template.FindName("PART_ContentHost", box) as System.Windows.FrameworkElement;
            var hostInfo = "未找到";
            if (host is not null)
            {
                var hostRect = host.TransformToAncestor(box)
                    .TransformBounds(new Rect(0, 0, host.ActualWidth, host.ActualHeight));
                hostInfo = $"左={hostRect.Left:F1} 上={hostRect.Top:F1} 宽={hostRect.Width:F1} 高={hostRect.Height:F1}";
            }

            var ok = Math.Abs(leftDiff) <= 0.5 && Math.Abs(topDiff) <= 0.5;
            allOk &= ok;

            lines.Add($"  {name,-20} {leftDiff,7:F1} {topDiff,7:F1} {heightDiff,7:F1}    {(ok ? "通过" : "不通过")}");
            lines.Add($"      占位层 左={phRect.Left:F1} 上={phRect.Top:F1} 高={phRect.Height:F1}（字号 {ph.FontSize:F0}，行高 {ph.LineHeight:F0}）");
            lines.Add($"      文字层 左={textRect.Left:F1} 上={textRect.Top:F1} 高={textRect.Height:F1}（字号 {box.FontSize:F0}）");
            lines.Add($"      内容宿主 {hostInfo}；Padding={box.Padding}");

            var boxRect = box.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, box.ActualWidth, box.ActualHeight));
            lines.Add($"      整框 左={boxRect.Left:F1} 上={boxRect.Top:F1} 右={boxRect.Right:F1} 下={boxRect.Bottom:F1}");
        }

        lines.Add(string.Empty);
        lines.Add($"整体判定：{(allOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add("说明：左差 / 上差 是占位层减文字层，绝对值超过 0.5 就是肉眼可见的错位。");

        return lines;
    }

    /// <summary>标题栏拖动：拖动标题栏可移动弹窗，点在其他控件上不触发。</summary>
    private void OnTitleBarMouseDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ChangedButton != MouseButton.Left)
        {
            return;
        }

        // 点按钮时不拖动（ButtonBase 已标记 Handled，这里再按来源防一层）
        if (FindAncestor<System.Windows.Controls.Button>(e.OriginalSource as DependencyObject) is not null)
        {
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

    private string CurrentType =>
        (TypeCombo.SelectedItem as ComboBoxItem)?.Tag as string ?? "ip";

    private void OnTypeChanged(object sender, SelectionChangedEventArgs e)
    {
        UpdateHint();
    }

    /// <summary>选中网卡后隐藏占位提示。</summary>
    private void OnAdapterChanged(object sender, SelectionChangedEventArgs e)
    {
        if (AdapterPlaceholder is null)
        {
            return;
        }

        AdapterPlaceholder.Visibility = AdapterCombo.SelectedItem is null
            ? Visibility.Visible
            : Visibility.Collapsed;
    }

    private void UpdateHint()
    {
        // SelectionChanged 可能在 InitializeComponent 期间就触发，此时控件还没建好
        if (TypeHint is null)
        {
            return;
        }

        TypeHint.Text = CurrentType switch
        {
            "cidr" => "填 198.51.100.0/24 这样的网段，会覆盖该段全部地址",
            "domain" => "每次开启时解析成 IPv4。服务端换 IP 后需重新开关",
            _ => "填 198.51.100.10 这样的单个地址，多个地址每行一个。带端口也可以，例如 198.51.100.10:8080"
        };
    }

    private void OnCancel(object sender, RoutedEventArgs e)
    {
        DialogResult = false;
        Close();
    }

    private void OnSave(object sender, RoutedEventArgs e)
    {
        TargetsError.Visibility = Visibility.Collapsed;

        var targets = ParseTargets(TargetsBox.Text);
        if (targets.Count == 0)
        {
            ShowError("至少填一个目标");
            return;
        }

        var adapter = AdapterCombo.SelectedItem as AdapterOption;
        if (adapter is null)
        {
            ShowError("请选择目标网卡");
            return;
        }

        var metric = int.TryParse(MetricBox.Text, out var value) && value > 0 ? value : 1;
        var type = CurrentType;

        var rule = new RuleConfig
        {
            Id = _existing?.Id ?? string.Empty,
            Name = string.IsNullOrWhiteSpace(NameBox.Text) ? targets[0] : NameBox.Text.Trim(),
            Enabled = EnabledToggle.IsOn,
            Type = type,
            Targets = targets,
            Port = 0,
            AdapterIndex = adapter.Index,
            AdapterName = adapter.Label,
            NextHop = string.Empty,
            Metric = metric,
            Note = NoteBox.Text.Trim()
        };

        // 用既有校验逻辑再确认一次，避免非法目标写进配置
        var problems = RuleService.ValidateRule(rule, null);
        if (problems.Count > 0)
        {
            ShowError(string.Join("；", problems));
            return;
        }

        Result = rule;
        DialogResult = true;
        Close();
    }

    private void ShowError(string message)
    {
        TargetsError.Text = message;
        TargetsError.Visibility = Visibility.Visible;
    }

    /// <summary>按换行、空格、逗号、分号拆分目标。</summary>
    private static List<string> ParseTargets(string text)
    {
        return text
            .Split(new[] { '\r', '\n', ',', ';', ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(item => item.Trim())
            .Where(item => item.Length > 0)
            .Distinct()
            .ToList();
    }
}







