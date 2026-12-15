// TrayMenuWindow.xaml.cs - 托盘右键菜单浮层

using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;

namespace WiFork.Views;

/// <summary>托盘右键菜单：按系统面板的度量绘制，点击外部或按 Esc 关闭。</summary>
public partial class TrayMenuWindow : Window
{
    // 度量目标值：取自系统网络菜单截图（125% 缩放），换算成 DIP
    public const double ItemHeightTarget = 34;
    public const double SeparatorHeightTarget = 1;
    public const double MinWidthTarget = 186;
    public const double CornerRadiusTarget = 8;
    public const double IconLeftTarget = 16;
    public const double IconSizeTarget = 20;
    public const double IconGapTarget = 8;
    public const double TextLeftTarget = 44;

    private const int MONITOR_DEFAULTTONEAREST = 2;
    private const uint SWP_NOSIZE = 0x0001;
    private const uint SWP_NOACTIVATE = 0x0010;
    private const uint SWP_SHOWWINDOW = 0x0040;

    private static readonly IntPtr HWND_TOPMOST = new(-1);

    private readonly bool _preview;
    private readonly List<Button> _itemButtons = new();
    private readonly List<TextBlock> _icons = new();
    private readonly List<TextBlock> _labels = new();
    private readonly List<Border> _separators = new();
    private readonly IReadOnlyList<string> _expectedTexts;

    private bool _closing;

    public TrayMenuWindow(
        bool active,
        bool adminOk,
        Action showMain,
        Action start,
        Action stop,
        Action emergency,
        Action quit,
        bool preview = false)
    {
        InitializeComponent();

        _preview = preview;

        var toggleText = active ? "关闭分流" : "开启分流";
        _expectedTexts = new[] { "显示主界面", toggleText, "急救重置", "退出" };

        AddItem("显示主界面", "\uE80F", true, showMain);
        AddSeparator();
        AddItem(toggleText, active ? "\uE769" : "\uE768", adminOk, active ? stop : start);
        AddItem("急救重置", "\uE945", true, emergency);
        AddSeparator();
        AddItem("退出", "\uE7E8", true, quit);

        Loaded += OnLoaded;
        Deactivated += (_, _) =>
        {
            if (!_preview)
            {
                CloseQuietly();
            }
        };
        PreviewKeyDown += (_, e) =>
        {
            if (e.Key == Key.Escape)
            {
                CloseQuietly();
            }
        };
    }

    /// <summary>构造一个用于离屏截图 / 度量核对的实例（不响应点击、不自动定位）。</summary>
    public static TrayMenuWindow CreatePreview(bool active, bool adminOk = true)
    {
        return new TrayMenuWindow(
            active,
            adminOk,
            () => { },
            () => { },
            () => { },
            () => { },
            () => { },
            preview: true);
    }

    /// <summary>菜单项文字（不含分隔线），供核对。</summary>
    public IReadOnlyList<string> ItemTexts => _labels.Select(label => label.Text).ToList();

    private void AddItem(string text, string glyph, bool enabled, Action action)
    {
        var icon = new TextBlock
        {
            Text = glyph,
            FontFamily = new FontFamily("Segoe Fluent Icons, Segoe MDL2 Assets, Segoe UI Symbol"),
            FontSize = 20,
            Width = 20,
            TextAlignment = TextAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
            Foreground = (Brush)FindResource("TextPrimaryBrush"),
            // 全局行高 22 会把这个 20px 字形顶偏，这里用字体自然行高
            LineHeight = double.NaN,
            LineStackingStrategy = LineStackingStrategy.MaxHeight
        };

        var label = new TextBlock
        {
            Text = text,
            FontSize = 14,
            Margin = new Thickness(8, 0, 0, 0),
            VerticalAlignment = VerticalAlignment.Center,
            Foreground = (Brush)FindResource("TextPrimaryBrush")
        };

        var content = new StackPanel { Orientation = Orientation.Horizontal };
        content.Children.Add(icon);
        content.Children.Add(label);

        var button = new Button
        {
            Style = (Style)FindResource("TrayMenuItemStyle"),
            Content = content,
            IsEnabled = enabled
        };

        button.Click += (_, _) =>
        {
            CloseQuietly();
            action();
        };

        _itemButtons.Add(button);
        _icons.Add(icon);
        _labels.Add(label);
        Items.Children.Add(button);
    }

    private void AddSeparator()
    {
        var separator = new Border
        {
            Height = SeparatorHeightTarget,
            Background = (Brush)FindResource("StrokeBrush")
        };

        _separators.Add(separator);
        Items.Children.Add(separator);
    }

    private void CloseQuietly()
    {
        if (_closing)
        {
            return;
        }

        _closing = true;

        try
        {
            Close();
        }
        catch (InvalidOperationException)
        {
            // 已经关闭
        }
    }

    private void OnLoaded(object sender, RoutedEventArgs e)
    {
        if (_preview || IsPositioned)
        {
            Opacity = 1;
            return;
        }

        PositionAtCursor();
        IsPositioned = true;
        Opacity = 1;
        Activate();
    }

    private bool IsPositioned { get; set; }

