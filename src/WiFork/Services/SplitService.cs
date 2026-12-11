// SplitService.cs - 分流开关的核心编排：备份、加路由、删路由、急救
// 所有网络操作都经 BridgeClient，本服务只负责流程与状态

using System.Text.Json.Nodes;
using WiFork.Models;

namespace WiFork.Services;

/// <summary>分流相关业务错误，携带错误码便于界面区分。</summary>
public sealed class SplitException : Exception
{
    public string Code { get; }

    public SplitException(string message, string code = "SPLIT_ERROR") : base(message)
    {
        Code = code;
    }
}

public sealed record SplitStartResult(
    bool Admin,
    string? Backup,
    List<RouteOutcome> Added,
    List<RouteOutcome> Skipped,
    List<RouteFailure> Failed,
    IReadOnlyList<RoutePlanItem> Applied);

public sealed record RouteOutcome(string Prefix, int InterfaceIndex, string? Reason);

public sealed record RouteFailure(string Prefix, string Error);

public sealed record SplitStopResult(
    List<RouteOutcome> Removed,
    List<RouteFailure> Failed,
    string? Backup,
    bool AlreadyOff = false);

public sealed record EmergencyStep(string Step, bool Ok, int? Count, string? Error, string? File, int? Failed);

public sealed record EmergencyResult(List<RouteOutcome> Removed, string? RestoredFrom, List<EmergencyStep> Steps);

/// <summary>开启 / 关闭 / 急救 / 状态查询的流程编排。</summary>
public sealed class SplitService
{
    /// <summary>网卡列表缓存有效期。网卡很少变，但插拔 U 盘网卡后要能较快反映出来。</summary>
    private static readonly TimeSpan AdapterCacheTtl = TimeSpan.FromSeconds(30);

    private readonly BridgeClient _bridge;
    private readonly ConfigStore _store;

    /// <summary>网卡列表缓存。读网卡要起一次 PowerShell，约数百毫秒，不能每次切页都等它。</summary>
    private IReadOnlyList<AdapterInfo>? _adapterCache;

    private DateTime _adapterCacheAt = DateTime.MinValue;

    /// <summary>缓存是否仍然新鲜。</summary>
    public bool AdapterCacheFresh =>
        _adapterCache is not null && DateTime.UtcNow - _adapterCacheAt < AdapterCacheTtl;

    /// <summary>同步取已缓存的网卡；没有缓存时返回 null。界面先用它立即渲染，避免空白。</summary>
    public IReadOnlyList<AdapterInfo>? CachedAdapters => _adapterCache;

    public SplitService(BridgeClient bridge, ConfigStore store)
    {
        _bridge = bridge;
        _store = store;
    }

    /// <summary>
    /// 读网卡列表。默认走缓存：缓存新鲜就直接返回，不重新起 PowerShell。
    /// force=true 时强制重新读（关键操作与手动刷新用）。
    /// </summary>
    public async Task<IReadOnlyList<AdapterInfo>> ListAdaptersAsync(bool force = false)
    {
        if (!force && AdapterCacheFresh)
        {
            return _adapterCache!;
        }

        var list = await _bridge.InvokeAsync<List<AdapterInfo>>("list-adapters");

        _adapterCache = list;
        _adapterCacheAt = DateTime.UtcNow;

        return list;
    }

    /// <summary>后台预热网卡缓存，让首屏不用等。</summary>
    public async Task PrewarmAsync()
    {
        try
        {
            await ListAdaptersAsync();
        }
        catch (BridgeException)
        {
            // 预热失败不影响使用，界面真正需要时会再报错
        }
    }

    public async Task<IReadOnlyList<BackupEntry>> ListBackupsAsync()
    {
        return await _bridge.InvokeAsync<List<BackupEntry>>("list-backups");
    }

    public async Task<bool> EnsureAdminAsync()
    {
        var data = await _bridge.InvokeRawAsync("is-admin");
        var admin = data?["admin"]?.GetValue<bool>() ?? false;
        if (!admin)
        {
            throw new SplitException("需要管理员权限，请以管理员身份重新启动程序", "NOT_ADMIN");
        }
        return true;
    }

