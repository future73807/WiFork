// AppServices.cs - 依赖装配：把服务一次性建好，界面只依赖这一个入口

using WiFork.Services;

namespace WiFork;

/// <summary>应用级单例服务集合。</summary>
public sealed class AppServices
{
    public BridgeClient Bridge { get; }

    public ConfigStore Store { get; }

    public SplitService Split { get; }

    public TrayService? Tray { get; private set; }

    private AppServices(BridgeClient bridge, ConfigStore store, SplitService split)
    {
        Bridge = bridge;
        Store = store;
        Split = split;
    }

    public static AppServices Create()
    {
        var store = new ConfigStore(AppPaths.Data);
        var bridge = new BridgeClient(AppPaths.BridgeScript, AppPaths.Data);
        var split = new SplitService(bridge, store);
        return new AppServices(bridge, store, split);
    }

    /// <summary>托盘需要在窗口创建后才有意义，单独挂载。</summary>
    public void AttachTray(TrayService tray)
    {
        Tray = tray;
    }
}
