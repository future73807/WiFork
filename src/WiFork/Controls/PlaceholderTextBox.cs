// PlaceholderTextBox.cs - 带占位提示的输入框
//
// 为什么自己写：Wpf.Ui 的 TextBox 在「多行 + MinHeight」组合下，
// 占位层会把第一行的点击吃掉，表现就是第一行输不进去。
// 这里占位层固定 IsHitTestVisible=False，且文本非空即隐藏，不会干扰输入。

using System.Windows;
using System.Windows.Controls;

namespace WiFork.Controls;

/// <summary>带占位提示的文本输入框，单行与多行通用。</summary>
public sealed class PlaceholderTextBox : TextBox
{
    public static readonly DependencyProperty PlaceholderProperty = DependencyProperty.Register(
        nameof(Placeholder),
        typeof(string),
        typeof(PlaceholderTextBox),
        new FrameworkPropertyMetadata(string.Empty));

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
}