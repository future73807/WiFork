<#
.SYNOPSIS
    WiFork - 连接有线网络时，让指定 IP / 网段 / 域名走 WLAN

.DESCRIPTION
    原理：不修改有线网络本身，也不做 HTTP 代理，而是在系统路由表里为目标地址
    添加 /32（或自定义网段）明细路由，下一跳指向 WLAN 网关。明细路由优先于
    以太网默认路由，因此只有目标地址的流量切到 WiFi，其余流量保持有线。
    覆盖全部端口（数据库、远程桌面等同样生效），这是它比 HTTP 代理更强的地方。

.EXAMPLE
    .\WiFork.ps1 status             查看每条规则当前走哪张网卡
    .\WiFork.ps1 on                 按配置添加路由
    .\WiFork.ps1 on -Force          已有指向其他网卡的同名路由时替换掉
    .\WiFork.ps1 test -TcpCheck     验证走向，并测试配置里的 TCP 端口
    .\WiFork.ps1 off                删除本程序管理的全部路由
    .\WiFork.ps1 on -Once -TcpCheck 加完即验，验证后立刻删除（临时查一次）
    .\WiFork.ps1 watch              常驻监听：插网线自动启用，拔网线自动清理
#>
[CmdletBinding()]
param(
    [ValidateSet('status', 'on', 'off', 'test', 'watch')]
    [string] $Action = 'status',

    [string] $ConfigPath,

    [switch] $Force,
    [switch] $Once,
    [switch] $TcpCheck,
    [switch] $Elevated
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# PS 5.1 中 param 默认值里 $PSScriptRoot 为空，必须在这里补
if (-not $PSBoundParameters.ContainsKey('ConfigPath') -or [string]::IsNullOrWhiteSpace($ConfigPath)) {
    $ConfigPath = Join-Path $PSScriptRoot 'network-rules.json'
}

Import-Module (Join-Path $PSScriptRoot 'lib\RouteManager.psm1') -Force

# ---------------------------------------------------------------- 提权

function Test-CanRunElevated {
    # 返回 $true 表示当前已提权且能复用它；返回 $false 表示外面已有 UAC 弹窗在等（避免二次弹窗）
    try {
        $current = Get-CimInstance -ClassName Win32_Process -Filter "ProcessId = $PID"
        $boot = (Get-CimInstance -ClassName Win32_OperatingSystem).LastBootUpTime
        $started = $current.CreationDate
        if ($started -and $boot -and $started -gt $boot) {
            return $false
        }
    }
    catch {
        # 查不到就乐观处理，首次运行即被取消时会再弹一次，用户可见可取消
    }
    return $true
}

$scriptPath = $PSCommandPath
if (-not $scriptPath) {
    $scriptPath = Join-Path $PSScriptRoot 'WiFork.ps1'
}

if (-not (Test-Admin)) {
    $needElevate = -not $Elevated -and (Test-CanRunElevated)
    if ($needElevate) {
        $argList = @(
            '-NoProfile'
            '-ExecutionPolicy', 'Bypass'
            '-File', "`"$scriptPath`""
            '-Action', $Action
            '-ConfigPath', "`"$ConfigPath`""
            '-Elevated'
        )
        if ($Force) { $argList += '-Force' }
        if ($Once) { $argList += '-Once' }
        if ($TcpCheck) { $argList += '-TcpCheck' }

        Write-Host '需要管理员权限，正在请求提权...' -ForegroundColor Yellow
        Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $argList
        exit
    }

    Write-Host '当前不是管理员权限，且无法再次提权。请右键 PowerShell -> 以管理员身份运行。' -ForegroundColor Red
    exit 1
}

# ---------------------------------------------------------------- 主流程

try {
    $context = Get-SplitContext -ConfigPath $ConfigPath
}
catch {
    Write-Host "初始化失败：$($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

Write-SplitLog -Context $context -Message "action=$Action wlan=$($context.Wlan.Name) gw=$($context.Gateway) config=$($context.ConfigPath)"

switch ($Action) {
    'on' {
        $syncResult = @(Invoke-SplitSync -Context $context -Force:$Force)
        $syncResult | Format-Table -AutoSize | Out-String | Write-Host

        if ($Once) {
            $pathResult = @(Test-SplitPath -Context $context -TcpCheck:$TcpCheck)
            $pathResult | Format-Table -AutoSize | Out-String | Write-Host
            $count = Remove-SplitRoutes -Context $context
            Write-SplitLog -Context $context -Message "-Once：已临时删除 $count 条路由"
            Write-Host "临时路由已清理（$count 条）。" -ForegroundColor Yellow
        }
        else {
            Write-Host "路由已生效。撤销请执行：.\WiFork.ps1 off" -ForegroundColor Green
        }
    }

    'off' {
        $count = Remove-SplitRoutes -Context $context
        Write-SplitLog -Context $context -Message "off：删除 $count 条路由"
        Write-Host "已删除 $count 条路由。" -ForegroundColor Green
    }

    'status' {
        $statusResult = @(Get-SplitStatus -Context $context -IncludeDisabled)
        if ($statusResult.Count -eq 0) {
            Write-Host '没有可显示的规则。' -ForegroundColor Yellow
        }
        else {
            $statusResult | Format-Table -AutoSize | Out-String | Write-Host
        }
    }

    'test' {
        $pathResult = @(Test-SplitPath -Context $context -TcpCheck:$TcpCheck)
        $pathResult | Format-Table -AutoSize | Out-String | Write-Host

        $bad = @($pathResult | Where-Object { -not $_.走WLAN })
        if ($bad.Count -gt 0) {
            Write-Host "有 $($bad.Count) 个目标未走 WLAN，请检查规则是否已应用（.\WiFork.ps1 on）。" -ForegroundColor Yellow
        }
        else {
            Write-Host '全部目标已走 WLAN。' -ForegroundColor Green
        }
    }

    'watch' {
        # watch 只关心一件事：有线通的时候把目标流量切到 WiFi，有线断的时候把路由撤掉
        $interval = 15
        $watchSeconds = 0
        if ($context.Config.PSObject.Properties['watch']) {
            $watchConfig = $context.Config.watch
            if ($watchConfig.PSObject.Properties['intervalSeconds']) {
                $interval = [int] $watchConfig.intervalSeconds
            }
            if ($watchConfig.PSObject.Properties['durationSeconds']) {
                $watchSeconds = [int] $watchConfig.durationSeconds
            }
        }

        $applied = $false
        $deadline = $null
        if ($watchSeconds -gt 0) {
            $deadline = (Get-Date).AddSeconds($watchSeconds)
        }

        Write-Host "监听已启动，每 $interval 秒检查一次。Ctrl+C 退出（退出时会自动清理路由）。" -ForegroundColor Cyan

        try {
            while ($true) {
                $wired = Get-WiredAdapter
                $wiredUp = ($null -ne $wired)

                if ($wiredUp -and -not $applied) {
                    Write-Host "检测到有线网卡 $($wired.Name) 已连接，应用分流路由。" -ForegroundColor Green
                    Invoke-SplitSync -Context $context -Force:$Force | Out-Null
                    $applied = $true
                }
                elseif (-not $wiredUp -and $applied) {
                    Write-Host '有线网卡已断开，清理分流路由。' -ForegroundColor Yellow
                    Remove-SplitRoutes -Context $context | Out-Null
                    $applied = $false
                }

                if ($deadline -and (Get-Date) -ge $deadline) {
                    Write-Host '监听时长已到，退出。' -ForegroundColor Cyan
                    break
                }

                Start-Sleep -Seconds $interval
            }
        }
        finally {
            # Ctrl+C 或异常退出时必须把路由带走，避免留下指向 WiFi 的孤儿路由
            if ($applied) {
                $count = Remove-SplitRoutes -Context $context
                Write-SplitLog -Context $context -Message "watch 退出：删除 $count 条路由"
                Write-Host "已清理 $count 条路由。" -ForegroundColor Yellow
            }
        }
    }
}
