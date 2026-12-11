// MessageDialog.xaml.cs - 自定义提示 / 确认弹窗

using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using UiFluentWindow = Wpf.Ui.Controls.FluentWindow;
using WiFork.Services;

namespace WiFork.Views;

/// <summary>弹窗语义：决定图标、图标底色与按钮文案。</summary>
public enum MessageKind
{
    /// <summary>普通提示。</summary>
    Info,

    /// <summary>操作成功。</summary>
    Success,

    /// <summary>警告，或需要二次确认。</summary>
    Warning,

    /// <summary>失败。</summary>
    Error
}

public partial class MessageDialog : UiFluentWindow
{
    private bool _confirmed;

    public MessageDialog()
    {
        InitializeComponent();

        // 任务栏 / Alt+Tab 图标，与主窗口一致
        if (AppIcon.Window is not null)
        {
            Icon = AppIcon.Window;
        }
    }

    /// <summary>只有「确定」的提示框。</summary>
    public static void Show(
        string title,
        string message,
        MessageKind kind = MessageKind.Info,
        Window? owner = null,
        string okText = "确定")
    {
        var dialog = Create(title, message, kind, okText, cancelText: null);
        dialog.ShowDialogFor(owner);
    }

    /// <summary>「取消 / 确定」的确认框，返回 true 表示用户点了确定。</summary>
    public static bool Confirm(
        string title,
        string message,
        MessageKind kind = MessageKind.Warning,
        Window? owner = null,
        string okText = "确定",
        string cancelText = "取消")
    {
        var dialog = Create(title, message, kind, okText, cancelText);
        dialog.ShowDialogFor(owner);
        return dialog._confirmed;
    }

    /// <summary>
    /// 构造一个用于截图核对实例（不弹出）。
    /// </summary>
    public static MessageDialog CreateForPreview(
        string title,
        string message,
        MessageKind kind,
        string okText = "确定",
        string? cancelText = "取消")
    {
        return Create(title, message, kind, okText, cancelText);
    }

    private static MessageDialog Create(string title, string message, MessageKind kind, string okText, string? cancelText)
    {
        var dialog = new MessageDialog();

        dialog.Title = title;
        dialog.DialogTitle.Text = title;

        // 标题就是这句话时不再重复一遍，正文只留说明
        if (string.Equals(title, FirstLine(message), StringComparison.Ordinal))
        {
            dialog.MessageHeadline.Text = string.Empty;
            dialog.MessageHeadline.Visibility = Visibility.Collapsed;
            dialog.MessageBody.Text = message;
            dialog.MessageBody.Margin = new Thickness(0);
        }
        else
        {
            dialog.MessageHeadline.Text = FirstLine(message);
            dialog.MessageBody.Text = Rest(message);
            dialog.MessageBody.Visibility = dialog.MessageBody.Text.Length == 0
                ? Visibility.Collapsed
                : Visibility.Visible;
        }

        var (icon, foreground, background) = kind switch
        {
            MessageKind.Success => ("IconCheckmark", "OkBrush", "OkSoftBrush"),
            MessageKind.Warning => ("IconWarning", "WarnBrush", "WarnSoftBrush"),
            MessageKind.Error => ("IconWarning", "BadBrush", "BadSoftBrush"),
            _ => ("IconShield", "AccentBrush", "AccentSoftBrush")
        };

        dialog.BadgeIcon.Data = (Geometry)dialog.FindResource(icon);
        dialog.BadgeIcon.Foreground = (Brush)dialog.FindResource(foreground);
        dialog.IconBadge.Background = (Brush)dialog.FindResource(background);

        dialog.OkButton.Content = okText;

        if (cancelText is null)
        {
            dialog.CancelButton.Visibility = Visibility.Collapsed;
        }
        else
        {
            dialog.CancelButton.Content = cancelText;
        }

        return dialog;
    }

    private void ShowDialogFor(Window? owner)
    {
        // 没有显式 owner 时用主窗口，弹窗才会居中在它上面
        var host = owner ?? Application.Current?.MainWindow;

        if (host is not null && host.IsVisible && !ReferenceEquals(host, this))
        {
            Owner = host;
            ShowDialog();
            return;
        }

        // 没有可用 owner（如启动早期报错）时退回普通窗口显示
        ShowDialog();
    }

    /// <summary>第一行的内容，通常是那句话本身。</summary>
    private static string FirstLine(string text)
    {
        var index = text.IndexOf('\n');
        return (index < 0 ? text : text[..index]).Trim();
    }

    /// <summary>第一行之后的部分，作为补充说明。</summary>
    private static string Rest(string text)
    {
        var index = text.IndexOf('\n');
        return index < 0 ? string.Empty : text[(index + 1)..].Trim();
    }

    private void OnOk(object sender, RoutedEventArgs e)
    {
        _confirmed = true;
        Close();
    }

    private void OnCancel(object sender, RoutedEventArgs e)
    {
        _confirmed = false;
        Close();
    }

    private void OnKeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.Escape)
        {
            _confirmed = false;
            Close();
        }
    }

    /// <summary>标题栏拖动：只拖动窗口，点按钮不触发。</summary>
    private void OnTitleBarMouseDown(object sender, MouseButtonEventArgs e)
    {
        if (e.ChangedButton != MouseButton.Left || FindAncestor<System.Windows.Controls.Button>(e.OriginalSource as DependencyObject) is not null)
        {
            return;
        }

        try
        {
            DragMove();
        }
        catch (InvalidOperationException)
        {
            // 鼠标已抬起时会抛，忽略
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
}
