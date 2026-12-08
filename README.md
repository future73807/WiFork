# WiFork

有线网卡到不了目标服务器时，把**指定 IP / 网段 / 域名**的流量单独切到 WLAN，其余流量仍走有线。

## 为什么用路由而不是代理

代理（HTTP/SOCKS）只对愿意走代理的程序有效，数据库、远程桌面、某些客户端根本不认。
明细路由在网络层生效，**所有程序、所有端口都覆盖**，浏览器、Navicat、SSH 一视同仁。

原理：目标地址加一条 /32 明细路由，下一跳指向 WLAN 网关。
明细路由（掩码最长匹配）优先于以太网的默认路由 `0.0.0.0/0`，所以只有目标地址被切走。

## 用法

```
run.cmd status              查看每条规则当前走哪张网卡
run.cmd on                  按配置添加路由
run.cmd on -Force           已存在指向其他网卡的同名路由时替换
run.cmd status / test       验证走向
run.cmd test -TcpCheck      同时测配置里的 TCP 端口
run.cmd on -Once -TcpCheck  加完即验、验证后立刻删掉（临时查一次）
run.cmd off                 删除本程序管理的全部路由
run.cmd watch               常驻：插网线自动启用，拔网线自动清理
```

直接跑脚本同样可以：`.\WiFork.ps1 on`。非管理员运行会自动弹 UAC 提权。

## 配置 network-rules.json

```json
{
  "persist": false,          // true = 写入持久路由，重启后仍生效
  "routeMetric": 1,          // 路由度量，越小优先级越高
  "verify": { "tcpPort": 8080, "tcpTimeoutMs": 1500 },
  "watch":  { "intervalSeconds": 15, "durationSeconds": 0 },
  "rules": [
    { "name": "...", "enabled": true, "type": "ip",     "targets": ["1.2.3.4"], "tcpPort": 8080 },
    { "name": "...", "enabled": true, "type": "cidr",   "targets": ["1.2.3.0/24"] },
    { "name": "...", "enabled": true, "type": "domain", "targets": ["www.example.com"] }
  ]
}
```

- `type`：`ip` 自动补 /32，`cidr` 原样使用，`domain` 每次执行时解析成 IPv4 逐条加 /32
- `enabled` 缺省为 `true`；写 `false` 才会跳过
- `tcpPort` 可按规则覆盖全局的 `verify.tcpPort`
- `watch.durationSeconds` 为 0 表示一直跑，设成数字则到点自动退出

## 注意事项

1. **域名解析会变**：`domain` 规则只在执行 `on` 的那一刻解析，DNS 换了新 IP 需要重新 `on`。长期使用建议直接写 IP 或网段。
2. **WLAN 网关变了要重新执行**：换 WiFi 后网关不同，`on` 会重新读取当前网关。
3. **不要用 `cidr` 整段覆盖**：例如 `198.51.100.0/24` 会把同网段其他地址也切走，能写 /32 就写 /32。
4. **`-Once` 会自己清干净**，适合只想查一次的场景；日常用 `on` / `off`。
5. **`watch` 退出时会自动清理**（含 Ctrl+C），不会留下指向 WiFi 的孤儿路由。
6. 需要管理员权限，非管理员运行会自动请求提权。

## 目录

```
WiFork.ps1                主程序
lib/RouteManager.psm1     核心模块（目标解析、路由增删、走向查询）
network-rules.json        规则配置
run.cmd                   双击启动器
logs/                     运行日志（自动创建）
.state/                   已管理路由记录（off 时删除）
```