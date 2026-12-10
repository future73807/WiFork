// Models.cs - 桥返回的数据结构与应用内部模型

using System.Text.Json.Serialization;

namespace WiFork.Models;

/// <summary>一张网卡。字段名为桥返回的 JSON 键。</summary>
public sealed class AdapterInfo
{
    [JsonPropertyName("index")]
    public int Index { get; set; }

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("description")]
    public string Description { get; set; } = string.Empty;

    [JsonPropertyName("status")]
    public string Status { get; set; } = string.Empty;

    [JsonPropertyName("isUp")]
    public bool IsUp { get; set; }

    [JsonPropertyName("kind")]
    public string Kind { get; set; } = "other";

    [JsonPropertyName("kindLabel")]
    public string KindLabel { get; set; } = "其他";

    [JsonPropertyName("usable")]
    public bool Usable { get; set; }

    [JsonPropertyName("ipv4")]
    public List<string> Ipv4 { get; set; } = new();

    [JsonPropertyName("gateways")]
    public List<string> Gateways { get; set; } = new();

    /// <summary>链路速度。桥返回的字段名是 linkSpeed，写成 speed 会永远取不到值。</summary>
    [JsonPropertyName("linkSpeed")]
    public string Speed { get; set; } = string.Empty;

    [JsonPropertyName("isPhysical")]
    public bool IsPhysical { get; set; }
}

/// <summary>一条分流规则。</summary>
public sealed class RuleConfig
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("enabled")]
    public bool Enabled { get; set; } = true;

    /// <summary>ip / cidr / domain</summary>
    [JsonPropertyName("type")]
    public string Type { get; set; } = "ip";

    [JsonPropertyName("targets")]
    public List<string> Targets { get; set; } = new();

    [JsonPropertyName("port")]
    public int Port { get; set; }

    [JsonPropertyName("adapterIndex")]
    public int AdapterIndex { get; set; }

    [JsonPropertyName("adapterName")]
    public string AdapterName { get; set; } = string.Empty;

    [JsonPropertyName("nextHop")]
    public string NextHop { get; set; } = string.Empty;

    [JsonPropertyName("metric")]
    public int Metric { get; set; } = 1;

    [JsonPropertyName("note")]
    public string Note { get; set; } = string.Empty;

    public RuleConfig Clone()
    {
        return new RuleConfig
        {
            Id = Id,
            Name = Name,
            Enabled = Enabled,
            Type = Type,
            Targets = new List<string>(Targets),
            Port = Port,
            AdapterIndex = AdapterIndex,
            AdapterName = AdapterName,
            NextHop = NextHop,
            Metric = Metric,
            Note = Note
        };
    }
}

/// <summary>应用设置。</summary>
public sealed class AppSettings
{
    [JsonPropertyName("theme")]
    public string Theme { get; set; } = "system";

    [JsonPropertyName("minimizeToTray")]
    public bool MinimizeToTray { get; set; } = true;

    [JsonPropertyName("confirmOnExit")]
    public bool ConfirmOnExit { get; set; } = true;

    [JsonPropertyName("autoStart")]
    public bool AutoStart { get; set; }

    [JsonPropertyName("backupBeforeChange")]
    public bool BackupBeforeChange { get; set; } = true;

    public AppSettings Clone()
    {
        return new AppSettings
        {
            Theme = Theme,
            MinimizeToTray = MinimizeToTray,
            ConfirmOnExit = ConfirmOnExit,
            AutoStart = AutoStart,
            BackupBeforeChange = BackupBeforeChange
        };
    }
}

/// <summary>config.json 的根对象。</summary>
public sealed class AppConfig
{
    [JsonPropertyName("version")]
    public int Version { get; set; } = 1;

    [JsonPropertyName("settings")]
    public AppSettings Settings { get; set; } = new();

    [JsonPropertyName("rules")]
    public List<RuleConfig> Rules { get; set; } = new();
}

/// <summary>state.json：当前生效的路由。</summary>
public sealed class SplitState
{
    [JsonPropertyName("active")]
    public bool Active { get; set; }

    [JsonPropertyName("routes")]
    public List<AppliedRoute> Routes { get; set; } = new();

    [JsonPropertyName("startedAt")]
    public string? StartedAt { get; set; }

    [JsonPropertyName("backupFile")]
    public string? BackupFile { get; set; }
}

/// <summary>一条已写入系统的明细路由。</summary>
public sealed class AppliedRoute
{
    [JsonPropertyName("prefix")]
    public string Prefix { get; set; } = string.Empty;

    [JsonPropertyName("interfaceIndex")]
    public int InterfaceIndex { get; set; }

    [JsonPropertyName("nextHop")]
    public string NextHop { get; set; } = string.Empty;
}

/// <summary>一份路由表备份。</summary>
public sealed class BackupEntry
{
    [JsonPropertyName("file")]
    public string File { get; set; } = string.Empty;

    [JsonPropertyName("reason")]
    public string Reason { get; set; } = string.Empty;

    [JsonPropertyName("count")]
    public int Count { get; set; }

    [JsonPropertyName("createdAt")]
    public string CreatedAt { get; set; } = string.Empty;
}

/// <summary>分流状态概览，供首页指标使用。</summary>
public sealed class SplitStatus
{
    [JsonPropertyName("active")]
    public bool Active { get; set; }

    [JsonPropertyName("routes")]
    public List<AppliedRoute> Routes { get; set; } = new();

    [JsonPropertyName("enabledRules")]
    public int EnabledRules { get; set; }

    [JsonPropertyName("totalRules")]
    public int TotalRules { get; set; }

    [JsonPropertyName("startedAt")]
    public string? StartedAt { get; set; }
}