    /// <summary>以光标为右下角向左上展开，并夹在工作区内（与系统托盘菜单一致）。</summary>
    private void PositionAtCursor()
    {
        var hwnd = new WindowInteropHelper(this).Handle;
        if (hwnd == IntPtr.Zero)
        {
            return;
        }

        GetCursorPos(out var cursor);

        var dpi = VisualTreeHelper.GetDpi(this);
        var width = (int)Math.Ceiling(ActualWidth * dpi.DpiScaleX);
        var height = (int)Math.Ceiling(ActualHeight * dpi.DpiScaleY);

        var monitor = MonitorFromPoint(cursor, MONITOR_DEFAULTTONEAREST);
        var info = new MONITORINFO { cbSize = Marshal.SizeOf<MONITORINFO>() };
        var work = GetMonitorInfo(monitor, ref info)
            ? info.rcWork
            : new RECT { Left = 0, Top = 0, Right = cursor.X, Bottom = cursor.Y };

        var x = cursor.X - width;
        var y = cursor.Y - height;

        x = Math.Max(work.Left, Math.Min(x, work.Right - width));
        y = Math.Max(work.Top, Math.Min(y, work.Bottom - height));

        SetWindowPos(hwnd, HWND_TOPMOST, x, y, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW);
    }

    /// <summary>
    /// 度量核对：把实际布局量出来，和目标值逐项比对。
    /// 目标值来自系统网络菜单截图（125% 缩放折算成 DIP）。
    /// </summary>
    public IReadOnlyList<string> ReportMetrics()
    {
        UpdateLayout();

        var lines = new List<string>
        {
            "托盘菜单样式核对（目标值取自系统面板菜单，125% 缩放折算成 DIP）",
            string.Empty,
            "检查项                目标    实测    判定"
        };

        var allOk = true;

        void Check(string name, double target, double actual, double tolerance)
        {
            var ok = Math.Abs(actual - target) <= tolerance;
            allOk &= ok;
            lines.Add($"  {name,-18} {target,6:F1} {actual,7:F1}    {(ok ? "通过" : "不通过")}");
        }

        // 文字回读
        var texts = ItemTexts;
        var textOk = texts.Count == _expectedTexts.Count;

        for (var i = 0; i < Math.Min(texts.Count, _expectedTexts.Count); i++)
        {
            textOk &= texts[i] == _expectedTexts[i];
        }

        lines.Add(string.Empty);
        lines.Add("文字回读（必须与设计文案一致，不能为空）：");

        for (var i = 0; i < _expectedTexts.Count; i++)
        {
            var actual = i < texts.Count ? texts[i] : "(缺失)";
            var ok = actual == _expectedTexts[i] && actual.Length > 0;
            lines.Add($"  {actual,-12} 期望 {_expectedTexts[i],-12} 判定={(ok ? "通过" : "不通过")}");
        }

        lines.Add($"  {(textOk ? "文字判定：通过" : "文字判定：不通过")}");
        lines.Add(string.Empty);

        // 尺寸度量。允许 ±1 DIP：125% 缩放下一个物理像素是 0.8 DIP，
        // WPF 会把边缘对齐到物理像素，量出来必然有半个到一个像素的差。
        const double tolerance = 1.0;

        Check("菜单项行高", ItemHeightTarget,
            _itemButtons.Count > 0 ? _itemButtons[0].ActualHeight : 0, tolerance);
        Check("分隔线高度", SeparatorHeightTarget,
            _separators.Count > 0 ? _separators[0].ActualHeight : 0, tolerance);
        Check("菜单最小宽度", MinWidthTarget, Surface.ActualWidth, tolerance);
        Check("圆角", CornerRadiusTarget, Surface.CornerRadius.TopLeft, tolerance);
        Check("边框厚度", 1, Surface.BorderThickness.Left, tolerance);

        if (_icons.Count > 0 && _labels.Count > 0)
        {
            var icon = _icons[0];
            var label = _labels[0];

            var iconRect = icon.TransformToAncestor(Surface)
                .TransformBounds(new Rect(0, 0, icon.ActualWidth, icon.ActualHeight));
            var labelRect = label.TransformToAncestor(Surface)
                .TransformBounds(new Rect(0, 0, label.ActualWidth, label.ActualHeight));

            Check("图标左内缩", IconLeftTarget, iconRect.Left, tolerance);
            Check("图标宽度", IconSizeTarget, icon.ActualWidth, tolerance);
            Check("图标与文字间距", IconGapTarget, labelRect.Left - iconRect.Right, tolerance);
            Check("文字左起点", TextLeftTarget, labelRect.Left, tolerance);

            // 节距 = 项高 + 分隔线，系统是 35 DIP（44~45px @125%）
            var pitch = (_itemButtons.Count > 0 ? _itemButtons[0].ActualHeight : 0)
                        + (_separators.Count > 0 ? _separators[0].ActualHeight : 0);
            Check("菜单项节距", 35, pitch, tolerance);
        }

        lines.Add(string.Empty);
        lines.Add($"分隔线数量：{_separators.Count}（要求 2）");
        allOk &= _separators.Count == 2;
        lines.Add($"菜单项数量：{_itemButtons.Count}（要求 4）");
        allOk &= _itemButtons.Count == 4;

        lines.Add(string.Empty);
        lines.Add($"整体判定：{(allOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add("参考：系统网络菜单截图实测（125% 缩放）行距 44~45px、图标左缩进 20px、");
        lines.Add("      文字左起点 55px、菜单宽 233px，折算后即上面的目标值。");

        return lines;
    }

    // ===== Win32 =====

    [StructLayout(LayoutKind.Sequential)]
    private struct POINT
    {
        public int X;
        public int Y;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct RECT
    {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MONITORINFO
    {
        public int cbSize;
        public RECT rcMonitor;
        public RECT rcWork;
        public int dwFlags;
    }

    [DllImport("user32.dll")]
    private static extern bool GetCursorPos(out POINT point);

    [DllImport("user32.dll")]
    private static extern IntPtr MonitorFromPoint(POINT point, int flags);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFO info);

    [DllImport("user32.dll")]
    private static extern bool SetWindowPos(IntPtr hwnd, IntPtr insertAfter, int x, int y,
        int width, int height, uint flags);
}
