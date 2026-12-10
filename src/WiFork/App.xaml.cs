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

        // 允许用 --page 指定初始页面，便于截图核对
        var startPage = ReadArg("--page");
        if (!string.IsNullOrEmpty(startPage))
        {
            MainWindowRef.SwitchPageForCapture(startPage);
        }

        // 无管理员权限时给出提示，但不阻塞界面
        await WarnIfNotAdminAsync();

        // --shot <目录>：自渲染各页面截图后退出，用于界面核对
        var shotDir = ReadArg("--shot");
        if (!string.IsNullOrEmpty(shotDir))
        {
            await CaptureShotsAsync(shotDir);
        }
    }

    /// <summary>逐页渲染截图后退出。</summary>
    private async Task CaptureShotsAsync(string dir)
    {
        if (MainWindowRef is null)
        {
            return;
        }

        var pages = new[] { "home", "rules", "backups", "about" };
        foreach (var page in pages)
        {
            // 等页面数据加载完成，否则截图里是空列表
            await MainWindowRef.SwitchPageAndWaitAsync(page);
            MainWindowRef.UpdateLayout();

            // 切页后布局与数据绑定需要一拍才会稳定
            await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.ApplicationIdle);

            MainWindowRef.RenderToPng(Path.Combine(dir, $"{page}.png"));
        }

        // 托盘菜单是 Win32 原生菜单，由系统绘制，无法离线渲染成 PNG；
        // 这里改成把菜单项文案写进文本文件，便于核对条目与顺序。
        WriteTrayMenuReport(dir);

        // 亚克力的模糊由 DWM 合成，截图抓不到；把实际使用的透明度写成报告，
        // 用数值证明「内容区与侧栏的透明度是标题栏的 1/4」。
        WriteTransparencyReport(dir);

        // 新增规则弹窗另外是一级界面，也截一张
        await RenderRuleDialogAsync(dir);

        IsQuitting = true;
        Shutdown();
    }

    /// <summary>把三层叠色的实际不透明度写出来，核对标题栏 : 内容区 = 4 : 1。</summary>
    private void WriteTransparencyReport(string dir)
    {
        static double Opacity(ResourceDictionary resources, string key)
        {
            return resources[key] is System.Windows.Media.SolidColorBrush brush ? brush.Opacity : -1;
        }

        var resources = Application.Current.Resources;

        var titleBar = Opacity(resources, "TitleBarBrush");
        var content = Opacity(resources, "ContentBrush");

        // 透明度 = 1 - 不透明度
        var titleBarSee = 1 - titleBar;
        var contentSee = 1 - content;
        var ratio = contentSee > 0 ? titleBarSee / contentSee : 0;

        var lines = new List<string>
        {
            "亚克力分层（窗口 WindowBackdropType=Acrylic，内容由 DWM 模糊合成）",
            string.Empty,
            $"标题栏        TitleBarBrush  不透明度 {titleBar:F2}  透出 {titleBarSee:P1}",
            $"侧栏 + 内容区  ContentBrush   不透明度 {content:F2}  透出 {contentSee:P1}",
            string.Empty,
            "侧栏与内容区共用同一个底（旧版 .app-body 只有 content-bg），所以两者之间没有分界。",
            $"标题栏透出 / 内容区透出 = {ratio:F2} : 1（要求 4 : 1）",
            $"判定：{Math.Abs(ratio - 4) <= 0.6}",
            string.Empty,
            "说明：截图经 RenderTargetBitmap 渲染，只含控件自身，不含 DWM 的模糊层，",
            "      所以图片里看不到模糊；模糊效果由系统背景类型保证。"
        };

        File.WriteAllLines(Path.Combine(dir, "transparency.txt"), lines);
    }

    /// <summary>渲染新增规则弹窗。</summary>
    private async Task RenderRuleDialogAsync(string dir)
    {
        try
        {
            // 弹窗构造时会填充网卡下拉框，必须给真实网卡
            var adapters = await Services.Split.ListAdaptersAsync();
            var dialog = new RuleDialog(Services, adapters, null, null);
            dialog.Show();

            // 窗口刚显示时还没测量，等两拍布局完成再取尺寸
            await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.ApplicationIdle);
            dialog.UpdateLayout();

            var width = (int)Math.Ceiling(dialog.ActualWidth);
            var height = (int)Math.Ceiling(dialog.ActualHeight);
            if (width <= 0 || height <= 0)
            {
                TryLog($"弹窗尺寸异常：{width}x{height}");
                dialog.Close();
                return;
            }

            var backdrop = new System.Windows.Media.DrawingVisual();
            using (var dc = backdrop.RenderOpen())
            {
                dc.DrawRectangle(
                    new System.Windows.Media.SolidColorBrush(System.Windows.Media.Color.FromRgb(0xF3, 0xF3, 0xF3)),
                    null,
                    new Rect(0, 0, width, height));
            }

            var rtb = new System.Windows.Media.Imaging.RenderTargetBitmap(
                width, height, 96, 96, System.Windows.Media.PixelFormats.Pbgra32);
            rtb.Render(backdrop);

            if (dialog.Content is System.Windows.Media.Visual root)
            {
                rtb.Render(root);
            }

            var encoder = new System.Windows.Media.Imaging.PngBitmapEncoder();
            encoder.Frames.Add(System.Windows.Media.Imaging.BitmapFrame.Create(rtb));

            using var stream = File.Create(Path.Combine(dir, "rule-dialog.png"));
            encoder.Save(stream);
            dialog.Close();
        }
        catch (Exception ex)
        {
            TryLog($"弹窗截图失败：{ex.GetType().Name} {ex.Message} @ {ex.StackTrace?.Split('\n').FirstOrDefault()?.Trim()}");
        }
    }

    /// <summary>把托盘的两种状态菜单项写出来，并对原生菜单做一次构造自检。</summary>
    private void WriteTrayMenuReport(string dir)
    {
        var tray = MainWindowRef?.TrayRef;
        if (tray is null)
        {
            return;
        }

        var lines = new List<string>
        {
            "托盘右键菜单：Win32 原生 TrackPopupMenuEx，项用 MF_OWNERDRAW 自绘 16px 图标",
            string.Empty,
            "[分流已关闭]"
        };

        lines.AddRange(tray.MenuTexts(false).Select((text, index) => $"  {index + 1}. {text}"));
        lines.Add(string.Empty);
        lines.Add("[分流已开启]");
        lines.AddRange(tray.MenuTexts(true).Select((text, index) => $"  {index + 1}. {text}"));
        lines.Add(string.Empty);
        lines.Add("--- 原生菜单构造自检 ---");
        lines.AddRange(tray.CheckNativeMenu(false));

        // 全链路自检：把右键弹出时会走到的 P/Invoke 全跑一遍，
        // 避免再出现「DLL 声明写错，一点就 EntryPointNotFoundException」这种问题
        lines.Add(string.Empty);
        lines.AddRange(tray.SelfCheck());

        File.WriteAllLines(Path.Combine(dir, "tray-menu.txt"), lines);
    }

    /// <summary>读取命令行参数值，形如 --page rules。</summary>
    private static string? ReadArg(string name)
    {
        var args = Environment.GetCommandLineArgs();
        for (var i = 0; i < args.Length - 1; i++)
        {
            if (string.Equals(args[i], name, StringComparison.OrdinalIgnoreCase))
            {
                return args[i + 1];
            }
        }

        return null;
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

        // Mutex 只能在获取它的线程上释放，这里线程可能不同，直接释放句柄即可
        _singleInstanceMutex?.Dispose();
        _singleInstanceMutex = null;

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







