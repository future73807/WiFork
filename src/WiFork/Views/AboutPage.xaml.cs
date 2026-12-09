// AboutPage.xaml.cs - 主题、权限、行为开关、日志、关于

using System.Diagnostics;
using System.Windows;
using System.Windows.Controls;
using WiFork.Models;
using WiFork.Services;

namespace WiFork.Views;

public partial class AboutPage : UserControl
{
    private AppServices _services = null!;
    private MainWindow _window = null!;
    private bool _loaded;

    public AboutPage()
    {
        InitializeComponent();
    }

    public void Attach(AppServices services, MainWindow window)
    {
        _services = services;
        _window = window;

        VersionText.Text = "0.4.0";
        RuntimeText.Text = $".NET {Environment.Version} / {Environment.OSVersion.VersionString}";
        DataDirText.Text = _services.Store.DataDir;
    }

    public async Task RefreshAsync()
    {
        var settings = _services.Store.LoadConfig().Settings;

        _loaded = false;
        SelectByTag(ThemeCombo, settings.Theme);
        _loaded = true;

        MinimizeSwitch.IsChecked = settings.MinimizeToTray;
        BackupSwitch.IsChecked = settings.BackupBeforeChange;

        await RefreshAdminAsync();
        await RefreshLogAsync();
    }

    private static void SelectByTag(ComboBox combo, string tag)
    {
        foreach (var item in combo.Items)
        {
            if (item is ComboBoxItem comboItem && (comboItem.Tag as string) == tag)
            {
                combo.SelectedItem = item;
                return;
            }
        }

        combo.SelectedIndex = 0;
    }

    private static string CurrentTag(ComboBox combo)
    {
        return (combo.SelectedItem as ComboBoxItem)?.Tag as string ?? "system";
    }

    private async Task RefreshAdminAsync()
    {
        bool admin;
        try
        {
            var data = await _services.Bridge.InvokeRawAsync("is-admin");
            admin = data?["admin"]?.GetValue<bool>() == true;
        }
        catch (Exception ex)
        {
            _services.Store.AppendLog($"权限检查失败：{ex.Message}");
            admin = false;
        }

        AdminDesc.Text = admin
            ? "当前以管理员权限运行，可以正常开启与关闭分流"
            : "当前权限不足，无法写入系统路由表。点击右侧按钮重启授予管理员权限";

        AdminChip.Visibility = admin ? Visibility.Visible : Visibility.Collapsed;
        RelaunchButton.Visibility = admin ? Visibility.Collapsed : Visibility.Visible;
    }

    private async Task RefreshLogAsync()
    {
        var lines = int.TryParse(CurrentTag(LogLinesCombo), out var value) ? value : 200;

        try
        {
            var log = await Task.Run(() => _services.Store.ReadLog(lines));
            LogText.Text = log.Count > 0 ? string.Join("\n", log) : "暂无日志";
        }
        catch (Exception ex)
        {
            LogText.Text = $"读取日志失败：{ex.Message}";
        }
    }

    private async void OnRefreshLog(object sender, RoutedEventArgs e)
    {
        await RefreshLogAsync();
    }

    private void OnLogLinesChanged(object sender, SelectionChangedEventArgs e)
    {
        if (!_loaded)
        {
            return;
        }

        _ = RefreshLogAsync();
    }

    private void OnThemeChanged(object sender, SelectionChangedEventArgs e)
    {
        if (!_loaded)
        {
            return;
        }

        var config = _services.Store.LoadConfig();
        config.Settings.Theme = CurrentTag(ThemeCombo);
        _services.Store.SaveConfig(config);

        App.ApplyTheme(config.Settings.Theme);
        _services.Store.AppendLog($"主题已切换为 {config.Settings.Theme}");
    }

    private void OnMinimizeChanged(object sender, RoutedEventArgs e)
    {
        if (!_loaded)
        {
            return;
        }

        var config = _services.Store.LoadConfig();
        config.Settings.MinimizeToTray = MinimizeSwitch.IsChecked == true;
        _services.Store.SaveConfig(config);
        _services.Store.AppendLog($"关闭窗口最小化到托盘：{config.Settings.MinimizeToTray}");
    }

    private void OnBackupChanged(object sender, RoutedEventArgs e)
    {
        if (!_loaded)
        {
            return;
        }

        var config = _services.Store.LoadConfig();
        config.Settings.BackupBeforeChange = BackupSwitch.IsChecked == true;
        _services.Store.SaveConfig(config);
        _services.Store.AppendLog($"变更前自动备份：{config.Settings.BackupBeforeChange}");
    }

    /// <summary>以管理员身份重启自身。</summary>
    private void OnRelaunchAdmin(object sender, RoutedEventArgs e)
    {
        try
        {
            var processPath = Environment.ProcessPath;
            if (string.IsNullOrEmpty(processPath))
            {
                MessageBox.Show("无法定位程序路径。", "重新授权失败", MessageBoxButton.OK, MessageBoxImage.Error);
                return;
            }

            Process.Start(new ProcessStartInfo
            {
                FileName = processPath,
                UseShellExecute = true,
                Verb = "runas"
            });

            App.IsQuitting = true;
            Application.Current.Shutdown();
        }
        catch (Exception ex)
        {
            MessageBox.Show($"重新授权失败：{ex.Message}", "错误", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }
}