    public async Task<BackupEntry> CreateBackupAsync(string reason)
    {
        var data = await _bridge.InvokeAsync<BackupEntry>("backup", new { reason });
        _store.AppendLog($"备份路由表：{data.File}（{data.Count} 条，原因 {reason}）");
        return data;
    }

    /// <summary>状态查询是纯内存读取，但保持异步签名以统一调用方式。</summary>
    public Task<SplitStatus> GetStatusAsync()
    {
        var state = _store.LoadState();
        var config = _store.LoadConfig();

        var status = new SplitStatus
        {
            Active = state.Active,
            StartedAt = state.StartedAt,
            Routes = state.Routes,
            EnabledRules = config.Rules.Count(rule => rule.Enabled),
            TotalRules = config.Rules.Count
        };

        return Task.FromResult(status);
    }

    /// <summary>建立路由 -> 网卡的对应，补全空网关。</summary>
    private static List<RoutePlanItem> FillNextHop(IEnumerable<RoutePlanItem> items, IReadOnlyList<AdapterInfo> adapters)
    {
        return items.Select(item =>
        {
            var adapter = adapters.FirstOrDefault(a => a.Index == item.AdapterIndex);
            var nextHop = !string.IsNullOrEmpty(item.NextHop)
                ? item.NextHop
                : adapter?.Gateways.FirstOrDefault() ?? string.Empty;

            return item with
            {
                NextHop = nextHop,
                AdapterName = adapter?.Name ?? item.AdapterName
            };
        }).ToList();
    }

    public async Task<SplitStartResult> StartAsync()
    {
        var admin = await EnsureAdminAsync();

        var config = _store.LoadConfig();
        var state = _store.LoadState();

        if (state.Active)
        {
            throw new SplitException("分流已处于开启状态，请先关闭", "ALREADY_ACTIVE");
        }

        // 开启前强制读最新网卡：网卡刚插拔时用缓存会校验到过期的网关
        var adapters = await ListAdaptersAsync(force: true);
        var enabledRules = config.Rules.Where(rule => rule.Enabled).ToList();

        if (enabledRules.Count == 0)
        {
            throw new SplitException("没有启用的规则，无法开启", "NO_RULES");
        }

        // 逐条校验，全部通过才动手，避免加到一半失败
        var problems = new List<string>();
        foreach (var rule in enabledRules)
        {
            var issues = RuleService.ValidateRule(rule, adapters);
            if (issues.Count > 0)
            {
                problems.Add($"{rule.Name}：{string.Join("；", issues)}");
            }
        }

        if (problems.Count > 0)
        {
            throw new SplitException(string.Join("\n", problems), "INVALID_RULES");
        }

        var expanded = await RuleService.ExpandRulesAsync(enabledRules);
        if (expanded.Count == 0)
        {
            throw new SplitException("规则未能解析出任何目标地址（域名可能解析失败）", "NOTHING_TO_APPLY");
        }

        var withHop = FillNextHop(expanded, adapters);

        // 开启前备份，急救时用它还原
        BackupEntry? backup = null;
        if (config.Settings.BackupBeforeChange)
        {
            backup = await CreateBackupAsync("start");
        }

        var payload = new
        {
            force = true,
            routes = withHop.Select(item => new
            {
                prefix = item.Prefix,
                interfaceIndex = item.AdapterIndex,
                nextHop = item.NextHop,
                metric = item.Metric
            }).ToList()
        };

        var result = await _bridge.InvokeRawAsync("add-routes", payload);
        if (result is null)
        {
            throw new SplitException("桥未返回添加结果", "ADD_FAILED");
        }

        var added = ParseOutcomes(result["added"]);
        var skipped = ParseOutcomes(result["skipped"]);
        var failed = ParseFailures(result["failed"]);

        // 只记录真正成功或已存在的条目，删的时候按这个清单精确删除
        var applied = added
            .Concat(skipped)
            .Select(item => new AppliedRoute { Prefix = item.Prefix, InterfaceIndex = item.InterfaceIndex })
            .ToList();

        if (applied.Count == 0)
        {
            var message = failed.Count > 0
                ? $"全部添加失败：{string.Join("；", failed.Select(f => $"{f.Prefix} {f.Error}"))}"
                : "没有任何路由被添加";
            throw new SplitException(message, "ADD_FAILED");
        }

        _store.SaveState(new SplitState
        {
            Active = true,
            Routes = applied,
            StartedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
            BackupFile = backup?.File
        });

        _store.AppendLog($"开启分流：新增 {added.Count}，跳过 {skipped.Count}，失败 {failed.Count}");

        return new SplitStartResult(admin, backup?.File, added, skipped, failed, withHop);
    }

