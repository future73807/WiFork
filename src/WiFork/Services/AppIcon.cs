// AppIcon.cs - 窗口图标
// 显式给每个窗口挂上 app.ico，任务栏与 Alt+Tab 才会显示正确的图标；
// 不依赖窗口类的默认图标（改过标题栏与背景后默认图标可能取不到）。

using System;
using System.Windows.Media.Imaging;

namespace WiFork.Services;

/// <summary>窗口图标加载。</summary>
public static class AppIcon
{
    private static BitmapFrame? _cached;

    /// <summary>主图标（app.ico）。加载失败返回 null，窗口沿用系统默认。</summary>
    public static BitmapFrame? Window
    {
        get
        {
            if (_cached is not null)
            {
                return _cached;
            }

            try
            {
                // OnLoad：读完即释放文件句柄，避免占用 %APPDATA% 下的 ico
                _cached = BitmapFrame.Create(
                    new Uri(AppPaths.IconIco),
                    BitmapCreateOptions.None,
                    BitmapCacheOption.OnLoad);
            }
            catch (Exception)
            {
                _cached = null;
            }

            return _cached;
        }
    }
}
