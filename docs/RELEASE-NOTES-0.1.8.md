# rust-dns 0.1.8 发布说明

修复 System Upgrade 页面把**上一次**升级失败的日志当成当前状态的问题：即使之
后的“检查更新”已经成功，页面仍会显示

```text
upgrade check failed: failed to download SHA256SUMS-packages
upgrade failed with code 3
UPGRADE_EXITED 3
```

## 一、根因

`/var/rust-dns/upgrade.log` 是追加/重写的历史日志，只有在真正开始一次升级时
才会被清空。0.1.7 及更早版本的 `upgrade_status` 会读取日志末尾的
`UPGRADE_EXITED <code>`，把它当作**当前**升级的结果：

- 一次升级失败后，这个标记会一直留在日志里；
- 之后即使网络恢复、“检查更新”成功，页面重新加载时仍会看到旧标记；
- 于是一个几天前的失败会一直显示成“升级失败”，看起来像新一次尝试也失败了。

日志里的时间戳（例如 `2026-11-24T09:37:12Z`）就是上次尝试的时间，不是本次。

## 二、0.1.8 的修复

| # | 修复 |
|---|---|
| 1 | 比较 `upgrade.log` 与 `upgrade-check.json` 的修改时间：日志比最近一次检查更旧时，不参与当前状态的判断 |
| 2 | 旧日志仍然显示，用于排查，但标题改为 **Upgrade log (previous run)** / **升级日志（上次运行）** |
| 3 | 没有新升级、旧日志也已过期时，状态回到 `idle`，不再提示“升级失败” |
| 4 | 真正的失败仍然会显示：失败日志比最近一次检查新时，状态和退出码照常上报 |

## 三、升级到 0.1.8

0.1.8 同时包含 0.1.7 的升级检查修复。旧版本的升级工具无法用新逻辑升级自己，
请手动安装一次；两个包都装最省事：

```sh
cd /tmp
BASE=https://github.com/moliango/rust-dns/releases/download/v0.1.8
wget "$BASE/24.10.8_x86_64-24.10.8_rust-dns_0.1.8-r1_x86_64.ipk"
wget "$BASE/24.10.8_x86_64-24.10.8_luci-app-rust-dns_0.1.8-r1_all.ipk"
opkg install ./24.10.8_x86_64-24.10.8_rust-dns_0.1.8-r1_x86_64.ipk
opkg install ./24.10.8_x86_64-24.10.8_luci-app-rust-dns_0.1.8-r1_all.ipk
```

25.12 / apk 换成对应的 `-0.1.8-r1.apk`，用 `apk add --allow-untrusted`。

文件名按你的 OpenWrt 版本和架构替换，完整清单见
[`INSTALL-openwrt.md`](INSTALL-openwrt.md)。

## 四、验证

```sh
# 服务包脚本应为 0.1.8（含 IPv4 重试）
grep -c 'uclient-fetch -q -4' /usr/share/rust-dns/rust-dns.uc   # 1

# 直接跑一次检查，不经过 LuCI
ucode /usr/share/rust-dns/rust-dns.uc upgrade --check; echo "exit=$?"
cat /var/rust-dns/upgrade-check.json
```

`exit=0` 且 JSON 里有 `latest` 就表示检查正常。然后重新打开 System Upgrade
页面：旧的失败日志会标注为“上次运行”，状态不会再显示成当前失败。
