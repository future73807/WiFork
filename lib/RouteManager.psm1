# RouteManager.psm1 - WiFork 分流路由核心模块
# 作用：把指定 IP / 网段 / 域名的流量强制指向 WLAN 网关，其余流量保持原网卡
# 依赖：PowerShell 5.1+，需管理员权限（新增/删除路由）

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# ---------------------------------------------------------------- P/Invoke

if (-not ('WiFork.Native' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

namespace WiFork
{
    public static class Native
    {
        // 查询访问某个目的地址时 Windows 实际会走哪张网卡（返回 InterfaceIndex）
        [DllImport("iphlpapi.dll", SetLastError = true)]
        public static extern int GetBestInterfaceEx(byte[] pDestAddr, out int pdwBestIfIndex);
    }
}
'@
}

# ---------------------------------------------------------------- 基础工具

function Test-Admin {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Write-SplitLog {
    param(
        [Parameter(Mandatory)] $Context,
        [Parameter(Mandatory)] [string] $Message,
        [ValidateSet('INFO', 'WARN', 'ERROR')] [string] $Level = 'INFO'
    )

    $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
    $line = "[$stamp] [$Level] $Message"

    $logDir = Join-Path $Context.Root 'logs'
    if (-not (Test-Path $logDir)) {
        New-Item -ItemType Directory -Path $logDir -Force | Out-Null
    }
    $logFile = Join-Path $logDir ("split-route-" + (Get-Date -Format 'yyyyMMdd') + ".log")
    Add-Content -Path $logFile -Value $line -Encoding utf8

    switch ($Level) {
        'WARN'  { Write-Host $line -ForegroundColor Yellow }
        'ERROR' { Write-Host $line -ForegroundColor Red }
        default { Write-Host $line -ForegroundColor DarkGray }
    }
}

function Get-WlanAdapter {
    # 物理无线网卡（NdisPhysicalMedium = 9 为 Native 802.11）
    $adapter = Get-NetAdapter -Physical |
        Where-Object { $_.Status -eq 'Up' -and $_.NdisPhysicalMedium -eq 9 } |
        Select-Object -First 1
    if (-not $adapter) {
        throw '未找到已连接的 WLAN 网卡，请先连上 WiFi'
    }
    return $adapter
}

function Get-ConfigValue {
    # 严格模式下直接读不存在的属性会报错，统一走这里
    param(
        $InputObject,
        [Parameter(Mandatory)] [string] $Name,
        $Default = $null
    )

    if ($null -eq $InputObject) { return $Default }
    $prop = $InputObject.PSObject.Properties[$Name]
    if ($null -eq $prop -or $null -eq $prop.Value) { return $Default }
    return $prop.Value
}

function Get-WiredAdapter {
    # 有线网卡：物理介质 0（Unspecified）、14（802.3）等，排除无线 9、蓝牙 10
    $exclude = 'WLAN', '蓝牙网络连接', 'aTrustVNIC', '本地连接'
    $adapter = Get-NetAdapter -Physical |
        Where-Object {
            $_.Status -eq 'Up' -and
            $_.NdisPhysicalMedium -ne 9 -and
            $_.NdisPhysicalMedium -ne 10 -and
            $exclude -notcontains $_.Name -and
            $_.InterfaceDescription -notmatch 'Virtual|VMware|VPN|TAP'
        } |
        Select-Object -First 1
    return $adapter
}

function Get-BestInterfaceIndex {
    param([Parameter(Mandatory)] [string] $IPAddress)

    $bytes = [System.Net.IPAddress]::Parse($IPAddress).GetAddressBytes()
    if ($bytes.Length -ne 4) {
        throw "当前只支持 IPv4 目的地址：$IPAddress"
    }

    # sockaddr_in：family(2) + port(2) + addr(4) + zero(8)
    $sockaddr = New-Object byte[] 16
    $sockaddr[0] = 2
    [Array]::Copy($bytes, 0, $sockaddr, 4, 4)

    $bestIndex = 0
    $rc = [WiFork.Native]::GetBestInterfaceEx($sockaddr, [ref] $bestIndex)
    if ($rc -ne 0) {
        throw "GetBestInterfaceEx 调用失败，返回码 $rc"
    }
    return $bestIndex
}

function Test-TcpPort {
    param(
        [Parameter(Mandatory)] [string] $Address,
        [Parameter(Mandatory)] [int] $Port,
        [int] $TimeoutMs = 1500
    )

    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $task = $client.ConnectAsync($Address, $Port)
        if (-not $task.Wait($TimeoutMs)) { return $false }
        return $client.Connected
    }
    catch {
        return $false
    }
    finally {
        $client.Dispose()
    }
}

# ---------------------------------------------------------------- 上下文

function Get-SplitContext {
    param([Parameter(Mandatory)] [string] $ConfigPath)

    if (-not (Test-Path $ConfigPath)) {
        throw "配置文件不存在：$ConfigPath"
    }

    $config = Get-Content -Path $ConfigPath -Raw -Encoding utf8 | ConvertFrom-Json
    $root = Split-Path -Parent (Resolve-Path $ConfigPath).Path

    $wlan = Get-WlanAdapter
    $ipConfig = Get-NetIPConfiguration -InterfaceIndex $wlan.InterfaceIndex
    $gateway = $ipConfig.IPv4DefaultGateway.NextHop
    if (-not $gateway) {
        throw "WLAN 网卡（$($wlan.Name)）没有默认网关，请检查 WiFi 是否已获取地址"
    }

    $stateDir = Join-Path $root '.state'
    if (-not (Test-Path $stateDir)) {
        New-Item -ItemType Directory -Path $stateDir -Force | Out-Null
    }

    # persist = 写入 PersistentStore，重启后路由仍在
    $persist = $false
    if ($config.PSObject.Properties['persist']) {
        $persist = [bool] $config.persist
    }

    # 规则默认启用；显式写 enabled=false 才会跳过
    foreach ($rule in $config.rules) {
        if (-not $rule.PSObject.Properties['enabled']) {
            $rule | Add-Member -NotePropertyName 'enabled' -NotePropertyValue $true -Force
        }
    }

    return [pscustomobject]@{
        Root        = $root
        ConfigPath  = (Resolve-Path $ConfigPath).Path
        Config      = $config
        Wlan        = $wlan
        Gateway     = $gateway
        Persist     = $persist
        StateFile   = (Join-Path $stateDir 'managed-routes.json')
    }
}

# ---------------------------------------------------------------- 目标解析

function Get-RulePrefixes {
    param(
        [Parameter(Mandatory)] $Context,
        [Parameter(Mandatory)] $Rule
    )

    $prefixes = New-Object System.Collections.Generic.List[string]
    $ruleType = [string] (Get-ConfigValue -InputObject $Rule -Name 'type')

    switch ($ruleType) {
        'ip' {
            foreach ($item in $Rule.targets) {
                [System.Net.IPAddress]::Parse($item) | Out-Null
                $prefixes.Add("$item/32")
            }
        }
        'cidr' {
            foreach ($item in $Rule.targets) {
                if ($item -notmatch '^\d{1,3}(\.\d{1,3}){3}/\d{1,2}$') {
                    throw "规则 $($Rule.name) 的网段格式不对：$item"
                }
                $prefixes.Add($item)
            }
        }
        'domain' {
            foreach ($item in $Rule.targets) {
                $addresses = @()
                try {
                    $addresses = [System.Net.Dns]::GetHostAddresses($item)
                }
                catch {
                    Write-SplitLog -Context $Context -Level WARN -Message "域名解析失败：$item（$($_.Exception.Message)）"
                    continue
                }
                $ipv4 = @($addresses | Where-Object { $_.AddressFamily -eq 'InterNetwork' })
                if ($ipv4.Count -eq 0) {
                    Write-SplitLog -Context $Context -Level WARN -Message "域名无 IPv4 解析结果：$item"
                    continue
                }
                foreach ($address in $ipv4) {
                    $perfixItem = "$($address.IPAddressToString)/32"
                    if (-not $prefixes.Contains($perfixItem)) {
                        $prefixes.Add($perfixItem)
                    }
                }
            }
        }
        default {
            throw "规则 $($Rule.name) 的 type 不支持：$ruleType（只支持 ip / cidr / domain）"
        }
    }

    return $prefixes
}

function Get-ManagedPrefixes {
    param([Parameter(Mandatory)] $Context)

    if (-not (Test-Path $Context.StateFile)) {
        return @()
    }
    $raw = Get-Content -Path $Context.StateFile -Raw -Encoding utf8
    if ([string]::IsNullOrWhiteSpace($raw)) {
        return @()
    }

    $state = ConvertFrom-Json $raw
    if (-not $state.PSObject.Properties['prefixes']) {
        return @()
    }
    if ($null -eq $state.prefixes) {
        return @()
    }
    return @($state.prefixes | ForEach-Object { [string] $_ })
}

function Save-ManagedPrefixes {
    param(
        [Parameter(Mandatory)] $Context,
        [string[]] $Prefixes
    )

    $payload = [pscustomobject]@{
        updated  = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
        wlan     = $Context.Wlan.Name
        gateway  = $Context.Gateway
        persist  = [bool] $Context.Persist
        prefixes = @($Prefixes | Where-Object { $_ } | ForEach-Object { [string] $_ } | Sort-Object -Unique)
    }
    $payload | ConvertTo-Json -Depth 4 | Set-Content -Path $Context.StateFile -Encoding utf8
}

function Get-SplitRouteMetric {
    param([Parameter(Mandatory)] $Context)

    if ($Context.Config.PSObject.Properties['routeMetric']) {
        return [int] $Context.Config.routeMetric
    }
    return 1
}

function Add-ManagedRoute {
    param(
        [Parameter(Mandatory)] $Context,
        [Parameter(Mandatory)] [string] $Prefix
    )

    $common = @{
        DestinationPrefix = $Prefix
        InterfaceIndex    = $Context.Wlan.InterfaceIndex
        NextHop           = $Context.Gateway
        RouteMetric       = (Get-SplitRouteMetric -Context $Context)
    }

    New-NetRoute @common -PolicyStore ActiveStore | Out-Null
    if ($Context.Persist) {
        New-NetRoute @common -PolicyStore PersistentStore | Out-Null
    }
}

function Remove-ManagedRoute {
    param(
        [Parameter(Mandatory)] $Context,
        [Parameter(Mandatory)] [string] $Prefix
    )

    $removed = 0
    $wlanIndex = $Context.Wlan.InterfaceIndex

    $active = @(Get-NetRoute -DestinationPrefix $Prefix -ErrorAction SilentlyContinue |
        Where-Object { $_.InterfaceIndex -eq $wlanIndex -and "$($_.Protocol)" -eq 'NetMgmt' })
    if ($active.Count -gt 0) {
        $active | Remove-NetRoute -Confirm:$false
        $removed += $active.Count
    }

    # PersistentStore 里的条目不会被上面那条删掉，必须单独清，否则重启后重现
    $persistent = @(Get-NetRoute -PolicyStore PersistentStore -DestinationPrefix $Prefix -ErrorAction SilentlyContinue |
        Where-Object { $_.InterfaceIndex -eq $wlanIndex })
    if ($persistent.Count -gt 0) {
        $persistent | Remove-NetRoute -PolicyStore PersistentStore -Confirm:$false
        $removed += $persistent.Count
    }

    return $removed
}

# ---------------------------------------------------------------- 查询状态

function Get-SplitStatus {
    param(
        [Parameter(Mandatory)] $Context,
        [switch] $IncludeDisabled
    )

    $rows = @()
    foreach ($rule in $Context.Config.rules) {
        if (-not $rule.enabled -and -not $IncludeDisabled) { continue }

        $prefixes = @()
        try {
            $prefixes = @(Get-RulePrefixes -Context $Context -Rule $rule)
        }
        catch {
            Write-SplitLog -Context $Context -Level ERROR -Message $_.Exception.Message
        }

        foreach ($prefix in $prefixes) {
            $routes = @(Get-NetRoute -DestinationPrefix $prefix -ErrorAction SilentlyContinue)
            $onWlan = @($routes | Where-Object { $_.InterfaceIndex -eq $Context.Wlan.InterfaceIndex })

            $hostPart = ($prefix -split '/')[0]
            $bestIndex = $null
            if ($prefix -match '/32$') {
                try { $bestIndex = Get-BestInterfaceIndex -IPAddress $hostPart } catch { $bestIndex = $null }
            }

            $currentPath = '未知'
            if ($bestIndex -ne $null) {
                $adapter = Get-NetAdapter -InterfaceIndex $bestIndex -ErrorAction SilentlyContinue
                $currentPath = if ($adapter) { $adapter.Name } else { "if#$bestIndex" }
            }

            $rows += [pscustomobject]@{
                规则     = $rule.name
                启用     = [bool] $rule.enabled
                目标     = $prefix
                已走WLAN = ($onWlan.Count -gt 0)
                实际网卡 = $currentPath
                路由条数 = $routes.Count
            }
        }
    }
    return $rows
}

function Test-SplitPath {
    param(
        [Parameter(Mandatory)] $Context,
        [switch] $TcpCheck
    )

    $rows = @()
    $port = 0
    $timeoutMs = 1500
    if ($Context.Config.verify) {
        if ($Context.Config.verify.PSObject.Properties['tcpPort']) { $port = [int] $Context.Config.verify.tcpPort }
        if ($Context.Config.verify.PSObject.Properties['tcpTimeoutMs']) { $timeoutMs = [int] $Context.Config.verify.tcpTimeoutMs }
    }

    foreach ($rule in $Context.Config.rules) {
        if (-not $rule.enabled) { continue }

        $prefixes = @()
        try {
            $prefixes = @(Get-RulePrefixes -Context $Context -Rule $rule)
        }
        catch {
            Write-SplitLog -Context $Context -Level ERROR -Message $_.Exception.Message
            continue
        }

        foreach ($prefix in $prefixes) {
            $hostPart = ($prefix -split '/')[0]
            $bestIndex = $null
            $viaWlan = $false
            try {
                $bestIndex = Get-BestInterfaceIndex -IPAddress $hostPart
                $viaWlan = ($bestIndex -eq $Context.Wlan.InterfaceIndex)
            }
            catch {
                Write-SplitLog -Context $Context -Level WARN -Message $_.Exception.Message
            }

            $tcpResult = $null
            $rulePort = 0
            if ($rule.PSObject.Properties['tcpPort']) { $rulePort = [int] $rule.tcpPort }
            if ($rulePort -le 0) { $rulePort = $port }

            if ($TcpCheck -and $rulePort -gt 0 -and $prefix -match '/32$') {
                $tcpResult = Test-TcpPort -Address $hostPart -Port $rulePort -TimeoutMs $timeoutMs
            }

            $rows += [pscustomobject]@{
                规则     = $rule.name
                目标     = $prefix
                走WLAN   = $viaWlan
                TCP端口  = if ($rulePort -gt 0) { $rulePort } else { '-' }
                TCP连通  = $tcpResult
            }
        }
    }
    return $rows
}

# ---------------------------------------------------------------- 增删路由

function Invoke-SplitSync {
    param(
        [Parameter(Mandatory)] $Context,
        [switch] $Force
    )

    $wlanIndex = $Context.Wlan.InterfaceIndex

    $desired = [ordered]@{}
    $results = @()

    foreach ($rule in $Context.Config.rules) {
        if (-not $rule.enabled) { continue }

        $prefixes = @()
        try {
            $prefixes = @(Get-RulePrefixes -Context $Context -Rule $rule)
        }
        catch {
            Write-SplitLog -Context $Context -Level ERROR -Message $_.Exception.Message
            $results += [pscustomobject]@{ 规则 = $rule.name; 目标 = '-'; 结果 = '解析失败'; 说明 = $_.Exception.Message }
            continue
        }

        foreach ($prefix in $prefixes) {
            if (-not $desired.Contains($prefix)) {
                $desired[$prefix] = $rule.name
            }

            $routes = @(Get-NetRoute -DestinationPrefix $prefix -ErrorAction SilentlyContinue |
                Where-Object { "$($_.Protocol)" -eq 'NetMgmt' })
            $onWlan = @($routes | Where-Object { $_.InterfaceIndex -eq $wlanIndex })
            $elsewhere = @($routes | Where-Object { $_.InterfaceIndex -ne $wlanIndex })

            # 已有同名路由指向别的网卡：默认不动，避免覆盖别人手工配置
            if ($elsewhere.Count -gt 0 -and -not $Force) {
                $names = ($elsewhere | ForEach-Object {
                    $adapter = Get-NetAdapter -InterfaceIndex $_.InterfaceIndex -ErrorAction SilentlyContinue
                    if ($adapter) { $adapter.Name } else { "if#$($_.InterfaceIndex)" }
                }) -join ','
                Write-SplitLog -Context $Context -Level WARN -Message "$prefix 已存在指向 $names 的路由，跳过（加 -Force 可替换）"
                $results += [pscustomobject]@{ 规则 = $rule.name; 目标 = $prefix; 结果 = '冲突跳过'; 说明 = "已指向 $names" }
                continue
            }

            if ($elsewhere.Count -gt 0) {
                $elsewhere | Remove-NetRoute -Confirm:$false
                Write-SplitLog -Context $Context -Level INFO -Message "$prefix 移除原路由（$($elsewhere.Count) 条）"
            }

            if ($onWlan.Count -eq 0) {
                Add-ManagedRoute -Context $Context -Prefix $prefix
                $persistText = if ($Context.Persist) { '，已持久化' } else { '' }
                Write-SplitLog -Context $Context -Level INFO -Message "已添加路由 $prefix -> $($Context.Gateway)（WLAN $($Context.Wlan.Name)$persistText）"
                $results += [pscustomobject]@{ 规则 = $rule.name; 目标 = $prefix; 结果 = '已添加'; 说明 = "经由 $($Context.Gateway)$persistText" }
            }
            else {
                $results += [pscustomobject]@{ 规则 = $rule.name; 目标 = $prefix; 结果 = '已存在'; 说明 = '无需变更' }
            }
        }
    }

    # 清理上次留下、本次已不需要的路由（例如域名解析结果变了）
    $previous = @(Get-ManagedPrefixes -Context $Context)
    $stale = @($previous | Where-Object { -not $desired.Contains($_) })
    foreach ($prefix in $stale) {
        $removedCount = Remove-ManagedRoute -Context $Context -Prefix $prefix
        if ($removedCount -gt 0) {
            Write-SplitLog -Context $Context -Level INFO -Message "清理过期路由 $prefix"
        }
    }

    Save-ManagedPrefixes -Context $Context -Prefixes @($desired.Keys)
    return $results
}

function Remove-SplitRoutes {
    param([Parameter(Mandatory)] $Context)

    # 历史状态 + 当前配置解析结果取并集，保证即使 DNS 变了也能清干净
    $prefixes = New-Object 'System.Collections.Generic.List[string]'
    foreach ($prefix in @(Get-ManagedPrefixes -Context $Context)) {
        if ($prefix -and -not $prefixes.Contains([string] $prefix)) { $prefixes.Add([string] $prefix) }
    }

    foreach ($rule in $Context.Config.rules) {
        try {
            foreach ($prefix in @(Get-RulePrefixes -Context $Context -Rule $rule)) {
                if (-not $prefixes.Contains([string] $prefix)) { $prefixes.Add([string] $prefix) }
            }
        }
        catch {
            Write-SplitLog -Context $Context -Level WARN -Message "目标解析失败，跳过：$($_.Exception.Message)"
        }
    }

    $removed = 0
    foreach ($prefix in $prefixes) {
        $count = Remove-ManagedRoute -Context $Context -Prefix $prefix
        if ($count -gt 0) {
            $removed += $count
            Write-SplitLog -Context $Context -Level INFO -Message "已删除路由 $prefix（$count 条）"
        }
    }

    if (Test-Path $Context.StateFile) {
        Remove-Item -Path $Context.StateFile -Force
    }
    return $removed
}

Export-ModuleMember -Function Test-Admin, Write-SplitLog, Get-WlanAdapter, Get-WiredAdapter, Get-BestInterfaceIndex, Test-TcpPort,
    Get-SplitContext, Get-RulePrefixes, Get-SplitStatus, Test-SplitPath, Invoke-SplitSync, Remove-SplitRoutes,
    Add-ManagedRoute, Remove-ManagedRoute, Save-ManagedPrefixes, Get-ConfigValue
