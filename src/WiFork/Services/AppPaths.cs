// AppPaths.cs - 程序资源与数据目录定位
// 发布产物只有一个 exe：桥脚本与图标全部内嵌为程序集资源，
// 首次使用时解压到 %APPDATA%\WiFork\{bridge,assets}，之后直接复用。

using System.IO;
using System.Reflection;

namespace WiFork.Services;

/// <summary>数据目录、桥脚本与图标文件位置。</summary>
public static class AppPaths
{
    private const string ResourcePrefix = "WiFork.Res.";

    private static readonly Lazy<string> DataDir = new(() =>
    {
        // 与既有 Electron 版本一致：%APPDATA%\WiFork
        var appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        var dir = Path.Combine(appData, "WiFork");
        Directory.CreateDirectory(dir);
        return dir;
    });

    private static readonly Lazy<string> BridgeDir = new(() =>
    {
        var dir = Path.Combine(Data, "bridge");
        Directory.CreateDirectory(dir);
        return dir;
    });

    private static readonly Lazy<string> AssetDir = new(() =>
    {
        var dir = Path.Combine(Data, "assets");
        Directory.CreateDirectory(dir);
        return dir;
    });

    public static string Data => DataDir.Value;

    /// <summary>PowerShell 桥脚本路径（已解压到数据目录）。</summary>
    public static string BridgeScript
    {
        get
        {
            var target = Path.Combine(BridgeDir.Value, "WiForkBridge.ps1");
            EnsureResource("WiForkBridge.ps1", target);
            return target;
        }
    }

    public static string IconIco
    {
        get
        {
            var target = Path.Combine(AssetDir.Value, "app.ico");
            EnsureResource("app.ico", target);
            return target;
        }
    }

    public static string IconOnIco
    {
        get
        {
            var target = Path.Combine(AssetDir.Value, "app-on.ico");
            EnsureResource("app-on.ico", target);
            return target;
        }
    }

    /// <summary>按当前 DPI 挑选最合适的托盘位图。</summary>
    public static string TrayIcon(bool active, double scaleFactor)
    {
        var prefix = active ? "tray-active" : "tray-idle";
        var size = scaleFactor >= 1.75 ? 32 : scaleFactor >= 1.4 ? 24 : scaleFactor >= 1.1 ? 20 : 16;
        var name = $"{prefix}-{size}.png";
        var target = Path.Combine(AssetDir.Value, name);
        EnsureResource(name, target);
        return target;
    }

    /// <summary>把内嵌资源写到目标路径；内容一致就跳过，避免每次启动都写盘。</summary>
    private static void EnsureResource(string name, string target)
    {
        var assembly = Assembly.GetExecutingAssembly();
        using var stream = assembly.GetManifestResourceStream(ResourcePrefix + name);

        if (stream is null)
        {
            throw new FileNotFoundException($"缺少内嵌资源：{name}");
        }

        using var buffer = new MemoryStream();
        stream.CopyTo(buffer);
        var content = buffer.ToArray();

        if (File.Exists(target) && File.ReadAllBytes(target).AsSpan().SequenceEqual(content))
        {
            return;
        }

        // 先写临时文件再替换，避免半截文件
        var temp = target + ".tmp";
        File.WriteAllBytes(temp, content);
        File.Move(temp, target, overwrite: true);
    }
}