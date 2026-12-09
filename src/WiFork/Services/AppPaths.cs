// AppPaths.cs - 程序资源与数据目录定位

using System.IO;

namespace WiFork.Services;

/// <summary>
/// 资源目录与数据目录。
/// 单文件发布时程序目录是解压后的临时目录，资源必须随包复制，
/// 这里以 AppContext.BaseDirectory 为基准查找。
/// </summary>
public static class AppPaths
{
    private static readonly Lazy<string> BaseDir = new(() => AppContext.BaseDirectory);

    private static readonly Lazy<string> DataDir = new(() =>
    {
        // 与既有 Electron 版本一致：%APPDATA%\WiFork
        var appData = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        var dir = Path.Combine(appData, "WiFork");
        Directory.CreateDirectory(dir);
        return dir;
    });

    public static string Base => BaseDir.Value;

    public static string Data => DataDir.Value;

    /// <summary>PowerShell 桥脚本路径。</summary>
    public static string BridgeScript => Resolve("bridge", "WiForkBridge.ps1")
        ?? Path.Combine(Base, "bridge", "WiForkBridge.ps1");

    public static string IconIco => Resolve("assets", "app.ico")
        ?? Resolve("assets", "icon.ico")
        ?? Path.Combine(Base, "assets", "icon.ico");

    public static string IconOnIco => Resolve("assets", "app-on.ico")
        ?? Resolve("assets", "icon-on.ico")
        ?? Path.Combine(Base, "assets", "icon-on.ico");

    /// <summary>按当前 DPI 挑选最合适的托盘位图。</summary>
    public static string TrayIcon(bool active, double scaleFactor)
    {
        var prefix = active ? "tray-active" : "tray-idle";
        var size = scaleFactor >= 1.75 ? 32 : scaleFactor >= 1.4 ? 24 : scaleFactor >= 1.1 ? 20 : 16;
        return Resolve("assets", $"{prefix}-{size}.png") ?? Path.Combine(Base, "assets", $"{prefix}-{size}.png");
    }

    private static string? Resolve(string folder, string file)
    {
        // 发布目录旁边；以及回退到仓库布局（开发时直接从 bin 目录运行）
        var candidates = new[]
        {
            Path.Combine(Base, folder, file),
            Path.Combine(Base, "..", "..", "..", "..", folder, file),
            Path.Combine(Base, "..", "..", "..", "assets", file)
        };

        foreach (var candidate in candidates)
        {
            if (File.Exists(candidate))
            {
                return Path.GetFullPath(candidate);
            }
        }

        return null;
    }
}