    public async Task<SplitStopResult> StopAsync()
    {
        var config = _store.LoadConfig();
        var state = _store.LoadState();

        if (!state.Active && state.Routes.Count == 0)
        {
            return new SplitStopResult(new(), new(), null, AlreadyOff: true);
        }

        string? backupFile = null;
        if (config.Settings.BackupBeforeChange)
        {
            try
            {
                var backup = await CreateBackupAsync("stop");
                backupFile = backup.File;
            }
            catch (Exception ex)
            {
                _store.AppendLog($"关闭前备份失败：{ex.Message}");
            }
        }

        // 优先按开启时记录的清单删除，避免 DNS 变化后删不掉
        var targets = new List<AppliedRoute>(state.Routes);
        var keys = new HashSet<string>(targets.Select(item => $"{item.Prefix}|{item.InterfaceIndex}"));

        // 再用当前配置兜底补齐，处理历史遗留
        try
        {
            var adapters = await ListAdaptersAsync();
            var expanded = await RuleService.ExpandRulesAsync(config.Rules.Where(rule => rule.Enabled));
            foreach (var item in expanded)
            {
                var key = $"{item.Prefix}|{item.AdapterIndex}";
                if (!keys.Add(key))
                {
                    continue;
                }
                targets.Add(new AppliedRoute { Prefix = item.Prefix, InterfaceIndex = item.AdapterIndex });
            }

            if (adapters.Count == 0)
            {
                _store.AppendLog("关闭时网卡列表为空，仅按记录清单删除");
            }
        }
        catch (Exception ex)
        {
            _store.AppendLog($"关闭时重新解析规则失败，仅按记录清单删除：{ex.Message}");
        }

        List<RouteOutcome> removed = new();
        List<RouteFailure> failed = new();

        if (targets.Count > 0)
        {
            var payload = new
            {
                routes = targets.Select(item => new
                {
                    prefix = item.Prefix,
                    interfaceIndex = item.InterfaceIndex
                }).ToList()
            };

            var result = await _bridge.InvokeRawAsync("remove-routes", payload);
            removed = ParseOutcomes(result?["removed"]);
            failed = ParseFailures(result?["failed"]);
        }

        _store.ClearState();
        _store.AppendLog($"关闭分流：删除 {removed.Count}，失败 {failed.Count}");

        return new SplitStopResult(removed, failed, backupFile);
    }

