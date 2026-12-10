// LogoMark.cs - 应用标记
// 图形与 tools/IconGen 完全同源（左下圆点 + 弯折箭头，设计网格 24x24），
// 保证窗口里的标记和 exe 文件图标是同一个东西。

using System.Windows;
using System.Windows.Documents;
using System.Windows.Media;

namespace WiFork.Controls;

/// <summary>与 exe 图标同源的标记：一个圆点引出一条弯折的箭头。</summary>
public sealed class LogoMark : FrameworkElement
{
    private const double Grid = 24.0;

    public static readonly DependencyProperty ForegroundProperty =
        TextElement.ForegroundProperty.AddOwner(
            typeof(LogoMark),
            new FrameworkPropertyMetadata(
                Brushes.Black,
                FrameworkPropertyMetadataOptions.Inherits | FrameworkPropertyMetadataOptions.AffectsRender));

    public static readonly DependencyProperty SizeProperty = DependencyProperty.Register(
        nameof(Size),
        typeof(double),
        typeof(LogoMark),
        new FrameworkPropertyMetadata(
            Grid,
            FrameworkPropertyMetadataOptions.AffectsMeasure | FrameworkPropertyMetadataOptions.AffectsRender));

    // 与 IconGen 的 DrawMark 逐点一致
    private static readonly Point DotCenter = new(6.4, 17.4);
    private const double DotRadius = 3.0;

    private static readonly Point CurveStart = new(9.2, 15.6);
    private static readonly Point CurveControl1 = new(12.8, 14.0);
    private static readonly Point CurveControl2 = new(12.8, 8.2);
    private static readonly Point CurveEnd = new(15.6, 8.2);
    private static readonly Point LineEnd = new(18.6, 8.2);

    private static readonly Point ArrowTop = new(16.2, 5.6);
    private static readonly Point ArrowTip = new(19.4, 8.2);
    private static readonly Point ArrowBottom = new(16.2, 10.8);

    private const double StrokeWidth = 2.2;

    public Brush? Foreground
    {
        get => (Brush?)GetValue(ForegroundProperty);
        set => SetValue(ForegroundProperty, value);
    }

    /// <summary>绘制尺寸（正方形边长，默认 24）。</summary>
    public double Size
    {
        get => (double)GetValue(SizeProperty);
        set => SetValue(SizeProperty, value);
    }

    protected override Size MeasureOverride(Size availableSize)
    {
        var size = Size is > 0 and var value ? value : Grid;
        return new Size(size, size);
    }

    protected override void OnRender(DrawingContext dc)
    {
        if (Foreground is null)
        {
            return;
        }

        var size = Size is > 0 and var value ? value : Grid;
        var scale = size / Grid;

        dc.PushTransform(new ScaleTransform(scale, scale));

        // 左下圆点
        dc.DrawEllipse(Foreground, null, DotCenter, DotRadius, DotRadius);

        // 弯折的引线
        var pen = new Pen(Foreground, StrokeWidth)
        {
            StartLineCap = PenLineCap.Round,
            EndLineCap = PenLineCap.Round,
            LineJoin = PenLineJoin.Round
        };
        pen.Freeze();

        var curve = new StreamGeometry();
        using (var ctx = curve.Open())
        {
            ctx.BeginFigure(CurveStart, isFilled: false, isClosed: false);
            ctx.BezierTo(CurveControl1, CurveControl2, CurveEnd, isStroked: true, isSmoothJoin: true);
            ctx.LineTo(LineEnd, isStroked: true, isSmoothJoin: true);
        }

        curve.Freeze();
        dc.DrawGeometry(null, pen, curve);

        // 箭头头
        var head = new StreamGeometry();
        using (var ctx = head.Open())
        {
            ctx.BeginFigure(ArrowTop, isFilled: false, isClosed: false);
            ctx.LineTo(ArrowTip, isStroked: true, isSmoothJoin: false);
            ctx.LineTo(ArrowBottom, isStroked: true, isSmoothJoin: false);
        }

        head.Freeze();
        dc.DrawGeometry(null, pen, head);

        dc.Pop();
    }
}