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

    /// <summary>
    /// 截图 / 自检模式（--shot、--probe-buttons、--self-test-caption）。
    /// 这类模式只是渲染界面，不能碰系统路由，也不能在退出时去删路由。
    /// </summary>
    public static bool IsAutomationMode { get; private set; }

    protected override async void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        DispatcherUnhandledException += OnDispatcherUnhandledException;
        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
        {
            TryLog($"未处理异常：{args.ExceptionObject}");
        };

        Services = AppServices.Create();

        // 自动化模式先认出来：后面窗口关闭与退出清理都要据此跳过真实路由操作
        IsAutomationMode = !string.IsNullOrEmpty(ReadArg("--shot"))
                           || !string.IsNullOrEmpty(ReadArg("--probe-buttons"))
                           || !string.IsNullOrEmpty(ReadArg("--self-test-caption"));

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

        // 后台预热网卡缓存：读网卡要起一次 PowerShell，提前读掉，首屏就不用等
        _ = Services.Split.PrewarmAsync();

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

        // --probe-buttons <文件>：写出三个标题栏按钮的屏幕坐标，供自动化点击测试使用
        var probeFile = ReadArg("--probe-buttons");
        if (!string.IsNullOrEmpty(probeFile))
        {
            await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.ApplicationIdle);
            MainWindowRef.WriteButtonProbe(probeFile);
        }

        // --self-test-caption <文件>：进程内触发三个标题栏按钮，记录状态变化后退出
        var captionFile = ReadArg("--self-test-caption");
        if (!string.IsNullOrEmpty(captionFile))
        {
            await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.ApplicationIdle);

            var lines = MainWindowRef.RunCaptionButtonSelfTest().ToList();

            // 附上按钮的可点击性与层级，这与状态变化是两件独立的事，都要看
            lines.Add(string.Empty);
            lines.AddRange(DescribeCaptionButtons());

            File.WriteAllLines(captionFile, lines);

            IsQuitting = true;
            Shutdown();
        }
    }

    /// <summary>描述三个标题栏按钮的可点击性、层级与父级。</summary>
    private static IEnumerable<string> DescribeCaptionButtons()
    {
        var window = MainWindowRef;
        if (window is null)
        {
            yield break;
        }

        yield return "按钮可点击性：";

        var buttons = new (string Name, System.Windows.Controls.Button Button)[]
        {
            ("最小化", window.MinimizeButton),
            ("最大化", window.MaximizeButton),
            ("关闭  ", window.CloseButton)
        };

        foreach (var (name, button) in buttons)
        {
            var chrome = System.Windows.Shell.WindowChrome.GetIsHitTestVisibleInChrome(button);
            var z = System.Windows.Controls.Panel.GetZIndex(button);
            var parent = System.Windows.Media.VisualTreeHelper.GetParent(button)?.GetType().Name ?? "无";
            yield return $"  {name}  chrome可点={chrome}  启用={button.IsEnabled}  可见={button.IsVisible}  ZIndex={z}  父级={parent}";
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

            // 规则页要额外核对网卡卡片的列间距，虚拟网卡默认折叠，这里展开测一次
            if (page == "rules")
            {
                MainWindowRef.RulesView.ExpandVirtual();
                MainWindowRef.UpdateLayout();
                await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.ApplicationIdle);

                File.WriteAllLines(
                    Path.Combine(dir, "rules-gaps.txt"),
                    MainWindowRef.RulesView.ReportCardGaps());
                File.WriteAllLines(
                    Path.Combine(dir, "rules-row.txt"),
                    MainWindowRef.RulesView.ReportRuleRowLayout());
                MainWindowRef.RenderToPng(Path.Combine(dir, "rules-expanded.png"));
            }

            // 首页要核对三个指标卡片的左右结构
            if (page == "home")
            {
                File.WriteAllLines(
                    Path.Combine(dir, "home-metrics.txt"),
                    MainWindowRef.HomeView.ReportMetricLayout());
            }
        }

        // 自定义提示 / 确认弹窗也各截一张
        await RenderMessageDialogsAsync(dir);

        // 托盘菜单是 Win32 原生菜单，由系统绘制，无法离线渲染成 PNG；
        // 这里改成把菜单项文案写进文本文件，便于核对条目与顺序。
        WriteTrayMenuReport(dir);

        // 亚克力的模糊由 DWM 合成，截图抓不到；把实际使用的透明度写成报告，
        // 用数值证明「内容区与侧栏的透明度是标题栏的 1/4」。
        WriteTransparencyReport(dir);

        // 标题栏被 WindowChrome 当成非客户区，按钮必须标记 IsHitTestVisibleInChrome，
        // 否则点击在系统层就被吞掉。这里把实际状态写出来，便于机器校验。
        WriteWindowChromeReport(dir);

        // 新增规则弹窗另外是一级界面，也截一张
        await RenderRuleDialogAsync(dir);

        // 系统托盘菜单只能抓屏幕：真弹一次，抓屏，再关掉
        WriteTrayMenuShot(dir);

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

            // 输入框首行可点性：占位层若拦了鼠标，第一行就输不进去
            File.WriteAllLines(Path.Combine(dir, "dialog-fields.txt"), dialog.ProbeFields());
            File.WriteAllLines(Path.Combine(dir, "dialog-geometry.txt"), dialog.ProbeGeometry());
            File.WriteAllLines(Path.Combine(dir, "dialog-backdrop.txt"), dialog.ReportBackdrop());
            dialog.UpdateLayout();

            var width = (int)Math.Ceiling(dialog.ActualWidth);
            var height = (int)Math.Ceiling(dialog.ActualHeight);
            if (width <= 0 || height <= 0)
            {
                TryLog($"弹窗尺寸异常：{width}x{height}");
                dialog.Close();
                return;
            }

            SaveWindow(dialog, width, height, Path.Combine(dir, "rule-dialog.png"));

            // 聚焦态：提示文字必须消失，否则光标压在提示上，看着就是错位
            foreach (var (name, focus) in new (string, Action)[]
                     {
                         ("rule-dialog-focus.png", dialog.FocusNameBox),
                         ("rule-dialog-focus-area.png", dialog.FocusTargetsBox)
                     })
            {
                focus();
                await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.ApplicationIdle);
                dialog.UpdateLayout();
                SaveWindow(dialog, width, height, Path.Combine(dir, name));
            }

            // 输入态：把提示文字原样写进去，出图和占位态比对墨迹位置
            dialog.FillWithPlaceholders();
            await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.ApplicationIdle);
            dialog.UpdateLayout();
            SaveWindow(dialog, width, height, Path.Combine(dir, "rule-dialog-typed.png"));

            // 长文本态：必须框内滚动，不许把窗口撑大
            var windowHeightBefore = dialog.ActualHeight;
            var boxHeightBefore = dialog.TargetsBoxHeight;
            dialog.FillTargetsWithManyLines(40);
            await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.ApplicationIdle);
            dialog.UpdateLayout();
            File.WriteAllLines(
                Path.Combine(dir, "dialog-scroll.txt"),
                dialog.ReportAreaScroll(windowHeightBefore, boxHeightBefore));
            SaveWindow(dialog, (int)Math.Ceiling(dialog.ActualWidth), (int)Math.Ceiling(dialog.ActualHeight),
                Path.Combine(dir, "rule-dialog-longtext.png"));

            dialog.Close();
        }
        catch (Exception ex)
        {
            TryLog($"弹窗截图失败：{ex.GetType().Name} {ex.Message} @ {ex.StackTrace?.Split('\n').FirstOrDefault()?.Trim()}");
        }
    }

    /// <summary>渲染自定义提示 / 确认弹窗，用于核对样式。</summary>
    private async Task RenderMessageDialogsAsync(string dir)
    {
        var cases = new (string File, string Title, string Message, MessageKind Kind, string Ok, string? Cancel)[]
        {
            ("message-info.png", "分流已开启", "写入 1 条路由", MessageKind.Success, "确定", null),
            ("message-confirm.png", "删除规则",
                "确定删除「测试」吗？\n\n如果分流正在运行，受影响的流量在下次开启前不会改变。",
                MessageKind.Warning, "删除", "取消"),
            ("message-error.png", "操作失败", "无法连接桥进程：拒绝访问。", MessageKind.Error, "确定", null)
        };

        foreach (var (file, title, message, kind, ok, cancel) in cases)
        {
            try
            {
                var dialog = MessageDialog.CreateForPreview(title, message, kind, ok, cancel);
                dialog.Show();

                await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.ApplicationIdle);
                dialog.UpdateLayout();

                var width = (int)Math.Ceiling(dialog.ActualWidth);
                var height = (int)Math.Ceiling(dialog.ActualHeight);
                if (width > 0 && height > 0)
                {
                    SaveWindow(dialog, width, height, Path.Combine(dir, file));
                }

                dialog.Close();
            }
            catch (Exception ex)
            {
                TryLog($"弹窗截图失败：{file} {ex.GetType().Name} {ex.Message}");
            }
        }
    }

    /// <summary>
    /// 真实弹出托盘菜单并抓屏。
    /// 系统菜单画在桌面上，不经过 WPF 渲染，只能抓屏幕才看得到真实外观。
    /// </summary>
    private void WriteTrayMenuShot(string dir)
    {
        var tray = MainWindowRef?.TrayRef;
        if (tray is null)
        {
            TryLog("托盘菜单抓屏失败：托盘服务未初始化");
            return;
        }

        // 抓屏必须在主窗口隐藏后进行，否则窗口会盖住菜单背景
        var wasVisible = MainWindowRef!.IsVisible;
        if (wasVisible)
        {
            MainWindowRef.Hide();
        }

        try
        {
            var lines = new List<string>();
            lines.AddRange(tray.CaptureMenuOnScreen(Path.Combine(dir, "tray-menu-screen.png"), active: false));
            File.WriteAllLines(Path.Combine(dir, "tray-menu-screen.txt"), lines);
        }
        catch (Exception ex)
        {
            TryLog($"托盘菜单抓屏失败：{ex.GetType().Name} {ex.Message}");
        }
        finally
        {
            if (wasVisible)
            {
                MainWindowRef.Show();
            }
        }
    }

    /// <summary>把窗口内容渲染成 PNG（不依赖屏幕，压缩包环境也能出图）。</summary>
    private static void SaveWindow(Window window, int width, int height, string path)
    {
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

        if (window.Content is System.Windows.Media.Visual root)
        {
            rtb.Render(root);
        }

        var encoder = new System.Windows.Media.Imaging.PngBitmapEncoder();
        encoder.Frames.Add(System.Windows.Media.Imaging.BitmapFrame.Create(rtb));

        using var stream = File.Create(path);
        encoder.Save(stream);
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
            "托盘右键菜单：Win32 原生 TrackPopupMenuEx，系统绘制外观，项图标走 MIIM_BITMAP",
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

        // 菜单图标导出成 PNG，便于单独核对外观
        try
        {
            tray.ExportMenuIcons(Path.Combine(dir, "tray-icons.png"));
            lines.Add("图标预览：tray-icons.png");
        }
        catch (Exception ex)
        {
            lines.Add($"图标预览导出失败：{ex.GetType().Name}");
        }

        // 全链路自检：把右键弹出时会走到的 P/Invoke 全跑一遍，
        // 避免再出现「DLL 声明写错，一点就 EntryPointNotFoundException」这种问题
        lines.Add(string.Empty);
        lines.AddRange(tray.SelfCheck());

        File.WriteAllLines(Path.Combine(dir, "tray-menu.txt"), lines);
    }

    /// <summary>
    /// 把 WindowChrome 的实际状态与三个标题栏按钮的可点击性写出来。
    /// 标题栏在 ExtendsContentIntoTitleBar 下属于非客户区，鼠标消息由系统优先处理；
    /// 只有标记了 IsHitTestVisibleInChrome 的元素才会收到点击。
    /// </summary>
    private void WriteWindowChromeReport(string dir)
    {
        if (MainWindowRef is null)
        {
            return;
        }

        var window = MainWindowRef;
        var chrome = System.Windows.Shell.WindowChrome.GetWindowChrome(window);

        var lines = new List<string>
        {
            "标题栏可点击性检查（ExtendsContentIntoTitleBar = True）",
            string.Empty,
            chrome is null
                ? "WindowChrome：未设置（无自定义 chrome 时按钮可直接点击）"
                : $"WindowChrome：CaptionHeight = {chrome.CaptionHeight}，"
                  + $"ResizeBorderThickness = {chrome.ResizeBorderThickness}",
            string.Empty,
            "按钮状态："
        };

        var buttons = new (string Name, System.Windows.Controls.Button Button)[]
        {
            ("最小化 MinimizeButton", window.MinimizeButton),
            ("最大化 MaximizeButton", window.MaximizeButton),
            ("关闭   CloseButton", window.CloseButton)
        };

        // z-order 与可见性：标题栏控件若在按钮之上，会把点击当成拖动窗口
        lines.Add(string.Empty);
        lines.Add("层级检查（Panel.ZIndex 越大越靠上，后声明的同级元素也靠上）：");

        foreach (var (name, button) in buttons)
        {
            var zIndex = System.Windows.Controls.Panel.GetZIndex(button);
            var parent = System.Windows.Media.VisualTreeHelper.GetParent(button);
            var parentType = parent?.GetType().Name ?? "无";
            lines.Add($"  {name}  ZIndex={zIndex}  父级={parentType}");
        }

        var allOk = true;

        foreach (var (name, button) in buttons)
        {
            var inChrome = System.Windows.Shell.WindowChrome.GetIsHitTestVisibleInChrome(button);
            var enabled = button.IsEnabled;
            var visible = button.IsVisible;

            // 真实命中测试：把按钮中心换算到窗口坐标，看命中的是谁
            var hit = "未命中";
            try
            {
                var center = button.TransformToAncestor(window)
                    .Transform(new Point(button.ActualWidth / 2, button.ActualHeight / 2));
                var result = System.Windows.Media.VisualTreeHelper.HitTest(window, center);

                if (result?.VisualHit is System.Windows.DependencyObject hitObject)
                {
                    // 命中的可能是按钮内部的 Path/Canvas，往上找 Button
                    var current = hitObject;
                    while (current is not null and not System.Windows.Controls.Button)
                    {
                        current = System.Windows.Media.VisualTreeHelper.GetParent(current);
                    }

                    hit = current is System.Windows.Controls.Button target
                        ? $"命中 {(ReferenceEquals(target, button) ? "本按钮" : "其它按钮")}"
                        : $"被 {hitObject.GetType().Name} 挡住";
                }
            }
            catch (Exception ex)
            {
                hit = $"命中测试失败 {ex.GetType().Name}";
            }

            var ok = inChrome && enabled && visible && hit == "命中 本按钮";
            allOk &= ok;

            lines.Add($"  {name}  可点击={inChrome}  启用={enabled}  可见={visible}  {hit}  判定={(ok ? "通过" : "不通过")}");
        }

        lines.Add(string.Empty);
        lines.Add($"整体判定：{(allOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add("说明：IsHitTestVisibleInChrome=False 时，点击会被系统当成拖动窗口，Click 事件永远不触发。");

        File.WriteAllLines(Path.Combine(dir, "window-chrome.txt"), lines);

        WriteLayoutReport(dir, window);
    }

    /// <summary>
    /// 滚动条位置与窗口图标检查。
    /// 滚动条必须贴住所在容器的内缘（不能浮在内容里），主页面滚动条还要顶到标题栏下沿。
    /// </summary>
    private static void WriteLayoutReport(string dir, Window window)
    {
        var taskbarIcon = ProbeTaskbarIcon(window);

        var lines = new List<string>
        {
            "滚动条位置与窗口图标检查",
            string.Empty,
            $"窗口尺寸：{window.ActualWidth:0} x {window.ActualHeight:0}",
            $"窗口图标：{(window.Icon is null ? "缺失（任务栏会退化成默认图标）" : "已设置")}",
            $"任务栏实际收到的图标：{(taskbarIcon.HasIcon ? "有（WM_GETICON 返回非 0 句柄）" : "没有（任务栏会显示空白或默认图标）")}",
            string.Empty,
            "滚动条（坐标相对窗口左上角，Right 越大越靠右）："
        };

        var bars = new List<string>();
        var allOk = window.Icon is not null && taskbarIcon.HasIcon;
        var vertical = 0;

        void Walk(System.Windows.DependencyObject node)
        {
            var count = System.Windows.Media.VisualTreeHelper.GetChildrenCount(node);
            for (var i = 0; i < count; i++)
            {
                var child = System.Windows.Media.VisualTreeHelper.GetChild(node, i);

                if (child is System.Windows.Controls.Primitives.ScrollBar bar && bar.IsVisible)
                {
                    var rect = bar.TransformToAncestor(window)
                        .TransformBounds(new Rect(0, 0, bar.ActualWidth, bar.ActualHeight));

                    // 往外找最近的 ScrollViewer，再找它的容器，判断右侧是否贴边
                    var owner = System.Windows.Media.VisualTreeHelper.GetParent(bar);
                    string ownerName = "?";
                    double containerRight = 0;
                    for (var up = 0; up < 6 && owner is not null; up++)
                    {
                        if (owner is System.Windows.Controls.ScrollViewer scroller)
                        {
                            ownerName = Describe(scroller);
                            var holder = System.Windows.Media.VisualTreeHelper.GetParent(scroller)
                                         as System.Windows.FrameworkElement;
                            if (holder is not null)
                            {
                                containerRight = holder.TransformToAncestor(window)
                                    .TransformBounds(new Rect(0, 0, holder.ActualWidth, holder.ActualHeight)).Right;
                            }

                            break;
                        }

                        owner = System.Windows.Media.VisualTreeHelper.GetParent(owner);
                    }

                    var isVertical = bar.Orientation == System.Windows.Controls.Orientation.Vertical;
                    var flush = !isVertical || Math.Abs(rect.Right - containerRight) < 0.5;
                    allOk &= flush;

                    if (isVertical)
                    {
                        vertical++;
                    }

                    bars.Add($"  {(isVertical ? "竖向" : "横向")}  归属={ownerName}");
                    bars.Add($"      左={rect.Left:0.#} 上={rect.Top:0.#} 右={rect.Right:0.#} 下={rect.Bottom:0.#}");
                    bars.Add($"      容器内缘={containerRight:0.#}  贴边={(flush ? "是" : "否")}");
                }

                Walk(child);
            }
        }

        Walk(window);

        lines.AddRange(bars);
        lines.Add(string.Empty);
        lines.Add($"竖向滚动条数量：{vertical}");
        lines.Add($"整体判定：{(allOk ? "通过" : "不通过")}");
        lines.Add(string.Empty);
        lines.Add("说明：某一项显示未贴边，就表示滚动条浮在内容里、没贴住容器右缘；主页面竖向滚动条上沿应为标题栏高度。");

        File.WriteAllLines(Path.Combine(dir, "layout.txt"), lines);
    }

    /// <summary>给控件起个能看懂的名字，方便在报告里定位。</summary>
    private static string Describe(System.Windows.DependencyObject node)
    {
        var name = (node as System.Windows.FrameworkElement)?.Name;
        return string.IsNullOrEmpty(name) ? node.GetType().Name : $"{node.GetType().Name}#{name}";
    }

    /// <summary>
    /// 问系统这个窗口到底有没有图标（WM_GETICON）。
    /// 只检查 Window.Icon 属性不够——句柄没送进窗口时任务栏依然是空白。
    /// </summary>
    private static (bool HasIcon, long Handle) ProbeTaskbarIcon(Window window)
    {
        const uint WM_GETICON = 0x007F;
        const int ICON_BIG = 1;

        try
        {
            var hwnd = new System.Windows.Interop.WindowInteropHelper(window).Handle;
            if (hwnd == IntPtr.Zero)
            {
                return (false, 0);
            }

            var handle = SendMessage(hwnd, WM_GETICON, (IntPtr)ICON_BIG, IntPtr.Zero).ToInt64();
            return (handle != 0, handle);
        }
        catch (Exception)
        {
            return (false, 0);
        }
    }

    [System.Runtime.InteropServices.DllImport("user32.dll", CharSet = System.Runtime.InteropServices.CharSet.Auto)]
    private static extern IntPtr SendMessage(IntPtr hWnd, uint msg, IntPtr wParam, IntPtr lParam);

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
        // 自动化模式不动系统路由：截图机可能不是管理员，删除必然卡在桥调用上
        if (!IsAutomationMode)
        {
            try
            {
                // 删路由要起一次 PowerShell。这里同步等，必须有超时：
                // 无超时的话桥进程一卡，整个进程就退不掉。
                var cleanup = Services.Split.CleanupAsync();
                if (!cleanup.Wait(TimeSpan.FromSeconds(8)))
                {
                    TryLog("退出清理超时，跳过");
                }
            }
            catch (Exception ex)
            {
                TryLog($"退出清理失败：{ex.Message}");
            }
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







