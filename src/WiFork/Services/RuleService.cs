// RuleService.cs - 规则目标展开与校验
// ip -> /32，cidr -> 原样，domain -> DNS 解析成 IPv4 逐条 /32

using System.Net;
using System.Net.Sockets;
using System.Text.RegularExpressions;
using WiFork.Models;

namespace WiFork.Services;

/// <summary>展开后的一条具体路由前缀，带上来源规则与端口。</summary>
public sealed record ExpandedTarget(string Prefix, int Port, string Source);

/// <summary>展开后的可执行条目，用于写入路由表。</summary>
public sealed record RoutePlanItem(
    string RuleId,
    string RuleName,
    string Prefix,
    int Port,
    int AdapterIndex,
    string AdapterName,
    string NextHop,
    int Metric);

/// <summary>规则目标的解析、展开与校验。行为与既有版本保持一致。</summary>
public sealed partial class RuleService
{
    private static readonly Regex Ipv4Regex = new(@"^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$", RegexOptions.Compiled);
    private static readonly Regex CidrRegex = new(@"^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\/(\d{1,2})$", RegexOptions.Compiled);
    private static readonly Regex HostPortRegex = new(@"^([^:]+):(\d{1,5})$", RegexOptions.Compiled);
    private static readonly Regex LabelRegex = new(@"^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$", RegexOptions.Compiled);

    public static bool IsValidIpv4(string value)
    {
        if (!Ipv4Regex.IsMatch(value))
        {
            return false;
        }

        foreach (var part in value.Split('.'))
        {
            if (!int.TryParse(part, out var num) || num < 0 || num > 255)
            {
                return false;
            }

            // 拒绝 01 这类带前导零的写法，与既有实现一致
            var normalized = part.TrimStart('0');
            if (normalized.Length == 0)
            {
                normalized = "0";
            }
            if (normalized != part)
            {
                return false;
            }
        }

        return true;
    }

    public static bool IsValidCidr(string value)
    {
        var match = CidrRegex.Match(value);
        if (!match.Success || !IsValidIpv4(match.Groups[1].Value))
        {
            return false;
        }

        if (!int.TryParse(match.Groups[2].Value, out var mask))
        {
            return false;
        }

        return mask is >= 0 and <= 32;
    }

    public static bool IsValidDomain(string value)
    {
        if (string.IsNullOrEmpty(value) || value.Length > 253 || value.Contains(':'))
        {
            return false;
        }

        var labels = value.Split('.');
        if (labels.Length < 2)
        {
            return false;
        }

        return labels.All(label => LabelRegex.IsMatch(label));
    }

    /// <summary>把 "1.2.3.4:8080" 拆成 host 与 port；不是这种形式则 port 为 0。</summary>
    public static (string Host, int Port) SplitHostPort(string value)
    {
        var trimmed = value.Trim();
        var match = HostPortRegex.Match(trimmed);
        if (!match.Success)
        {
            return (trimmed, 0);
        }

        if (!int.TryParse(match.Groups[2].Value, out var port) || port <= 0 || port > 65535)
        {
            return (trimmed, 0);
        }

        return (match.Groups[1].Value.Trim(), port);
    }

    /// <summary>把域名解析成 IPv4 列表；失败时返回空列表，不抛异常。</summary>
    public static async Task<IReadOnlyList<string>> ResolveDomainAsync(string domain)
    {
        try
        {
            var addresses = await Dns.GetHostAddressesAsync(domain);
            return addresses
                .Where(item => item.AddressFamily == AddressFamily.InterNetwork)
                .Select(item => item.ToString())
                .Distinct()
                .ToList();
        }
        catch (SocketException)
        {
            return Array.Empty<string>();
        }
        catch (ArgumentException)
        {
            return Array.Empty<string>();
        }
    }

    /// <summary>把一条规则展开成具体前缀列表。</summary>
    public static async Task<IReadOnlyList<ExpandedTarget>> ExpandRuleAsync(RuleConfig rule)
    {
        var result = new List<ExpandedTarget>();
        var seen = new HashSet<string>();

        foreach (var rawTarget in rule.Targets)
        {
            var (host, port) = SplitHostPort(rawTarget);
            var effectivePort = port > 0 ? port : rule.Port;

            if (IsValidIpv4(host))
            {
                var prefix = $"{host}/32";
                if (seen.Add(prefix))
                {
                    result.Add(new ExpandedTarget(prefix, effectivePort, rawTarget));
                }
                continue;
            }

            if (IsValidCidr(host))
            {
                if (seen.Add(host))
                {
                    result.Add(new ExpandedTarget(host, effectivePort, rawTarget));
                }
                continue;
            }

            if (rule.Type == "domain" || IsValidDomain(host))
            {
                var addresses = await ResolveDomainAsync(host);
                foreach (var address in addresses)
                {
                    var prefix = $"{address}/32";
                    if (seen.Add(prefix))
                    {
                        result.Add(new ExpandedTarget(prefix, effectivePort, rawTarget));
                    }
                }
            }
        }

        return result;
    }

    /// <summary>展开全部启用规则。</summary>
    public static async Task<IReadOnlyList<RoutePlanItem>> ExpandRulesAsync(IEnumerable<RuleConfig> rules)
    {
        var items = new List<RoutePlanItem>();

        foreach (var rule in rules)
        {
            if (!rule.Enabled)
            {
                continue;
            }

            var expanded = await ExpandRuleAsync(rule);
            foreach (var entry in expanded)
            {
                items.Add(new RoutePlanItem(
                    rule.Id,
                    rule.Name,
                    entry.Prefix,
                    entry.Port,
                    rule.AdapterIndex,
                    rule.AdapterName,
                    rule.NextHop,
                    rule.Metric > 0 ? rule.Metric : 1));
            }
        }

        return items;
    }

    /// <summary>校验规则，返回问题列表（为空表示通过）。</summary>
    public static IReadOnlyList<string> ValidateRule(RuleConfig rule, IEnumerable<AdapterInfo>? adapters)
    {
        var problems = new List<string>();

        if (string.IsNullOrWhiteSpace(rule.Name))
        {
            problems.Add("规则名称不能为空");
        }

        if (rule.Targets.Count == 0)
        {
            problems.Add("至少需要一个目标地址");
        }

        foreach (var rawTarget in rule.Targets)
        {
            var (host, port) = SplitHostPort(rawTarget);

            if (IsValidIpv4(host) || IsValidCidr(host))
            {
                continue;
            }

            if (IsValidDomain(host))
            {
                continue;
            }

            problems.Add($"目标格式不正确：{rawTarget}");

            if (port == 0 && Regex.IsMatch(rawTarget, @":\d+$"))
            {
                problems.Add($"端口不合法：{rawTarget}");
            }

            if (host.Length == 0)
            {
                problems.Add($"目标为空：{rawTarget}");
            }
        }

        if (rule.Port != 0 && (rule.Port < 1 || rule.Port > 65535))
        {
            problems.Add("端口需在 1 到 65535 之间");
        }

        if (rule.AdapterIndex == 0)
        {
            problems.Add("必须选择目标网卡");
        }
        else if (adapters is not null)
        {
            var found = adapters.FirstOrDefault(item => item.Index == rule.AdapterIndex);
            if (found is null)
            {
                problems.Add("目标网卡不存在，请重新选择");
            }
            else if (!found.IsUp)
            {
                problems.Add($"目标网卡未连接：{found.Name}");
            }
        }

        return problems;
    }
}

