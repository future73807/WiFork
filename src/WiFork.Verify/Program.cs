// Program.cs - 控制台版端到端验证：直接调用真实服务层
// 不经过 WPF 消息循环，能可靠跑完并输出结果

using System.Text;
using System.Text.Json.Nodes;
using WiFork.Models;
using WiFork.Services;

namespace WiFork.Verify;

public static class Program
{
    private static int _passed;
    private static int _failed;

    public static async Task<int> Main()
    {
        Console.OutputEncoding = Encoding.UTF8;

        var store = new ConfigStore(AppPaths.Data);
        var bridge = new BridgeClient(AppPaths.BridgeScript, AppPaths.Data);
        var split = new SplitService(bridge, store);

        Check("桥脚本存在", File.Exists(AppPaths.BridgeScript), AppPaths.BridgeScript);
        Check("数据目录可用", Directory.Exists(AppPaths.Data), AppPaths.Data);

        // 一、桥连通性
        try
        {
            var admin = await bridge.InvokeRawAsync("is-admin");
            Check("is-admin 返回布尔值", admin?["admin"] is JsonValue, admin?.ToJsonString() ?? "null");
        }
        catch (Exception ex)
        {
            Check("is-admin 返回布尔值", false, ex.Message);
        }

        // 二、网卡
        IReadOnlyList<AdapterInfo> adapters = Array.Empty<AdapterInfo>();
        try
        {
            adapters = await split.ListAdaptersAsync();
            Check("list-adapters 返回数组", adapters.Count > 0, $"共 {adapters.Count} 张");
            Check("存在可用网卡", adapters.Any(a => a.Usable && a.IsUp),
                string.Join(", ", adapters.Where(a => a.Usable && a.IsUp).Take(3).Select(a => a.Name)));
        }
        catch (Exception ex)
        {
            Check("list-adapters 返回数组", false, ex.Message);
        }

        // 三、规则展开（纯逻辑）
        var ipRule = new RuleConfig
        {
            Name = "探针 IP",
            Type = "ip",
            Targets = new List<string> { "203.0.113.10", "203.0.113.11:8080" },
            AdapterIndex = 1
        };
        var expanded = await RuleService.ExpandRulesAsync(new[] { ipRule });
        Check("IP 目标展开为 /32", expanded.Count == 2 && expanded[0].Prefix == "203.0.113.10/32",
            string.Join(", ", expanded.Select(e => e.Prefix)));
        Check("端口从目标里解析", expanded.Any(e => e.Port == 8080),
            string.Join(", ", expanded.Select(e => e.Port)));

        var cidrExpanded = await RuleService.ExpandRulesAsync(new[]
        {
            new RuleConfig { Name = "探针网段", Type = "cidr", Targets = new List<string> { "198.51.100.0/24" }, AdapterIndex = 1 }
        });
        Check("网段原样保留", cidrExpanded.Count == 1 && cidrExpanded[0].Prefix == "198.51.100.0/24",
            string.Join(", ", cidrExpanded.Select(e => e.Prefix)));

        var problems = RuleService.ValidateRule(new RuleConfig
        {
            Name = "非法",
            Type = "ip",
            Targets = new List<string> { "not-an-address" },
            AdapterIndex = 0
        }, null);
        Check("非法目标被拒绝", problems.Count > 0, string.Join("；", problems));

        // 四、配置兼容性：模拟旧版 config.json 能否被正确读取
        var sampleDir = Path.Combine(Path.GetTempPath(), $"wifork-cfg-{Guid.NewGuid():x}");
        Directory.CreateDirectory(sampleDir);
        try
        {
            var legacy = """
            {
              "version": 1,
              "settings": { "theme": "dark", "minimizeToTray": false, "confirmOnExit": true, "autoStart": false, "backupBeforeChange": false },
              "rules": [
                { "id": "a", "name": "旧规则", "enabled": true, "type": "ip",
                  "targets": ["198.51.100.7"], "port": 0, "adapterIndex": 9,
                  "adapterName": "WLAN", "nextHop": "", "metric": 2, "note": "" },
                { "id": "b", "name": "", "enabled": true, "type": "weird", "targets": [], "adapterIndex": 0 }
              ]
            }
            """;
            File.WriteAllText(Path.Combine(sampleDir, "config.json"), legacy, new UTF8Encoding(false));

            var tempStore = new ConfigStore(sampleDir);
            var loaded = tempStore.LoadConfig();
            Check("能读旧版 config.json", loaded.Rules.Count == 1, $"{loaded.Rules.Count} 条有效规则");
            Check("设置项完整保留", loaded.Settings.Theme == "dark" && !loaded.Settings.BackupBeforeChange,
                $"theme={loaded.Settings.Theme} backup={loaded.Settings.BackupBeforeChange}");
            Check("非法规则被剔除", loaded.Rules.All(r => r.Targets.Count > 0), "无目标规则已丢弃");
        }
        finally
        {
            try { Directory.Delete(sampleDir, true); } catch (IOException) { }
        }

        // 五、真实分流
        var target = adapters.FirstOrDefault(a => a.Usable && a.IsUp);
        if (target is not null)
        {
            var config = store.LoadConfig();
            var originalRules = new List<RuleConfig>(config.Rules);
            var originalState = store.LoadState();

            if (originalState.Active)
            {
                // 用户此刻正开着分流：这是正在使用的真实路由，
                // 不能为了跑测试把它关掉，本次跳过写路由的验证。
                Check("分流端到端", true, "跳过：分流处于开启状态，不改动正在使用的路由");
            }
            else
            {
                try
                {
                    config.Rules = new List<RuleConfig>
                    {
                        new()
                        {
                            Id = "verify-rule",
                            Name = "验证规则",
                            Enabled = true,
                            Type = "ip",
                            Targets = new List<string> { "203.0.113.99" },
                            AdapterIndex = target.Index,
                            AdapterName = target.Name,
                            NextHop = target.Gateways.FirstOrDefault() ?? string.Empty,
                            Metric = 1
                        }
                    };
                    store.SaveConfig(config);

                    var start = await split.StartAsync();
                    Check("开启分流成功", start.Added.Count + start.Skipped.Count > 0,
                        $"新增 {start.Added.Count}，跳过 {start.Skipped.Count}，失败 {start.Failed.Count}");

                    var routes = await bridge.InvokeRawAsync("list-routes");
                    var present = routes is JsonArray arr && arr.Any(item =>
                        item?["destinationPrefix"]?.GetValue<string>()?.StartsWith("203.0.113.99") == true);
                    Check("路由已写入系统", present, "203.0.113.99/32");

                    var stop = await split.StopAsync();
                    Check("关闭分流成功", stop.Removed.Count > 0, $"删除 {stop.Removed.Count}");

                    var after = await bridge.InvokeRawAsync("list-routes");
                    var residue = after is JsonArray arr2 && arr2.Any(item =>
                        item?["destinationPrefix"]?.GetValue<string>()?.StartsWith("203.0.113.99") == true);
                    Check("关闭后零残留", !residue, residue ? "仍有残留" : "干净");
                }
                catch (Exception ex)
                {
                    Check("分流端到端", false, ex.Message);
                }
                finally
                {
                    config.Rules = originalRules;
                    store.SaveConfig(config);
                    store.SaveState(originalState);
                }
            }
        }
        else
        {
            Check("存在可用网卡", false, "没有已连接的网卡，跳过分流验证");
        }

        // 六、备份
        try
        {
            var backups = await split.ListBackupsAsync();
            Check("list-backups 返回数组", backups is not null, $"{backups.Count} 个备份");
        }
        catch (Exception ex)
        {
            Check("list-backups 返回数组", false, ex.Message);
        }

        Console.WriteLine();
        Console.WriteLine(_failed == 0 ? $"验证全部通过：{_passed} 项" : $"验证失败：{_failed} 项，通过 {_passed} 项");
        return _failed == 0 ? 0 : 1;
    }

    private static void Check(string name, bool ok, string detail)
    {
        if (ok) { _passed += 1; } else { _failed += 1; }
        Console.WriteLine($"{(ok ? "PASS" : "FAIL")}  {name}  — {detail}");
    }
}
