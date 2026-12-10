// RuleDialog.xaml.cs - 新增 / 编辑规则表单

using System.Windows;
using System.Windows.Controls;
using UiFluentWindow = Wpf.Ui.Controls.FluentWindow;
using UiButton = Wpf.Ui.Controls.Button;
using UiTextBox = Wpf.Ui.Controls.TextBox;
using UiToggleSwitch = Wpf.Ui.Controls.ToggleSwitch;
using UiSymbolIcon = Wpf.Ui.Controls.SymbolIcon;
using SymbolRegular = Wpf.Ui.Controls.SymbolRegular;
using ControlAppearance = Wpf.Ui.Controls.ControlAppearance;
using InfoBarSeverity = Wpf.Ui.Controls.InfoBarSeverity;
using WiFork.Models;
using WiFork.Services;

namespace WiFork.Views;

public partial class RuleDialog : UiFluentWindow
{
    private readonly AppServices _services;
    private readonly RuleConfig? _existing;
    private readonly AdapterInfo? _presetAdapter;

    public RuleConfig? Result { get; private set; }

    /// <summary>网卡下拉的显示项。</summary>
    public sealed record AdapterOption(int Index, string Label);

    public RuleDialog(AppServices services, IReadOnlyList<AdapterInfo> adapters, RuleConfig? existing, AdapterInfo? presetAdapter)
    {
        _services = services;
        _existing = existing;
        _presetAdapter = presetAdapter;

        InitializeComponent();

        Title = existing is null ? "新增规则" : "编辑规则";

        // 只列已连接的网卡
        var usable = adapters.Where(a => a.IsUp).ToList();
        AdapterCombo.ItemsSource = usable
            .Select(a => new AdapterOption(a.Index, $"{a.Name}（{a.KindLabel}{(a.Gateways.Count > 0 ? " / " + a.Gateways[0] : string.Empty)}）"))
            .ToList();

        AdapterHint.Text = usable.Count == 0 ? "当前没有已连接的网卡" : $"可用 {usable.Count} 张";

        if (existing is not null)
        {
            NameBox.Text = existing.Name;
            TargetsBox.Text = string.Join("\n", existing.Targets);
            MetricBox.Text = existing.Metric.ToString();
            NoteBox.Text = existing.Note;
            EnabledSwitch.IsChecked = existing.Enabled;

            TypeCombo.SelectedIndex = existing.Type switch
            {
                "cidr" => 1,
                "domain" => 2,
                _ => 0
            };

            var selected = AdapterCombo.ItemsSource.Cast<AdapterOption>()
                .FirstOrDefault(item => item.Index == existing.AdapterIndex);
            if (selected is not null)
            {
                AdapterCombo.SelectedItem = selected;
            }
        }
        else if (presetAdapter is not null)
        {
            var selected = AdapterCombo.ItemsSource.Cast<AdapterOption>()
                .FirstOrDefault(item => item.Index == presetAdapter.Index);
            if (selected is not null)
            {
                AdapterCombo.SelectedItem = selected;
            }
        }

        UpdateHint();
    }

    private string CurrentType =>
        (TypeCombo.SelectedItem as ComboBoxItem)?.Tag as string ?? "ip";

    private void OnTypeChanged(object sender, SelectionChangedEventArgs e)
    {
        UpdateHint();
    }

    /// <summary>选中网卡后隐藏占位提示。</summary>
    private void OnAdapterChanged(object sender, SelectionChangedEventArgs e)
    {
        if (AdapterPlaceholder is null)
        {
            return;
        }

        AdapterPlaceholder.Visibility = AdapterCombo.SelectedItem is null
            ? Visibility.Visible
            : Visibility.Collapsed;
    }

    private void UpdateHint()
    {
        // SelectionChanged 可能在 InitializeComponent 期间就触发，此时控件还没建好
        if (TypeHint is null)
        {
            return;
        }

        TypeHint.Text = CurrentType switch
        {
            "cidr" => "填 198.51.100.0/24 这样的网段，会覆盖该段全部地址",
            "domain" => "每次开启时解析成 IPv4。服务端换 IP 后需重新开关",
            _ => "填 198.51.100.10 这样的单个地址，多个地址每行一个。带端口也可以，例如 198.51.100.10:8080"
        };
    }

    private void OnCancel(object sender, RoutedEventArgs e)
    {
        DialogResult = false;
        Close();
    }

    private void OnSave(object sender, RoutedEventArgs e)
    {
        TargetsError.Visibility = Visibility.Collapsed;

        var targets = ParseTargets(TargetsBox.Text);
        if (targets.Count == 0)
        {
            ShowError("至少填一个目标");
            return;
        }

        var adapter = AdapterCombo.SelectedItem as AdapterOption;
        if (adapter is null)
        {
            ShowError("请选择目标网卡");
            return;
        }

        var metric = int.TryParse(MetricBox.Text, out var value) && value > 0 ? value : 1;
        var type = CurrentType;

        var rule = new RuleConfig
        {
            Id = _existing?.Id ?? string.Empty,
            Name = string.IsNullOrWhiteSpace(NameBox.Text) ? targets[0] : NameBox.Text.Trim(),
            Enabled = EnabledSwitch.IsChecked == true,
            Type = type,
            Targets = targets,
            Port = 0,
            AdapterIndex = adapter.Index,
            AdapterName = adapter.Label,
            NextHop = string.Empty,
            Metric = metric,
            Note = NoteBox.Text.Trim()
        };

        // 用既有校验逻辑再确认一次，避免非法目标写进配置
        var problems = RuleService.ValidateRule(rule, null);
        if (problems.Count > 0)
        {
            ShowError(string.Join("；", problems));
            return;
        }

        Result = rule;
        DialogResult = true;
        Close();
    }

    private void ShowError(string message)
    {
        TargetsError.Text = message;
        TargetsError.Visibility = Visibility.Visible;
    }

    /// <summary>按换行、空格、逗号、分号拆分目标。</summary>
    private static List<string> ParseTargets(string text)
    {
        return text
            .Split(new[] { '\r', '\n', ',', ';', ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(item => item.Trim())
            .Where(item => item.Length > 0)
            .Distinct()
            .ToList();
    }
}






