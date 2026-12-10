// Icon.cs - 矢量图标元素
// 用 Fluent 图标路径自己绘制，不依赖图标字体，任何 DPI 下都不会发糊。
// 设计网格 20x20，按 Size / 20 等比缩放。

using System.Windows;
using System.Windows.Documents;
using System.Windows.Media;

namespace WiFork.Controls;

/// <summary>把一个 20x20 的矢量路径按指定尺寸画出来，颜色跟随 Foreground。</summary>
public sealed class Icon : FrameworkElement
{
    private const double DesignGrid = 20.0;

    public static readonly DependencyProperty DataProperty = DependencyProperty.Register(
        nameof(Data),
        typeof(Geometry),
        typeof(Icon),
        new FrameworkPropertyMetadata(null, FrameworkPropertyMetadataOptions.AffectsRender));

    /// <summary>颜色随控件树继承，和 TextBlock 的 Foreground 走同一条规则。</summary>
    public static readonly DependencyProperty ForegroundProperty =
        TextElement.ForegroundProperty.AddOwner(
            typeof(Icon),
            new FrameworkPropertyMetadata(
                Brushes.Black,
                FrameworkPropertyMetadataOptions.Inherits | FrameworkPropertyMetadataOptions.AffectsRender));

    public static readonly DependencyProperty SizeProperty = DependencyProperty.Register(
        nameof(Size),
        typeof(double),
        typeof(Icon),
        new FrameworkPropertyMetadata(
            DesignGrid,
            FrameworkPropertyMetadataOptions.AffectsMeasure | FrameworkPropertyMetadataOptions.AffectsRender));

    public Geometry? Data
    {
        get => (Geometry?)GetValue(DataProperty);
        set => SetValue(DataProperty, value);
    }

    public Brush? Foreground
    {
        get => (Brush?)GetValue(ForegroundProperty);
        set => SetValue(ForegroundProperty, value);
    }

    /// <summary>绘制尺寸（正方形边长，默认 20）。</summary>
    public double Size
    {
        get => (double)GetValue(SizeProperty);
        set => SetValue(SizeProperty, value);
    }

    public Icon()
    {
        // 默认居中：放在横向 StackPanel 里时，如果不指定对齐，
        // FrameworkElement 会被拉伸到整行高度、图形从顶部开始画，看起来就和文字错位。
        VerticalAlignment = VerticalAlignment.Center;
        HorizontalAlignment = HorizontalAlignment.Center;
    }

    protected override Size MeasureOverride(Size availableSize)
    {
        var size = Size is > 0 and var value ? value : DesignGrid;
        return new Size(size, size);
    }

    protected override void OnRender(DrawingContext dc)
    {
        if (Data is null || Foreground is null)
        {
            return;
        }

        var size = Size is > 0 and var value ? value : DesignGrid;
        var scale = size / DesignGrid;

        dc.PushTransform(new ScaleTransform(scale, scale));
        dc.DrawGeometry(Foreground, null, Data);
        dc.Pop();
    }
}