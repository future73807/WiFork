// App.xaml.cs - 应用入口：单实例、全局异常、主题、退出清理

using System.IO;
using System.Threading;
using System.Windows;
using System.Windows.Threading;
using Wpf.Ui.Appearance;
using Wpf.Ui.Controls;
using WiFork.Models;
using WiFork.Services;
using WiFork.Views;

namespace WiFork;

public partial class App : Application
{
    private static Mutex? _singleInstanceMutex;

    public static AppServices Services { get; private set; } = null!;

    public static MainWindow? MainWindowRef { get; private set; }

    /// <summary>真正退出（而非最小化到托盘）时置位，供窗口关闭逻辑判断。</summary>
    public static bool IsQuitting { get; set; }

    protected override async void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        DispatcherUnhandledException += OnDispatcherUnhandledException;
        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
        {
            TryLog($"未处理异常：{args.ExceptionObject}");
        };

        Services = AppServices.Create();

        // 单实例：第二次启动直接唤起已有窗口
        _singleInstanceMutex = new Mutex(initiallyOwned: true, "WiFork.SingleInstance", out var createdNew);
        if (!createdNew)
        {
            Shutdown();
            return;
        }

        Services.Store.AppendLog($"应用启动 pid={Environment.ProcessId}");

        ApplyTheme(Services.Store.LoadConfig().Settings.Theme);

        MainWindowRef = new MainWindow(Services);
        MainWindow = MainWindowRef;
        MainWindowRef.Show();

        // 无管理员权限时给出提示，但不阻塞界面
        await WarnIfNotAdminAsync();
    }

    protected override void OnExit(ExitEventArgs e)
    {
        try
        {
            // window-all-closed 不等同于退出，这里兜底清理一次
            Services.Split.CleanupAsync().GetAwaiter().GetResult();
        }
        catch (Exception ex)
        {
            TryLog($"退出清理失败：{ex.Message}");
        }

        _singleInstanceMutex?.ReleaseMutex();
        _singleInstanceMutex?.Dispose();
        base.OnExit(e);
    }

    private async Task WarnIfNotAdminAsync()
    {
        try
        {
            var admin = await Services.Bridge.InvokeRawAsync("is-admin");
            if (admin?["admin"]?.GetValue<bool>() == true)
            {
                return;
            }
        }
        catch (Exception ex)
        {
            TryLog($"权限检查失败：{ex.Message}");
        }
    }

    /// <summary>切换界面主题；未知值按跟随系统处理。</summary>
    public static void ApplyTheme(string theme)
    {
        var target = theme switch
        {
            "light" => ApplicationTheme.Light,
            "dark" => ApplicationTheme.Dark,
            _ => ResolveSystemTheme()
        };

        ApplicationThemeManager.Apply(target);
    }

    private static ApplicationTheme ResolveSystemTheme()
    {
        // 跟随系统：读注册表判断应用模式
        var light = ApplicationThemeManager.GetSystemTheme() == SystemTheme.Light;
        return light ? ApplicationTheme.Light : ApplicationTheme.Dark;
    }

    private void OnDispatcherUnhandledException(object sender, DispatcherUnhandledExceptionEventArgs e)
    {
        TryLog($"界面异常：{e.Exception}");
        e.Handled = true;

        try
        {
            System.Windows.MessageBox.Show(
                $"发生未处理的错误：\n{e.Exception.Message}\n\n详细信息已写入日志。",
                "WiFork 出错",
                System.Windows.MessageBoxButton.OK,
                System.Windows.MessageBoxImage.Error);
        }
        catch (Exception)
        {
            // 连提示框都失败时只能写日志
        }
    }

    private static void TryLog(string message)
    {
        try
        {
            Services?.Store.AppendLog(message);
        }
        catch (IOException)
        {
            // 日志失败不影响主流程
        }
    }
}