    /// <summary>急救：不备份，先删干净再恢复最近一次开启前快照。</summary>
    public async Task<EmergencyResult> EmergencyResetAsync()
    {
        var state = _store.LoadState();
        var config = _store.LoadConfig();
        var steps = new List<EmergencyStep>();
        var removed = new List<RouteOutcome>();

        if (state.Routes.Count > 0)
        {
            try
            {
                var payload = new
                {
                    routes = state.Routes.Select(item => new
                    {
                        prefix = item.Prefix,
                        interfaceIndex = item.InterfaceIndex
                    }).ToList()
                };

                var result = await _bridge.InvokeRawAsync("remove-routes", payload);
                removed = ParseOutcomes(result?["removed"]);
                steps.Add(new EmergencyStep("remove", true, removed.Count, null, null, null));
            }
            catch (Exception ex)
            {
                steps.Add(new EmergencyStep("remove", false, null, ex.Message, null, null));
            }
        }
        else
        {
            steps.Add(new EmergencyStep("remove", true, 0, null, null, null));
        }

        // 兜底：再按当前配置删一遍，防止 state 丢失
        try
        {
            var expanded = await RuleService.ExpandRulesAsync(config.Rules.Where(rule => rule.Enabled));
            if (expanded.Count > 0)
            {
                var payload = new
                {
                    routes = expanded.Select(item => new
                    {
                        prefix = item.Prefix,
                        interfaceIndex = item.AdapterIndex
                    }).ToList()
                };

                var extra = await _bridge.InvokeRawAsync("remove-routes", payload);
                var extraRemoved = ParseOutcomes(extra?["removed"]);
                steps.Add(new EmergencyStep("remove-config", true, extraRemoved.Count, null, null, null));
            }
        }
        catch (Exception ex)
        {
            steps.Add(new EmergencyStep("remove-config", false, null, ex.Message, null, null));
        }

        // 挑选最近一次 start 备份，没有则退回最近一次任意备份
        string? restoredFrom = null;
        try
        {
            var backups = await ListBackupsAsync();
            var candidate = backups.FirstOrDefault(item => item.Reason == "start")
                            ?? backups.FirstOrDefault();

            if (candidate is not null)
            {
                var result = await _bridge.InvokeRawAsync("restore-backup", new { file = candidate.File });
                restoredFrom = candidate.File;

                var restored = result?["restored"]?.AsArray().Count ?? 0;
                var failedCount = result?["failed"]?.AsArray().Count ?? 0;
                steps.Add(new EmergencyStep("restore", true, restored, null, candidate.File, failedCount));
            }
            else
            {
                steps.Add(new EmergencyStep("restore", true, 0, null, null, null));
            }
        }
        catch (Exception ex)
        {
            steps.Add(new EmergencyStep("restore", false, null, ex.Message, null, null));
        }

        _store.ClearState();
        _store.AppendLog($"急救完成：删除 {removed.Count} 条，恢复自 {restoredFrom ?? "无备份"}");

        return new EmergencyResult(removed, restoredFrom, steps);
    }

    /// <summary>退出前清理：有 state 记录就删掉，避免退出后残留路由。</summary>
    public async Task CleanupAsync()
    {
        try
        {
            var state = _store.LoadState();
            if (state.Active && state.Routes.Count > 0)
            {
                _store.AppendLog("退出前清理路由");
                var payload = new
                {
                    routes = state.Routes.Select(item => new
                    {
                        prefix = item.Prefix,
                        interfaceIndex = item.InterfaceIndex
                    }).ToList()
                };
                await _bridge.InvokeRawAsync("remove-routes", payload);
                _store.ClearState();
            }
        }
        catch (Exception ex)
        {
            _store.AppendLog($"退出清理失败：{ex.Message}");
        }
    }

    private static List<RouteOutcome> ParseOutcomes(JsonNode? node)
    {
        var result = new List<RouteOutcome>();
        if (node is not JsonArray array)
        {
            return result;
        }

        foreach (var item in array)
        {
            if (item is not JsonObject obj)
            {
                continue;
            }

            result.Add(new RouteOutcome(
                obj["prefix"]?.GetValue<string>() ?? string.Empty,
                obj["interfaceIndex"]?.GetValue<int>() ?? 0,
                obj["reason"]?.GetValue<string>()));
        }

        return result;
    }

    private static List<RouteFailure> ParseFailures(JsonNode? node)
    {
        var result = new List<RouteFailure>();
        if (node is not JsonArray array)
        {
            return result;
        }

        foreach (var item in array)
        {
            if (item is not JsonObject obj)
            {
                continue;
            }

            result.Add(new RouteFailure(
                obj["prefix"]?.GetValue<string>() ?? string.Empty,
                obj["error"]?.GetValue<string>() ?? "未知错误"));
        }

        return result;
    }
}

