// Program.cs - WiFork 安装引导器
//
// 交付形态仍只有一个 dist\WiFork.exe：
//   1. 本 exe 末尾追加了一段应用包（zip）与 32 字节尾部索引；
//   2. 首次运行（或换了新包）时把应用包解压到 %LOCALAPPDATA%\WiFork\app；
//   3. 直接启动解压出来的 WiFork.exe，自己退出。
//
// 为什么要解压再启动：托盘菜单用的是 WinUI 3 的 MenuFlyout（Windows App SDK），
// 它的 WinRT 激活按 exe 所在目录找 Microsoft.ui.xaml.dll 等原生库，
// 单文件自解压到 %TEMP% 时这些库不在 exe 旁边，激活会失败（0x80040111）。
// 解压到一个真实目录、从那里启动，就完全按官方方式加载。
//
// 打包：WiFork.Boot.exe --pack <appDir> <outExe>

using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace WiFork.Boot
{
    internal static class Program
    {
        /// <summary>尾部索引：载荷起点(8) + 载荷长度(8) + 魔数(16)。</summary>
        private const int TrailerSize = 32;

        private static readonly byte[] Magic = System.Text.Encoding.ASCII.GetBytes("WiForkPayload001");

        private static readonly string InstallRoot = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "WiFork");

        private static readonly string AppDir = Path.Combine(InstallRoot, "app");

        [STAThread]
        private static int Main(string[] args)
        {
            if (args.Length >= 3 && args[0] == "--pack")
            {
                return Pack(args[1], args[2]);
            }

            try
            {
                return EnsureAndLaunch(args);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "启动失败：" + ex.Message,
                    "WiFork",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                return 1;
            }
        }

        // ===== 首次运行：解压 + 启动 =====

        private static int EnsureAndLaunch(string[] args)
        {
            var exe = Assembly.GetExecutingAssembly().Location;
            var payload = ReadTrailer(exe);
            if (payload == null)
            {
                MessageBox.Show(
                    "这个 exe 里没有应用数据包，请重新下载完整的 WiFork.exe。",
                    "WiFork",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                return 1;
            }

            Directory.CreateDirectory(InstallRoot);

            var marker = Path.Combine(AppDir, ".payload");
            var stamp = payload.Offset + ":" + payload.Length;

            if (!string.Equals(ReadMarker(marker), stamp, StringComparison.Ordinal) || !File.Exists(Path.Combine(AppDir, "WiFork.exe")))
            {
                if (!ExtractWithProgress(exe, payload, marker, stamp))
                {
                    return 1;
                }
            }

            var appExe = Path.Combine(AppDir, "WiFork.exe");
            var info = new ProcessStartInfo(appExe, JoinArgs(args))
            {
                UseShellExecute = false,
                WorkingDirectory = AppDir
            };

            Process.Start(info);
            return 0;
        }

        /// <summary>.NET Framework 没有 ArgumentList，自己按 Windows 规则加引号。</summary>
        private static string JoinArgs(string[] args)
        {
            var parts = new string[args.Length];

            for (var i = 0; i < args.Length; i++)
            {
                var arg = args[i];
                var needsQuote = arg.Length == 0 || arg.IndexOfAny(new[] { ' ', '\t', '"' }) >= 0;
                parts[i] = needsQuote
                    ? "\"" + arg.Replace("\\\"", "\\\\\"").Replace("\"", "\\\"") + "\""
                    : arg;
            }

            return string.Join(" ", parts);
        }

        private static string ReadMarker(string path)
        {
            try
            {
                return File.Exists(path) ? File.ReadAllText(path).Trim() : null;
            }
            catch (Exception)
            {
                return null;
            }
        }

        /// <summary>解压应用包，带一个小的进度窗口，解压完把版本标记写好。</summary>
        private static bool ExtractWithProgress(string exe, Payload payload, string marker, string stamp)
        {
            var form = new ProgressForm();
            var worker = new Thread(() =>
            {
                try
                {
                    Extract(exe, payload, form.Report);
                    File.WriteAllText(marker, stamp);
                    form.Finish(true, string.Empty);
                }
                catch (Exception ex)
                {
                    form.Finish(false, ex.Message);
                }
            })
            {
                IsBackground = true
            };

            worker.Start();
            Application.Run(form);

            if (form.Failed)
            {
                MessageBox.Show(
                    "解压应用失败：" + form.ErrorMessage
                    + "\n\n如果 WiFork 正在运行，请先在托盘菜单里退出后再打开。",
                    "WiFork",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
                return false;
            }

            return true;
        }

        private static void Extract(string exe, Payload payload, Action<int, int> progress)
        {
            // 旧版本先删掉，保证目录里只有当前包的内容
            if (Directory.Exists(AppDir))
            {
                Directory.Delete(AppDir, true);
            }

            Directory.CreateDirectory(AppDir);

            // ZipArchive 需要能从流末尾找到中央目录，把载荷先落到临时文件最简单可靠
            var tempZip = Path.Combine(Path.GetTempPath(), "WiFork-" + Guid.NewGuid().ToString("N") + ".zip");

            try
            {
                using (var source = new FileStream(exe, FileMode.Open, FileAccess.Read, FileShare.Read))
                using (var target = new FileStream(tempZip, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    source.Seek(payload.Offset, SeekOrigin.Begin);
                    CopyRange(source, target, payload.Length);
                }

                using (var zip = ZipFile.OpenRead(tempZip))
                {
                    var total = zip.Entries.Count;
                    var done = 0;

                    foreach (var entry in zip.Entries)
                    {
                        var targetPath = Path.GetFullPath(Path.Combine(AppDir, entry.FullName));

                        // 防目录穿越：条目只能落在 AppDir 里
                        if (!targetPath.StartsWith(Path.GetFullPath(AppDir), StringComparison.OrdinalIgnoreCase))
                        {
                            throw new InvalidDataException("应用包里有非法路径：" + entry.FullName);
                        }

                        if (string.IsNullOrEmpty(entry.Name))
                        {
                            Directory.CreateDirectory(targetPath);
                        }
                        else
                        {
                            Directory.CreateDirectory(Path.GetDirectoryName(targetPath));
                            entry.ExtractToFile(targetPath, true);
                        }

                        done++;
                        progress(done, total);
                    }
                }
            }
            finally
            {
                try
                {
                    if (File.Exists(tempZip))
                    {
                        File.Delete(tempZip);
                    }
                }
                catch (Exception)
                {
                    // 临时文件删不掉不影响启动
                }
            }
        }

        private static void CopyRange(Stream source, Stream target, long length)
        {
            var buffer = new byte[81920];
            var remaining = length;

            while (remaining > 0)
            {
                var want = (int)Math.Min(buffer.Length, remaining);
                var read = source.Read(buffer, 0, want);
                if (read <= 0)
                {
                    throw new EndOfStreamException("应用包数据不完整");
                }

                target.Write(buffer, 0, read);
                remaining -= read;
            }
        }

        // ===== 打包：WiFork.Boot.exe --pack <appDir> <outExe> =====

        private static int Pack(string appDir, string outExe)
        {
            try
            {
                if (!Directory.Exists(appDir))
                {
                    Console.Error.WriteLine("找不到应用目录：" + appDir);
                    return 1;
                }

                var self = Assembly.GetExecutingAssembly().Location;
                var tempZip = Path.Combine(Path.GetTempPath(), "WiFork-pack-" + Guid.NewGuid().ToString("N") + ".zip");

                ZipFile.CreateFromDirectory(appDir, tempZip, CompressionLevel.Optimal, false);

                Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(outExe)));

                // 先写一份干净的引导器，再追加载荷与尾部索引
                var selfBytes = File.ReadAllBytes(self);
                var selfPayload = ReadTrailer(self);
                var cleanLength = selfPayload == null ? selfBytes.Length : (int)selfPayload.Offset;

                using (var output = new FileStream(outExe, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    output.Write(selfBytes, 0, cleanLength);

                    var offset = output.Position;
                    using (var zip = File.OpenRead(tempZip))
                    {
                        zip.CopyTo(output);
                    }

                    var length = output.Position - offset;

                    var index = new byte[TrailerSize];
                    Buffer.BlockCopy(BitConverter.GetBytes(offset), 0, index, 0, 8);
                    Buffer.BlockCopy(BitConverter.GetBytes(length), 0, index, 8, 8);
                    Buffer.BlockCopy(Magic, 0, index, 16, 16);
                    output.Write(index, 0, index.Length);
                }

                File.Delete(tempZip);

                var info = new FileInfo(outExe);
                Console.WriteLine("打包完成：" + outExe + "（" + (info.Length / 1024 / 1024) + " MB，载荷 " + (new FileInfo(outExe).Length) + " 字节）");
                return 0;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine("打包失败：" + ex);
                return 1;
            }
        }

        private static Payload ReadTrailer(string exe)
        {
            try
            {
                using (var stream = new FileStream(exe, FileMode.Open, FileAccess.Read, FileShare.Read))
                {
                    if (stream.Length < TrailerSize + 64)
                    {
                        return null;
                    }

                    stream.Seek(-TrailerSize, SeekOrigin.End);
                    var index = new byte[TrailerSize];
                    var read = stream.Read(index, 0, TrailerSize);
                    if (read != TrailerSize)
                    {
                        return null;
                    }

                    for (var i = 0; i < Magic.Length; i++)
                    {
                        if (index[16 + i] != Magic[i])
                        {
                            return null;
                        }
                    }

                    var offset = BitConverter.ToInt64(index, 0);
                    var length = BitConverter.ToInt64(index, 8);

                    if (offset <= 0 || length <= 0 || offset + length + TrailerSize > stream.Length)
                    {
                        return null;
                    }

                    return new Payload { Offset = offset, Length = length };
                }
            }
            catch (Exception)
            {
                return null;
            }
        }

        private sealed class Payload
        {
            public long Offset;
            public long Length;
        }
    }

    /// <summary>解压进度窗口：只有一个标题、一句话和一条进度条，解压完自动关闭。</summary>
    internal sealed class ProgressForm : Form
    {
        private readonly Label _text;
        private readonly ProgressBar _bar;
        private readonly System.Windows.Forms.Timer _timer;

        public bool Failed { get; private set; }

        public string ErrorMessage { get; private set; } = string.Empty;

        public ProgressForm()
        {
            Text = "WiFork 正在安装";
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterScreen;
            MaximizeBox = false;
            MinimizeBox = false;
            ControlBox = false;
            ClientSize = new Size(380, 96);
            BackColor = Color.White;

            _text = new Label
            {
                Text = "正在准备应用文件，请稍候…",
                AutoSize = false,
                Dock = DockStyle.Top,
                Height = 32,
                TextAlign = ContentAlignment.BottomLeft,
                Padding = new Padding(16, 0, 16, 6)
            };

            _bar = new ProgressBar
            {
                Dock = DockStyle.Bottom,
                Height = 12,
                Style = ProgressBarStyle.Continuous
            };

            var pad = new Panel { Dock = DockStyle.Fill, Padding = new Padding(16, 8, 16, 16) };
            pad.Controls.Add(_bar);
            pad.Controls.Add(_text);

            Controls.Add(pad);

            // 解压在工作线程上报进度，这里按拍刷新，避免每写一个文件就跨线程调一次
            _timer = new System.Windows.Forms.Timer { Interval = 60 };
            _timer.Tick += (_, _) =>
            {
                _bar.Value = Math.Min(100, _percent);

                if (Failed || _done)
                {
                    _timer.Stop();
                    Close();
                }
            };
            _timer.Start();
        }

        private bool _done;
        private int _percent;

        /// <summary>解压进度回调（0~100）。</summary>
        public void Report(int done, int total)
        {
            var percent = total <= 0 ? 0 : (int)(done * 100L / total);
            Interlocked.Exchange(ref _percent, percent);
        }

        public void Finish(bool ok, string error)
        {
            Failed = !ok;
            ErrorMessage = error ?? string.Empty;
            _done = true;
        }
    }
}
