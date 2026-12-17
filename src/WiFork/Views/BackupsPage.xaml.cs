// BackupsPage.xaml.cs - 备份列表、手动备份、恢复

using System.Diagnostics;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using WiFork.Models;
using WiFork.Services;

namespace WiFork.Views;

public partial class BackupsPage : UserControl
{
    private static readonly Dictionary<string, string> ReasonLabels = new()
    {
        ["start"] = "开启前",
        ["stop"] = "关闭前",
        ["manual"] = "手动",
        ["restore"] = "恢复前",
        ["emergency"] = "急救"
    };

    private AppServices _services = null!;
    private MainWindow _window = null!;
    private List<BackupEntry> _backups = new();

    /// <summary>是否已经成功读过一次；用于区分「首次加载中」与「确实没有备份」。</summary>
    private bool _loaded;

    public BackupsPage()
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
        // 首次进入还没有任何数据时先给提示，避免一片空白
        if (!_loaded)
        {
            ShowLoading();
        }

        try
        {
            _backups = (await _services.Split.ListBackupsAsync()).ToList();
        }
        catch (BridgeException ex)
        {
            _services.Store.AppendLog($"读取备份列表失败：{ex.Message}");
            _backups = new List<BackupEntry>();
        }

        _loaded = true;
        Apply();
    }

    /// <summary>首次尚无数据时的占位提示。</summary>
    private void ShowLoading()
    {
        CountText.Text = "正在读取备份列表…";
        TableBox.Visibility = Visibility.Collapsed;
        EmptyBox.Visibility = Visibility.Visible;
        EmptyTitle.Text = "正在读取备份列表…";
        EmptyDesc.Text = "备份是按文件读取的，首次打开需要一点时间，读完会自动显示。";
    }

    private void Apply()
    {
        CountText.Text = $"共 {_backups.Count} 个备份";

        if (_backups.Count == 0)
        {
            TableBox.Visibility = Visibility.Collapsed;
            EmptyBox.Visibility = Visibility.Visible;
            EmptyTitle.Text = "还没有备份";
            EmptyDesc.Text = "每次开启与关闭分流前都会自动备份完整路由表，也可以点「立即备份」手动存一份";
        }
        else
        {
            BackupsList.ItemsSource = _backups.Select(RenderRow).ToList();
            TableBox.Visibility = Visibility.Visible;
            EmptyBox.Visibility = Visibility.Collapsed;
        }

        _window.SetSubtitle($"共 {_backups.Count} 个备份");
    }

    /// <summary>一行备份：文件 / 触发 / 条数 / 时间 / 恢复按钮。</summary>
    private FrameworkElement RenderRow(BackupEntry item)
    {
        var grid = new Grid { Height = 49 };

        AddColumn(grid, new GridLength(2, GridUnitType.Star));
        AddColumn(grid, new GridLength(1, GridUnitType.Star));
        AddColumn(grid, new GridLength(1, GridUnitType.Star));
        AddColumn(grid, new GridLength(1.4, GridUnitType.Star));
        AddColumn(grid, new GridLength(100));

        // 分隔线要跨满所有列，否则只画在第一列下方
        var separator = new Border
        {
            BorderBrush = (Brush)FindResource("StrokeBrush"),
            BorderThickness = new Thickness(0, 0, 0, 1)
        };
        Grid.SetColumnSpan(separator, 5);
        grid.Children.Add(separator);

        var reason = ReasonLabels.GetValueOrDefault(
            item.Reason,
            string.IsNullOrEmpty(item.Reason) ? "—" : item.Reason);

        AddCell(grid, 0, item.File);
        AddCell(grid, 1, reason);
        AddCell(grid, 2, item.Count.ToString());
        AddCell(grid, 3, FormatTime(item.CreatedAt));

        var restore = new Button
        {
            Style = (Style)FindResource("BtnSecondary"),
            Height = 28,
            Padding = new Thickness(10, 0, 10, 0),
            FontSize = 12,
            Tag = item.File,
            Content = BuildIconText("IconRestore", "恢复", 14),
            VerticalAlignment = VerticalAlignment.Center,
            HorizontalAlignment = HorizontalAlignment.Center
        };
        restore.Click += OnRestore;

        Grid.SetColumn(restore, 4);
        grid.Children.Add(restore);

        return grid;
    }

    /// <summary>图标 + 文字的按钮内容。</summary>
    private static StackPanel BuildIconText(string iconKey, string text, double iconSize)
    {
        var panel = new StackPanel { Orientation = Orientation.Horizontal };

        panel.Children.Add(new Controls.Icon
        {
            Data = (Geometry)Application.Current.FindResource(iconKey),
            Size = iconSize,
            Foreground = (Brush)Application.Current.FindResource("TextPrimaryBrush"),
            Margin = new Thickness(0, 0, 6, 0)
        });

        panel.Children.Add(new TextBlock { Text = text, VerticalAlignment = VerticalAlignment.Center });
        return panel;
    }

    private static void AddColumn(Grid grid, GridLength width)
    {
        grid.ColumnDefinitions.Add(new ColumnDefinition { Width = width });
    }

    /// <summary>单元格：首列（文件名）左对齐，其余列居中对齐。</summary>
    private void AddCell(Grid grid, int column, string text)
    {
        var cell = new TextBlock
        {
            Text = text,
            FontSize = 14,
            Foreground = (Brush)FindResource("TextPrimaryBrush"),
            VerticalAlignment = VerticalAlignment.Center,
            TextTrimming = TextTrimming.CharacterEllipsis,
            HorizontalAlignment = column == 0 ? HorizontalAlignment.Left : HorizontalAlignment.Center,
            TextAlignment = column == 0 ? TextAlignment.Left : TextAlignment.Center,
            Margin = column == 0 ? new Thickness(16, 0, 12, 0) : new Thickness(12, 0, 12, 0)
        };

        Grid.SetColumn(cell, column);
        grid.Children.Add(cell);
    }

    private static string FormatTime(string iso)
    {
        if (string.IsNullOrWhiteSpace(iso))
        {
            return "—";
        }

        return DateTime.TryParse(iso, out var time) ? time.ToLocalTime().ToString("yyyy-MM-dd HH:mm") : iso;
    }

    private async void OnCreate(object sender, RoutedEventArgs e)
    {
        CreateButton.IsEnabled = false;
        try
        {
            var backup = await _services.Split.CreateBackupAsync("manual");
            await RefreshAsync();
            MessageDialog.Show(
                "备份完成",
                $"已创建备份：{backup.File}\n共 {backup.Count} 条路由。",
                MessageKind.Success);
        }
        catch (Exception ex)
        {
            MessageDialog.Show("备份失败", ex.Message, MessageKind.Error);
        }
        finally
        {
            CreateButton.IsEnabled = true;
        }
    }

    private void OnOpenFolder(object sender, RoutedEventArgs e)
    {
        try
        {
            Directory.CreateDirectory(_services.Store.BackupDir);
            Process.Start(new ProcessStartInfo
            {
                FileName = _services.Store.BackupDir,
                UseShellExecute = true
            });
        }
        catch (Exception ex)
        {
            MessageDialog.Show("无法打开目录", ex.Message, MessageKind.Error);
        }
    }

    private async void OnRestore(object sender, RoutedEventArgs e)
    {
        var file = (sender as FrameworkElement)?.Tag as string;
        if (string.IsNullOrWhiteSpace(file))
        {
            return;
        }

        var confirmed = MessageDialog.Confirm(
            "恢复备份",
            $"确定用「{file}」覆盖当前路由表吗？\n\n当前路由表不会先备份，恢复后无法撤销。",
            MessageKind.Warning,
            okText: "恢复");

        if (!confirmed)
        {
            return;
        }

        try
        {
            await _services.Bridge.InvokeRawAsync("restore-backup", new { file });
            _services.Store.AppendLog($"恢复备份：{file}");
            await RefreshAsync();
            MessageDialog.Show("恢复完成", "备份已恢复。", MessageKind.Success);
        }
        catch (Exception ex)
        {
            MessageDialog.Show("恢复失败", ex.Message, MessageKind.Error);
        }
    }
}


