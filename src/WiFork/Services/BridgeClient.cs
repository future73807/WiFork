// BridgeClient.cs - PowerShell 桥的进程封装
// 通过 -ResultFile 回传结果，避免中文在 stdout 编码上出问题

using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace WiFork.Services;

/// <summary>桥调用失败时抛出，携带业务错误码。</summary>
public sealed class BridgeException : Exception
{
    public string Code { get; }

    public BridgeException(string message, string code = "BRIDGE_ERROR") : base(message)
    {
        Code = code;
    }
}

/// <summary>
/// 调用 src/bridge/WiForkBridge.ps1 并把 JSON 结果反序列化。
/// 所有网络操作都经由这里，业务层只依赖本类。
/// </summary>
public sealed class BridgeClient
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    private readonly string _scriptPath;
    private readonly string _dataDir;
    private int _requestSeq;

    public BridgeClient(string scriptPath, string dataDir)
    {
        _scriptPath = scriptPath;
        _dataDir = dataDir;
    }

    public string ScriptPath => _scriptPath;

    /// <summary>动作超时：DNS 解析与 TCP 探测会慢一些。</summary>
    private static int TimeoutFor(string action)
    {
        return action switch
        {
            "list-adapters" or "list-backups" or "is-admin" => 20_000,
            "probe" => 45_000,
            "restore-backup" => 90_000,
            _ => 60_000
        };
    }

    public async Task<T> InvokeAsync<T>(string action, object? payload = null, int? timeoutMs = null)
    {
        var data = await InvokeRawAsync(action, payload, timeoutMs);
        if (data is null)
        {
            throw new BridgeException($"桥返回空数据：{action}");
        }

        var result = data.Deserialize<T>(JsonOptions);
        if (result is null)
        {
            throw new BridgeException($"桥返回的数据无法解析为 {typeof(T).Name}：{action}");
        }
        return result;
    }

    /// <summary>返回原始 JSON 节点，供形状不固定的场合使用。</summary>
    public async Task<JsonNode?> InvokeRawAsync(string action, object? payload = null, int? timeoutMs = null)
    {
        var requestId = Interlocked.Increment(ref _requestSeq);
        var resultFile = Path.Combine(Path.GetTempPath(), $"wifork-bridge-{Environment.ProcessId}-{requestId}.json");

        try
        {
            var args = new List<string>
            {
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy", "Bypass",
                "-File", _scriptPath,
                "-Action", action,
                "-ResultFile", resultFile,
                "-DataDir", _dataDir
            };

            if (payload is not null)
            {
                var json = JsonSerializer.Serialize(payload);
                var base64 = Convert.ToBase64String(Encoding.UTF8.GetBytes(json));
                args.Add("-Payload");
                args.Add(base64);
            }

            var stderr = await RunPowerShellAsync(args, timeoutMs ?? TimeoutFor(action));

            if (!File.Exists(resultFile))
            {
                // 脚本缺失时 PowerShell 只会抱怨路径，这里直接点明
                if (!File.Exists(_scriptPath))
                {
                    throw new BridgeException(
                        $"找不到 PowerShell 桥：{_scriptPath}\n请确认 bridge 目录已随程序发布");
                }

                var detail = stderr.Trim();
                if (detail.Length > 500)
                {
                    detail = detail[^500..];
                }
                throw new BridgeException($"桥未产生结果文件（{action}）{(detail.Length > 0 ? "：" + detail : string.Empty)}");
            }

            var raw = await File.ReadAllTextAsync(resultFile, Encoding.UTF8);
            raw = raw.TrimStart('\uFEFF').Trim();

            JsonNode? parsed;
            try
            {
                parsed = JsonNode.Parse(raw);
            }
            catch (JsonException)
            {
                var preview = raw.Length > 300 ? raw[..300] : raw;
                throw new BridgeException($"桥返回非法 JSON（{action}）：{preview}");
            }

            if (parsed is not JsonObject obj || obj["ok"]?.GetValue<bool>() != true)
            {
                var message = parsed?["error"]?.GetValue<string>() ?? "未知错误";
                var code = parsed?["code"]?.GetValue<string>() ?? "BRIDGE_ERROR";
                throw new BridgeException(message, code);
            }

            return parsed["data"];
        }
        finally
        {
            try
            {
                if (File.Exists(resultFile))
                {
                    File.Delete(resultFile);
                }
            }
            catch (IOException)
            {
                // 结果文件残留不影响主流程
            }
        }
    }

    private static async Task<string> RunPowerShellAsync(List<string> args, int timeoutMs)
    {
        var startInfo = new ProcessStartInfo
        {
            FileName = "powershell.exe",
            RedirectStandardError = true,
            RedirectStandardOutput = true,
            UseShellExecute = false,
            CreateNoWindow = true
        };

        foreach (var arg in args)
        {
            startInfo.ArgumentList.Add(arg);
        }

        using var process = new Process { StartInfo = startInfo };
        var stderr = new StringBuilder();

        process.ErrorDataReceived += (_, e) =>
        {
            if (e.Data is not null)
            {
                stderr.AppendLine(e.Data);
            }
        };

        process.Start();
        process.BeginErrorReadLine();

        using var cts = new CancellationTokenSource(timeoutMs);
        try
        {
            await process.WaitForExitAsync(cts.Token);
        }
        catch (OperationCanceledException)
        {
            try
            {
                process.Kill(entireProcessTree: true);
            }
            catch (InvalidOperationException)
            {
                // 进程已退出
            }
            throw new BridgeException($"桥调用超时（{timeoutMs}ms）");
        }

        // PowerShell 在中文系统上用 GBK 输出 stderr，这里按 GBK 解码
        return stderr.ToString();
    }
}

