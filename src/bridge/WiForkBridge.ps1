# WiForkBridge.ps1 - 供 Electron 调用的 JSON 桥
# 约定：stdout 不输出业务内容，结果写入 -ResultFile；任何异常都折叠为 ok:false
# 依赖：PowerShell 5.1+，写操作需要管理员权限

[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $Action,
    [string] $Payload,
    [string] $ResultFile,
    [string] $DataDir
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# DataDir 由主进程传入（打包后是 %APPDATA%\WiFork）。
# 未传时退回桥脚本所在目录，便于开发态调试。
$script:Root = Split-Path -Parent $PSScriptRoot
if ([string]::IsNullOrWhiteSpace($DataDir)) {
    $script:BackupDir = Join-Path $script:Root 'backups'
    $script:LogFile = Join-Path $script:Root 'logs\bridge.log'
}
else {
    $script:BackupDir = Join-Path $DataDir 'backups'
    $script:LogFile = Join-Path $DataDir 'logs\bridge.log'
}

# ---------------------------------------------------------------- 输出

function Write-Result {
    param($Object)

    # 直接用 ConvertTo-Json；调用方已保证集合是 object[]（PS5.1 对单元素数组会降级，故一律 ToArray）
    $json = ConvertTo-Json -InputObject $Object -Depth 12 -Compress
    if ([string]::IsNullOrWhiteSpace($json)) { $json = '{"ok":false,"error":"empty result"}' }

    if ($ResultFile) {
        $dir = Split-Path -Parent $ResultFile
        if ($dir -and -not (Test-Path $dir)) {
            New-Item -ItemType Directory -Path $dir -Force | Out-Null
        }
        [System.IO.File]::WriteAllText($ResultFile, $json, (New-Object System.Text.UTF8Encoding($false)))
    }
    else {
        try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
        Write-Output $json
    }
}

# 递归把泛型集合转成 object[]，避免 ConvertTo-Json 的类型推断问题
function ConvertTo-CleanObject {    param($InputObject)

    if ($null -eq $InputObject) { return $null }

    if ($InputObject -is [System.Collections.IDictionary]) {
        $map = [ordered]@{}
        foreach ($key in $InputObject.Keys) {
            $map[[string] $key] = ConvertTo-CleanObject $InputObject[$key]
        }
        return [pscustomobject] $map
    }

    if ($InputObject -is [string] -or $InputObject -is [ValueType]) { return $InputObject }

    if ($InputObject -is [System.Collections.IEnumerable] -and -not ($InputObject -is [pscustomobject])) {
        $items = New-Object System.Collections.ArrayList
        foreach ($item in $InputObject) {
            [void] $items.Add((ConvertTo-CleanObject $item))
        }
        return $items.ToArray()
    }

    if ($InputObject -is [pscustomobject]) {
        $map = [ordered]@{}
        foreach ($prop in $InputObject.PSObject.Properties) {
            $map[$prop.Name] = ConvertTo-CleanObject $prop.Value
        }
        return [pscustomobject] $map
    }

    return $InputObject
}

function Write-BridgeLog {
    param([string] $Message)
    try {
        $dir = Split-Path -Parent $script:LogFile
        if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
        $stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
        Add-Content -Path $script:LogFile -Value "[$stamp] $Message" -Encoding utf8
    }
    catch { }
}

function Ok {
    param($Data)
    Write-Result ([pscustomobject]@{ ok = $true; data = $Data })
}
function Fail {
    param([string] $Message, [string] $Code = 'ERROR')
    Write-BridgeLog "FAIL[$Code] $Message"
    $detail = ''
    if ($script:LastError) {
        $detail = $script:LastError
    }
    Write-Result ([pscustomobject]@{ ok = $false; error = $Message; code = $Code; detail = $detail })
}

# ---------------------------------------------------------------- 基础

function Test-Admin {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Get-Payload {
    if ([string]::IsNullOrWhiteSpace($Payload)) { return $null }
    $bytes = [System.Convert]::FromBase64String($Payload)
    $text = [System.Text.Encoding]::UTF8.GetString($bytes)
    if ([string]::IsNullOrWhiteSpace($text)) { return $null }
    return ConvertFrom-Json $text
}

# 强制返回数组，防止单元素数组被 PowerShell 降级为单个对象
function ConvertTo-ResultArray {
    param($Collection)

    $items = @()
    if ($null -ne $Collection) {
        foreach ($item in $Collection) {
            $items += $item
        }
    }
    return ,$items
}

function Get-Prop {
    param($InputObject, [string] $Name, $Default = $null)
    if ($null -eq $InputObject) { return $Default }
    $prop = $InputObject.PSObject.Properties[$Name]
    if ($null -eq $prop -or $null -eq $prop.Value) { return $Default }
    return $prop.Value
}

if (-not ('WiFork.Native' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

namespace WiFork
{
    public static class Native
    {
        [DllImport("iphlpapi.dll", SetLastError = true)]
        public static extern int GetBestInterfaceEx(byte[] pDestAddr, out int pdwBestIfIndex);
    }
}
'@
}

function Get-BestInterfaceIndex {
    param([Parameter(Mandatory)] [string] $IPAddress)

    $bytes = [System.Net.IPAddress]::Parse($IPAddress).GetAddressBytes()
    if ($bytes.Length -ne 4) { throw "仅支持 IPv4：$IPAddress" }

    $sockaddr = New-Object byte[] 16
    $sockaddr[0] = 2
    [Array]::Copy($bytes, 0, $sockaddr, 4, 4)

    $bestIndex = 0
    $rc = [WiFork.Native]::GetBestInterfaceEx($sockaddr, [ref] $bestIndex)
    if ($rc -ne 0) { throw "GetBestInterfaceEx 失败，返回码 $rc" }
    return $bestIndex
}

function Test-TcpPort {
    param([string] $Address, [int] $Port, [int] $TimeoutMs = 1500)

    if ($Port -le 0) { return $null }
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $task = $client.ConnectAsync($Address, $Port)
        if (-not $task.Wait($TimeoutMs)) { return $false }
        return $client.Connected
    }
    catch { return $false }
    finally { $client.Dispose() }
}

# ---------------------------------------------------------------- 网卡分类

$script:SystemNamePatterns = @(
    'WAN Miniport',
    '6to4 Adapter',
    'Teredo Tunneling',
    'IP-HTTPS',
    'ISATAP',
    'Kernel Debug'
)

$script:VirtualPatterns = @(
    'VMware',
    'VirtualBox',
    'TAP-Windows',
    'VNIC',
    'Tunnel',
    'SSL VPN',
    'NC Adapter',
    'Virtual Ethernet',
    'Hyper-V',
    'Docker',
    'Loopback',
    'Wi-Fi Direct'
)

# IF_TYPE 取值：6=以太网，71=IEEE80211，24=软件回环，131=隧道，23=PPP，53=专有虚拟
function Get-AdapterKind {
    param($Adapter)

    $name = [string] $Adapter.Name
    $desc = [string] $Adapter.InterfaceDescription
    $medium = [int] $Adapter.NdisPhysicalMedium
    $ifType = [int] $Adapter.InterfaceType
    $virtual = [bool] $Adapter.Virtual
    $hardware = [bool] $Adapter.HardwareInterface

    if ($ifType -eq 24 -or $name -match '^Loopback') { return 'loopback' }
    if ($medium -eq 10) { return 'bluetooth' }
    if ($ifType -eq 131) { return 'tunnel' }
    if ($ifType -eq 23) { return 'ppp' }

    foreach ($pattern in $script:SystemNamePatterns) {
        if ($name -match $pattern -or $desc -match $pattern) { return 'system' }
    }

    foreach ($pattern in $script:VirtualPatterns) {
        if ($desc -match $pattern -or $name -match $pattern) { return 'virtual' }
    }
    if ($virtual -eq $true -or $ifType -eq 53) { return 'virtual' }

    if ($medium -eq 9 -or $ifType -eq 71) { return 'wireless' }
    if ($medium -eq 14 -or $ifType -eq 6) { return 'wired' }

    # 物理接口且非虚拟，视为有线
    if ($hardware -eq $true -and $virtual -eq $false) { return 'wired' }

    return 'other'
}

function Get-AdapterCategory {
    param([string] $Kind)
    switch ($Kind) {
        'wired' { return 'physical' }
        'wireless' { return 'physical' }
        'virtual' { return 'virtual' }
        'system' { return 'system' }
        'tunnel' { return 'virtual' }
        'ppp' { return 'virtual' }
        default { return 'other' }
    }
}

function Get-AdapterLabel {
    param([string] $Kind)
    switch ($Kind) {
        'wired' { return '有线' }
        'wireless' { return '无线' }
        'virtual' { return '虚拟' }
        'loopback' { return '回环' }
        'bluetooth' { return '蓝牙' }
        'tunnel' { return '隧道' }
        'ppp' { return '拨号' }
        'system' { return '系统' }
        default { return '其他' }
    }
}

# ---------------------------------------------------------------- 动作实现

function Invoke-ListAdapters {
    $adapters = @(Get-NetAdapter -IncludeHidden -ErrorAction Stop)

    $ipv4Map = @{}
    try {
        foreach ($addr in @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue)) {
            $key = [int] $addr.InterfaceIndex
            if (-not $ipv4Map.ContainsKey($key)) { $ipv4Map[$key] = New-Object System.Collections.Generic.List[string] }
            $ipv4Map[$key].Add([string] $addr.IPAddress)
        }
    }
    catch { }

    $gwMap = @{}
    try {
        foreach ($route in @(Get-NetRoute -AddressFamily IPv4 -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue)) {
            if ([string] $route.NextHop -eq '0.0.0.0') { continue }
            $key = [int] $route.InterfaceIndex
            if (-not $gwMap.ContainsKey($key)) { $gwMap[$key] = New-Object System.Collections.Generic.List[string] }
            $gwMap[$key].Add([string] $route.NextHop)
        }
    }
    catch { }

    $dnsMap = @{}
    try {
        foreach ($dns in @(Get-DnsClientServerAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue)) {
            if (-not $dns.ServerAddresses) { continue }
            $dnsMap[[int] $dns.InterfaceIndex] = @($dns.ServerAddresses | ForEach-Object { [string] $_ })
        }
    }
    catch { }

    $result = New-Object System.Collections.Generic.List[object]
    foreach ($adapter in $adapters) {
        $index = [int] $adapter.InterfaceIndex
        $kind = Get-AdapterKind -Adapter $adapter
        $category = Get-AdapterCategory -Kind $kind

        $ipv4 = @()
        if ($ipv4Map.ContainsKey($index)) { $ipv4 = @($ipv4Map[$index] | Where-Object { $_ -notmatch '^169\.254\.' }) }

        $gateways = @()
        if ($gwMap.ContainsKey($index)) { $gateways = @($gwMap[$index] | Sort-Object -Unique) }

        $dnsServers = @()
        if ($dnsMap.ContainsKey($index)) { $dnsServers = @($dnsMap[$index]) }

        $linkSpeed = ''
        try {
            if ($adapter.LinkSpeed) { $linkSpeed = [string] $adapter.LinkSpeed }
        }
        catch { }

        $result.Add([pscustomobject]@{
            index       = $index
            name        = [string] $adapter.Name
            description = [string] $adapter.InterfaceDescription
            status      = [string] $adapter.Status
            adminStatus = [string] $adapter.AdminStatus
            mac         = [string] $adapter.MacAddress
            linkSpeed   = $linkSpeed
            ifType      = [int] $adapter.InterfaceType
            medium      = [int] $adapter.NdisPhysicalMedium
            kind        = $kind
            kindLabel   = (Get-AdapterLabel -Kind $kind)
            category    = $category
            isPhysical  = ($category -eq 'physical')
            isVirtual   = ($category -eq 'virtual' -or $category -eq 'system')
            isUp        = ([string] $adapter.Status -eq 'Up')
            hasGateway  = ($gateways.Count -gt 0)
            hasIpv4     = ($ipv4.Count -gt 0)
            # 可作为分流目标：已连接且有 IPv4；无网关时走 On-link 路由（VPN 类网卡）
            usable      = ([string] $adapter.Status -eq 'Up' -and $ipv4.Count -gt 0)
            ipv4        = $ipv4
            gateways    = $gateways
            dns         = $dnsServers
        })
    }

    $sorted = @($result | Sort-Object -Property @{ Expression = { switch ($_.category) { 'physical' { 0 } 'virtual' { 1 } 'other' { 2 } default { 3 } } } }, @{ Expression = { $_.index } })
    Write-Result ([pscustomobject]@{ ok = $true; data = $sorted })
}

function Invoke-ListRoutes {
    $routes = @(Get-NetRoute -AddressFamily IPv4 -ErrorAction SilentlyContinue)
    $result = New-Object System.Collections.Generic.List[object]
    foreach ($route in $routes) {
        $result.Add([pscustomobject]@{
            destinationPrefix = [string] $route.DestinationPrefix
            interfaceIndex    = [int] $route.InterfaceIndex
            nextHop           = [string] $route.NextHop
            routeMetric       = [int] $route.RouteMetric
            protocol          = [string] $route.Protocol
            store             = [string] $route.Store
            ifIndex           = [int] $route.ifIndex
        })
    }
    Write-Result ([pscustomobject]@{ ok = $true; data = [object[]] $result.ToArray() })
}

function Invoke-AddRoutes {
    param($Body)

    if (-not (Test-Admin)) { Fail '需要管理员权限' 'NOT_ADMIN'; return }

    $items = @(Get-Prop -InputObject $Body -Name 'routes' -Default @())
    $force = [bool] (Get-Prop -InputObject $Body -Name 'force' -Default $true)

    $added = New-Object System.Collections.Generic.List[object]
    $replaced = New-Object System.Collections.Generic.List[object]
    $skipped = New-Object System.Collections.Generic.List[object]
    $failed = New-Object System.Collections.Generic.List[object]

    foreach ($item in $items) {
        $prefix = [string] (Get-Prop -InputObject $item -Name 'prefix')
        $ifIndex = [int] (Get-Prop -InputObject $item -Name 'interfaceIndex' -Default 0)
        $nextHop = [string] (Get-Prop -InputObject $item -Name 'nextHop')
        $metric = [int] (Get-Prop -InputObject $item -Name 'metric' -Default 1)

        if (-not $prefix -or $ifIndex -le 0) {
            $failed.Add([pscustomobject]@{ prefix = $prefix; error = '参数不完整' })
            continue
        }

        try {
            $existing = @(Get-NetRoute -DestinationPrefix $prefix -ErrorAction SilentlyContinue |
                Where-Object { [string] $_.Protocol -eq 'NetMgmt' })
            $sameTarget = @($existing | Where-Object { [int] $_.InterfaceIndex -eq $ifIndex })
            $otherTarget = @($existing | Where-Object { [int] $_.InterfaceIndex -ne $ifIndex })

            if ($sameTarget.Count -gt 0) {
                $skipped.Add([pscustomobject]@{ prefix = $prefix; interfaceIndex = $ifIndex; reason = '已存在' })
                continue
            }

            if ($otherTarget.Count -gt 0) {
                if (-not $force) {
                    $skipped.Add([pscustomobject]@{ prefix = $prefix; interfaceIndex = $ifIndex; reason = '已被其他网卡占用' })
                    continue
                }
                $otherTarget | Remove-NetRoute -Confirm:$false
                $replaced.Add([pscustomobject]@{
                    prefix  = $prefix
                    removed = @($otherTarget | ForEach-Object { [int] $_.InterfaceIndex })
                })
            }

            if ([string]::IsNullOrWhiteSpace($nextHop) -or $nextHop -eq '0.0.0.0') {
                New-NetRoute -DestinationPrefix $prefix -InterfaceIndex $ifIndex -RouteMetric $metric -PolicyStore ActiveStore | Out-Null
            }
            else {
                New-NetRoute -DestinationPrefix $prefix -InterfaceIndex $ifIndex -NextHop $nextHop -RouteMetric $metric -PolicyStore ActiveStore | Out-Null
            }

            $added.Add([pscustomobject]@{ prefix = $prefix; interfaceIndex = $ifIndex; nextHop = $nextHop })
        }
        catch {
            $failed.Add([pscustomobject]@{ prefix = $prefix; error = $_.Exception.Message })
        }
    }

    Write-BridgeLog "add-routes 新增=$($added.Count) 替换=$($replaced.Count) 跳过=$($skipped.Count) 失败=$($failed.Count)"
    Write-Result ([pscustomobject]@{
        ok   = $true
        data = [pscustomobject]@{
            added    = [object[]] $added.ToArray()
            replaced = [object[]] $replaced.ToArray()
            skipped  = [object[]] $skipped.ToArray()
            failed   = [object[]] $failed.ToArray()
        }
    })
}

function Invoke-RemoveRoutes {
    param($Body)

    if (-not (Test-Admin)) { Fail '需要管理员权限' 'NOT_ADMIN'; return }

    $items = @(Get-Prop -InputObject $Body -Name 'routes' -Default @())
    $removed = New-Object System.Collections.Generic.List[object]
    $failed = New-Object System.Collections.Generic.List[object]

    foreach ($item in $items) {
        $prefix = [string] (Get-Prop -InputObject $item -Name 'prefix')
        $ifIndex = [int] (Get-Prop -InputObject $item -Name 'interfaceIndex' -Default 0)
        if (-not $prefix) { continue }

        try {
            $targets = @(Get-NetRoute -DestinationPrefix $prefix -ErrorAction SilentlyContinue |
                Where-Object { [string] $_.Protocol -eq 'NetMgmt' })
            if ($ifIndex -gt 0) {
                $targets = @($targets | Where-Object { [int] $_.InterfaceIndex -eq $ifIndex })
            }
            if ($targets.Count -eq 0) { continue }

            $targets | Remove-NetRoute -Confirm:$false
            $removed.Add([pscustomobject]@{ prefix = $prefix; count = $targets.Count })
        }
        catch {
            $failed.Add([pscustomobject]@{ prefix = $prefix; error = $_.Exception.Message })
        }
    }

    Write-BridgeLog "remove-routes 删除=$($removed.Count) 失败=$($failed.Count)"
    Write-Result ([pscustomobject]@{
        ok   = $true
        data = [pscustomobject]@{ removed = [object[]] $removed.ToArray(); failed = [object[]] $failed.ToArray() }
    })
}

function Get-RouteSnapshot {
    $routes = @(Get-NetRoute -AddressFamily IPv4 -ErrorAction SilentlyContinue |
        Where-Object { [string] $_.Protocol -eq 'NetMgmt' } |
        ForEach-Object {
            [pscustomobject]@{
                destinationPrefix = [string] $_.DestinationPrefix
                interfaceIndex    = [int] $_.InterfaceIndex
                nextHop           = [string] $_.NextHop
                routeMetric       = [int] $_.RouteMetric
                store             = [string] $_.Store
            }
        })
    return @($routes)
}

function Invoke-Backup {
    param($Body)

    $reason = [string] (Get-Prop -InputObject $Body -Name 'reason' -Default 'manual')
    $routes = @(Get-RouteSnapshot)

    if (-not (Test-Path $script:BackupDir)) {
        New-Item -ItemType Directory -Path $script:BackupDir -Force | Out-Null
    }

    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $fileName = "routes-$stamp-$reason.json"
    $path = Join-Path $script:BackupDir $fileName

    $payload = [pscustomobject]@{
        createdAt = (Get-Date).ToString('o')
        reason    = $reason
        count     = $routes.Count
        routes    = $routes
    }

    $json = ConvertTo-Json -InputObject $payload -Depth 8
    [System.IO.File]::WriteAllText($path, $json, (New-Object System.Text.UTF8Encoding($false)))

    Write-BridgeLog "backup $fileName 条数=$($routes.Count) 原因=$reason"
    Write-Result ([pscustomobject]@{
        ok   = $true
        data = [pscustomobject]@{
            file      = $fileName
            path      = $path
            count     = $routes.Count
            reason    = $reason
            timestamp = (Get-Date).ToString('o')
        }
    })
}

function Invoke-ListBackups {
    if (-not (Test-Path $script:BackupDir)) {
        Write-Result ([pscustomobject]@{ ok = $true; data = @() })
        return
    }
    $result = New-Object System.Collections.Generic.List[object]
    foreach ($file in @(Get-ChildItem -Path $script:BackupDir -Filter 'routes-*.json' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending)) {
        $count = 0
        $reason = ''
        try {
            $payload = ConvertFrom-Json ([System.IO.File]::ReadAllText($file.FullName, [System.Text.Encoding]::UTF8))
            $count = [int] (Get-Prop -InputObject $payload -Name 'count' -Default 0)
            $reason = [string] (Get-Prop -InputObject $payload -Name 'reason' -Default '')
        }
        catch { }

        $result.Add([pscustomobject]@{
            file      = $file.Name
            path      = $file.FullName
            size      = $file.Length
            createdAt = $file.LastWriteTime.ToString('o')
            count     = $count
            reason    = $reason
        })
    }

    Write-Result ([pscustomobject]@{ ok = $true; data = [object[]] $result.ToArray() })
}

function Invoke-RestoreBackup {
    param($Body)

    if (-not (Test-Admin)) { Fail '需要管理员权限' 'NOT_ADMIN'; return }

    $fileName = [string] (Get-Prop -InputObject $Body -Name 'file')
    if ([string]::IsNullOrWhiteSpace($fileName)) { Fail '缺少备份文件名' 'BAD_REQUEST'; return }

    $path = Join-Path $script:BackupDir $fileName
    if (-not (Test-Path $path)) { Fail "备份不存在：$fileName" 'NOT_FOUND'; return }

    $payload = ConvertFrom-Json ([System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8))
    $snapshot = @(Get-Prop -InputObject $payload -Name 'routes' -Default @())

    $existing = @(Get-RouteSnapshot)
    $existingKeys = @{}
    foreach ($route in $existing) {
        $existingKeys["$($route.destinationPrefix)|$($route.interfaceIndex)"] = $route
    }

    $restored = New-Object System.Collections.Generic.List[object]
    $failed = New-Object System.Collections.Generic.List[object]

    foreach ($route in $snapshot) {
        $key = "$($route.destinationPrefix)|$($route.interfaceIndex)"
        if ($existingKeys.ContainsKey($key)) { continue }

        try {
            if ([string]::IsNullOrWhiteSpace([string] $route.nextHop) -or [string] $route.nextHop -eq '0.0.0.0') {
                New-NetRoute -DestinationPrefix ([string] $route.destinationPrefix) -InterfaceIndex ([int] $route.interfaceIndex) `
                    -RouteMetric ([int] $route.routeMetric) -PolicyStore ActiveStore | Out-Null
            }
            else {
                New-NetRoute -DestinationPrefix ([string] $route.destinationPrefix) -InterfaceIndex ([int] $route.interfaceIndex) `
                    -NextHop ([string] $route.nextHop) -RouteMetric ([int] $route.routeMetric) -PolicyStore ActiveStore | Out-Null
            }
            $restored.Add([pscustomobject]@{ prefix = [string] $route.destinationPrefix; interfaceIndex = [int] $route.interfaceIndex })
        }
        catch {
            $failed.Add([pscustomobject]@{ prefix = [string] $route.destinationPrefix; error = $_.Exception.Message })
        }
    }

    Write-BridgeLog "restore-backup $fileName 恢复=$($restored.Count) 失败=$($failed.Count)"
    Write-Result ([pscustomobject]@{
        ok   = $true
        data = [pscustomobject]@{
            file     = $fileName
            restored = [object[]] $restored.ToArray()
            failed   = [object[]] $failed.ToArray()
        }
    })
}

function Invoke-Probe {
    param($Body)

    $targets = @(Get-Prop -InputObject $Body -Name 'targets' -Default @())
    $timeoutMs = [int] (Get-Prop -InputObject $Body -Name 'timeoutMs' -Default 1500)

    $result = New-Object System.Collections.Generic.List[object]
    foreach ($target in $targets) {
        $hostName = [string] (Get-Prop -InputObject $target -Name 'host')
        $port = [int] (Get-Prop -InputObject $target -Name 'port' -Default 0)
        if ([string]::IsNullOrWhiteSpace($hostName)) { continue }

        $address = $hostName
        $resolved = @($hostName)
        if ($hostName -notmatch '^\d{1,3}(\.\d{1,3}){3}$') {
            try {
                $resolved = @([System.Net.Dns]::GetHostAddresses($hostName) |
                    Where-Object { $_.AddressFamily -eq 'InterNetwork' } |
                    ForEach-Object { $_.IPAddressToString })
                if ($resolved.Count -gt 0) { $address = $resolved[0] }
                else { $address = '' }
            }
            catch { $address = ''; $resolved = @() }
        }

        $bestIndex = 0
        $allocated = $false
        if ($address) {
            try {
                $bestIndex = Get-BestInterfaceIndex -IPAddress $address
                $allocated = $true
            }
            catch { $bestIndex = 0 }
        }

        $tcpOpen = $null
        if ($allocated -and $port -gt 0) {
            $tcpOpen = Test-TcpPort -Address $address -Port $port -TimeoutMs $timeoutMs
        }

        $result.Add([pscustomobject]@{
            host               = $hostName
            port               = $port
            resolved           = $resolved
            address            = $address
            bestInterfaceIndex = $bestIndex
            hasRoute           = $allocated
            tcpOpen            = $tcpOpen
        })
    }

    Write-Result ([pscustomobject]@{ ok = $true; data = [object[]] $result.ToArray() })
}

# ---------------------------------------------------------------- 分发

try {
    Write-BridgeLog "action=$Action admin=$(Test-Admin)"

    switch ($Action) {
        'is-admin' {
            Write-Result ([pscustomobject]@{ ok = $true; data = [pscustomobject]@{ admin = (Test-Admin) } })
        }
        'list-adapters' {
            Invoke-ListAdapters
        }
        'list-routes' {
            Invoke-ListRoutes
        }
        'add-routes' {
            Invoke-AddRoutes -Body (Get-Payload)
        }
        'remove-routes' {
            Invoke-RemoveRoutes -Body (Get-Payload)
        }
        'backup' {
            Invoke-Backup -Body (Get-Payload)
        }
        'list-backups' {
            Invoke-ListBackups
        }
        'restore-backup' {
            Invoke-RestoreBackup -Body (Get-Payload)
        }
        'probe' {
            Invoke-Probe -Body (Get-Payload)
        }
        default {
            Fail "不支持的动作：$Action" 'BAD_ACTION'
        }
    }
}
catch {
    $script:LastError = ($_ | Out-String)
    Fail $_.Exception.Message 'EXCEPTION'
}
