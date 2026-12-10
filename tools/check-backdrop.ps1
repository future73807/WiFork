# check-backdrop.ps1 - 读取窗口的 DWM 背景类型，确认亚克力真的生效
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class DwmCheck {
    [DllImport("dwmapi.dll")]
    public static extern int DwmGetWindowAttribute(IntPtr hwnd, int attr, out int value, int size);
}
"@

$proc = Get-Process WiFork -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $proc) { Write-Output "NO PROCESS"; exit 1 }
$proc.Refresh()
$handle = $proc.MainWindowHandle

# DWMWA_SYSTEMBACKDROP_TYPE = 38；1=None 2=Mica 3=Acrylic 4=Tabbed
$backdrop = 0
$hr = [DwmCheck]::DwmGetWindowAttribute($handle, 38, [ref]$backdrop, 4)
$names = @{ 0 = 'Auto'; 1 = 'None'; 2 = 'Mica'; 3 = 'Acrylic'; 4 = 'Tabbed' }
Write-Output "BACKDROP_HR=$hr BACKDROP=$backdrop ($($names[$backdrop]))"

# DWMWA_USE_IMMERSIVE_DARK_MODE = 20
$dark = 0
$null = [DwmCheck]::DwmGetWindowAttribute($handle, 20, [ref]$dark, 4)
Write-Output "DARKMODE=$dark"
