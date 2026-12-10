// Toggle.cs - 开关控件
// 旧版用的是 Fluent 的 switch，尺寸 40x20、圆角 10、滑块直径 14。
// WPF-UI 的 ToggleSwitch 尺寸与它不一致，这里自绘一个，尺寸与旧版逐像素一致。

using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Media;

namespace WiFork.Controls;

/// <summary>与旧版一致的开关：轨道 40x20，圆角 10，滑块直径 14。</summary>
public sealed class Toggle : ButtonBase
{
    private const double TrackWidth = 40;
    private const double TrackHeight = 20;
    private const double ThumbSize = 14;
    private const double ThumbInset = 3;

    public static readonly DependencyProperty IsOnProperty = DependencyProperty.Register(
        nameof(IsOn),
        typeof(bool),
        typeof(Toggle),
        new FrameworkPropertyMetadata(false, FrameworkPropertyMetadataOptions.AffectsRender));

    public static readonly DependencyProperty OffTrackProperty = DependencyProperty.Register(
        nameof(OffTrack),
        typeof(Brush),
        typeof(Toggle),
        new FrameworkPropertyMetadata(null, FrameworkPropertyMetadataOptions.AffectsRender));

    public static readonly DependencyProperty OnTrackProperty = DependencyProperty.Register(
        nameof(OnTrack),
        typeof(Brush),
        typeof(Toggle),
        new FrameworkPropertyMetadata(null, FrameworkPropertyMetadataOptions.AffectsRender));

    public static readonly DependencyProperty ThumbProperty = DependencyProperty.Register(
        nameof(Thumb),
        typeof(Brush),
        typeof(Toggle),
        new FrameworkPropertyMetadata(Brushes.White, FrameworkPropertyMetadataOptions.AffectsRender));

    public Toggle()
    {
        // 交给外层布局撑尺寸，点击区域与轨道一致
        Height = TrackHeight;
        Width = TrackWidth;
        Cursor = Cursors.Arrow;
        Focusable = false;

        OffTrack ??= new SolidColorBrush(Color.FromRgb(0xC8, 0xC8, 0xC8));
        OnTrack ??= new SolidColorBrush(Color.FromRgb(0x0F, 0x6C, 0xBD));
    }

    public bool IsOn
    {
        get => (bool)GetValue(IsOnProperty);
        set => SetValue(IsOnProperty, value);
    }

    /// <summary>关态轨道色（旧版是 #C8C8C8）。</summary>
    public Brush? OffTrack
    {
        get => (Brush?)GetValue(OffTrackProperty);
        set => SetValue(OffTrackProperty, value);
    }

    /// <summary>开态轨道色（旧版是强调色 #0F6CBD）。</summary>
    public Brush? OnTrack
    {
        get => (Brush?)GetValue(OnTrackProperty);
        set => SetValue(OnTrackProperty, value);
    }

    public Brush Thumb
    {
        get => (Brush)GetValue(ThumbProperty);
        set => SetValue(ThumbProperty, value);
    }

    protected override void OnClick()
    {
        IsOn = !IsOn;
        base.OnClick();
    }

    protected override Size MeasureOverride(Size availableSize) => new(TrackWidth, TrackHeight);

    protected override void OnRender(DrawingContext dc)
    {
        var track = IsOn ? OnTrack : OffTrack;
        if (track is null)
        {
            return;
        }

        // 轨道
        var radius = TrackHeight / 2;
        dc.DrawRoundedRectangle(track, null,
            new Rect(0, 0, TrackWidth, TrackHeight), radius, radius);

        // 滑块：关态贴左，开态贴右，垂直居中
        var offset = IsOn
            ? TrackWidth - ThumbSize - ThumbInset
            : ThumbInset;

        var thumbCenter = new Point(offset + ThumbSize / 2, TrackHeight / 2);
        dc.DrawEllipse(Thumb, null, thumbCenter, ThumbSize / 2, ThumbSize / 2);
    }
}