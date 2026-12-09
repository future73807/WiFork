// ConfigStore.cs - 配置与运行状态的本地持久化
// 目录与文件格式与现有版本一致，可直接读取旧配置

using System.IO;
using System.Text;
using System.Text.Json;
using WiFork.Models;

namespace WiFork.Services;

/// <summary>
/// 读写 %APPDATA%\WiFork 下的 config.json / state.json / logs\app.log。
/// 格式与既有 Electron 版本完全一致，避免升级后丢规则。
/// </summary>
public sealed class ConfigStore
{
    private static readonly JsonSerializerOptions WriteOptions = new()
    {
        WriteIndented = true,
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    private static readonly JsonSerializerOptions ReadOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public string DataDir { get; }

    public ConfigStore(string dataDir)
    {
        DataDir = dataDir;
        Directory.CreateDirectory(DataDir);
    }

    public string ConfigPath => Path.Combine(DataDir, "config.json");

    public string StatePath => Path.Combine(DataDir, "state.json");

    public string LogPath => Path.Combine(DataDir, "logs", "app.log");

    public string BackupDir => Path.Combine(DataDir, "backups");

    /// <summary>读取配置；文件缺失或损坏时返回默认值，不抛异常。</summary>
    public AppConfig LoadConfig()
    {
        var parsed = ReadJson<AppConfig>(ConfigPath);
        return NormalizeConfig(parsed);
    }

    public AppConfig SaveConfig(AppConfig config)
    {
        var normalized = NormalizeConfig(config);
        WriteJson(ConfigPath, normalized);
        return normalized;
    }

    /// <summary>与既有版本一致的归一化：补齐缺失字段、剔除非法规则。</summary>
    public static AppConfig NormalizeConfig(AppConfig? config)
    {
        var result = new AppConfig();

        if (config?.Settings is not null)
        {
            result.Settings = new AppSettings
            {
                Theme = string.IsNullOrWhiteSpace(config.Settings.Theme) ? "system" : config.Settings.Theme,
                MinimizeToTray = config.Settings.MinimizeToTray,
                ConfirmOnExit = config.Settings.ConfirmOnExit,
                AutoStart = config.Settings.AutoStart,
                BackupBeforeChange = config.Settings.BackupBeforeChange
            };
        }

        if (config?.Rules is not null)
        {
            foreach (var rule in config.Rules)
            {
                var normalized = NormalizeRule(rule);
                if (normalized is not null)
                {
                    result.Rules.Add(normalized);
                }
            }
        }

        return result;
    }

    /// <summary>单条规则归一化；没有目标时返回 null（该规则无效）。</summary>
    public static RuleConfig? NormalizeRule(RuleConfig? rule)
    {
        if (rule is null)
        {
            return null;
        }

        var targets = rule.Targets
            .Select(item => item?.Trim() ?? string.Empty)
            .Where(item => item.Length > 0)
            .ToList();

        if (targets.Count == 0)
        {
            return null;
        }

        var type = rule.Type is "ip" or "cidr" or "domain" ? rule.Type : "ip";

        return new RuleConfig
        {
            Id = rule.Id ?? string.Empty,
            Name = string.IsNullOrWhiteSpace(rule.Name) ? targets[0] : rule.Name.Trim(),
            Enabled = rule.Enabled,
            Type = type,
            Targets = targets,
            Port = rule.Port > 0 ? rule.Port : 0,
            AdapterIndex = rule.AdapterIndex > 0 ? rule.AdapterIndex : 0,
            AdapterName = rule.AdapterName ?? string.Empty,
            NextHop = rule.NextHop ?? string.Empty,
            Metric = rule.Metric > 0 ? rule.Metric : 1,
            Note = rule.Note ?? string.Empty
        };
    }

    public SplitState LoadState()
    {
        return ReadJson<SplitState>(StatePath) ?? new SplitState();
    }

    public void SaveState(SplitState state)
    {
        WriteJson(StatePath, state);
    }

    public void ClearState()
    {
        WriteJson(StatePath, new SplitState());
    }

    public void AppendLog(string message)
    {
        try
        {
            var dir = Path.GetDirectoryName(LogPath);
            if (dir is not null)
            {
                Directory.CreateDirectory(dir);
            }

            var stamp = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            File.AppendAllText(LogPath, $"[{stamp}] {message}\n", new UTF8Encoding(false));
        }
        catch (IOException)
        {
            // 日志失败不影响主流程
        }
    }

    public IReadOnlyList<string> ReadLog(int lines)
    {
        try
        {
            if (!File.Exists(LogPath))
            {
                return Array.Empty<string>();
            }

            var items = File.ReadAllLines(LogPath, Encoding.UTF8)
                .Where(line => line.Length > 0)
                .ToList();

            var limit = lines > 0 ? lines : 300;
            return items.Count <= limit ? items : items.Skip(items.Count - limit).ToList();
        }
        catch (IOException)
        {
            return Array.Empty<string>();
        }
    }

    private static T? ReadJson<T>(string file) where T : class
    {
        try
        {
            if (!File.Exists(file))
            {
                return null;
            }

            var text = File.ReadAllText(file, Encoding.UTF8).TrimStart('\uFEFF').Trim();
            if (text.Length == 0)
            {
                return null;
            }

            return JsonSerializer.Deserialize<T>(text, ReadOptions);
        }
        catch (Exception ex) when (ex is IOException or JsonException)
        {
            return null;
        }
    }

    private static void WriteJson<T>(string file, T value)
    {
        var dir = Path.GetDirectoryName(file);
        if (dir is not null)
        {
            Directory.CreateDirectory(dir);
        }

        var json = JsonSerializer.Serialize(value, WriteOptions);
        File.WriteAllText(file, json, new UTF8Encoding(false));
    }
}

