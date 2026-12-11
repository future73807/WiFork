// PlaceholderTextBox.cs - 带占位提示的输入框
//
// 为什么自己写：Wpf.Ui 的 TextBox 在「多行 + MinHeight」组合下，
// 占位层会把第一行的点击吃掉，表现就是第一行输不进去。
// 这里占位层固定 IsHitTestVisible=False，且文本非空即隐藏，不会干扰输入。
//
// 对齐：TextBox 的内容宿主除了模板里给的内边距，自己还会按 Padding 缩进一次，
// 而且不同 DPI / 字体下多缩的量不一样（实测 1~2px）。
// 所以占位层的位置不能只靠 Margin=Padding 抄，必须在运行时按真实文字量一次。

using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;

namespace WiFork.Controls;

/// <summary>带占位提示的文本输入框，单行与多行通用。</summary>
public sealed class PlaceholderTextBox : TextBox
{
    public static readonly DependencyProperty PlaceholderProperty = DependencyProperty.Register(
        nameof(Placeholder),
        typeof(string),
        typeof(PlaceholderTextBox),
        new FrameworkPropertyMetadata(string.Empty));

    private bool _aligned;
    private Thickness _alignedPadding = new(-1, -1, -1, -1);

    static PlaceholderTextBox()
    {
        // 让样式里能写 <ctl:PlaceholderTextBox Style="{StaticResource ...}" />
        DefaultStyleKeyProperty.OverrideMetadata(
            typeof(PlaceholderTextBox),
            new FrameworkPropertyMetadata(typeof(TextBox)));
    }

    /// <summary>文本为空时显示的灰色提示。</summary>
    public string Placeholder
    {
        get => (string)GetValue(PlaceholderProperty);
        set => SetValue(PlaceholderProperty, value);
    }

    public override void OnApplyTemplate()
    {
        base.OnApplyTemplate();
        _aligned = false;
        Dispatcher.BeginInvoke(DispatcherPriority.Loaded, new Action(AlignPlaceholder));
    }

    protected override void OnRenderSizeChanged(SizeChangedInfo sizeInfo)
    {
        base.OnRenderSizeChanged(sizeInfo);
        AlignPlaceholder();
    }

    protected override void OnPropertyChanged(DependencyPropertyChangedEventArgs e)
    {
        base.OnPropertyChanged(e);

        // 内边距变了，占位层要重新对齐
        if (e.Property == PaddingProperty)
        {
            _aligned = false;
            AlignPlaceholder();
        }
    }

    /// <summary>
    /// 把占位层的左边缘对齐到真实文字的起点。
    /// 只取横向：纵向由 VerticalAlignment 决定，实测已经重合。
    /// </summary>
    private void AlignPlaceholder()
    {
        if (!IsLoaded || ActualWidth <= 0)
        {
            return;
        }

        if (GetTemplateChild("Ph") is not TextBlock ph || GetTemplateChild("Bd") is not Border bd)
        {
            return;
        }

        if (_aligned && _alignedPadding == Padding)
        {
            return;
        }

        // 以第一个字符的插入位置为准，它就是真实文字的起点
        var textRect = GetRectFromCharacterIndex(0, false);
        if (textRect.IsEmpty)
        {
            return;
        }

        // 占位层当前左边缘：可见时直接取布局位置，收起时按 边框 + 内边距 推算
        double placeholderLeft;
        if (ph.ActualWidth > 0)
        {
            placeholderLeft = ph.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, ph.ActualWidth, ph.ActualHeight)).Left;
        }
        else
        {
            var box = bd.TransformToAncestor(this)
                .TransformBounds(new Rect(0, 0, bd.ActualWidth, bd.ActualHeight));
            placeholderLeft = box.Left + bd.BorderThickness.Left + Padding.Left;
        }

        var offset = textRect.Left - placeholderLeft;

        // 每次都从 Padding 起算，不会越改越偏
        ph.Margin = new Thickness(Padding.Left + offset, Padding.Top, Padding.Right, Padding.Bottom);

        _aligned = true;
        _alignedPadding = Padding;
    }
}
