# rust-dns 0.1.8 发布说明

> 0.1.9 修复了与 luci-app-mosdns 的 CodeMirror 文件冲突，见
> [`RELEASE-NOTES-0.1.9.md`](RELEASE-NOTES-0.1.9.md)。

修复 System Upgrade 的两个问题：

1. 页面把**上一次**升级失败的日志当成当前状态，检查更新成功后仍显示失败；
2. `GitHub Proxy` 填 `https://gh-proxy.com`（没有结尾 `/`）时，请求 URL 被拼成
   `https://gh-proxy.comhttps://api.github.com/...`，升级检查报
   `Failed to send request: Operation not permitted`。

## 一、根因

### 1. 旧日志被当成当前状态

`/var/rust-dns/upgrade.log` 是追加/重写的历史日志，只有在真正开始一次升级时
才会被清空。0.1.7 及更早版本的 `upgrade_status` 会读取日志末尾的
`UPGRADE_EXITED <code>`，把它当作**当前**升级的结果：

- 一次升级失败后，这个标记会一直留在日志里；
- 之后即使网络恢复、“检查更新”成功，页面重新加载时仍会看到旧标记；
- 于是一个几天前的失败会一直显示成“升级失败”，看起来像新一次尝试也失败了。

日志里的时间戳（例如 `2026-11-24T09:37:12Z`）就是上次尝试的时间，不是本次。

### 2. 代理前缀缺少结尾斜杠

`github_proxy` 是 URL 前缀，正确用法是：

```text
https://gh-proxy.com/  +  https://github.com/.../rust-dns_0.1.8-r1_x86_64.ipk
```

LuCI 的预设值原来是不带斜杠的 `https://gh-proxy.com`，拼出来就是：

```text
https://gh-proxy.comhttps://api.github.com/repos/...
```

`uclient-fetch` 无法解析这样的地址，只能报
`Failed to send request: Operation not permitted`。更麻烦的是，API 本身直连是
通的，这个代理反而把检查弄坏了。

## 二、0.1.8 的修复

| # | 修复 |
|---|---|
| 1 | 比较 `upgrade.log` 与 `upgrade-check.json` 的修改时间：日志比最近一次检查更旧时，不参与当前状态的判断 |
| 2 | 旧日志仍然显示，用于排查，但标题改为 **Upgrade log (previous run)** / **升级日志（上次运行）** |
| 3 | 没有新升级、旧日志也已过期时，状态回到 `idle`，不再提示“升级失败” |
| 4 | `github_proxy` 自动补结尾 `/`，并拒绝不以 `http://`/`https://` 开头的值 |
| 5 | `api.github.com` 的请求不再经过代理前缀（Release API 可直连，前缀代理通常不支持它） |
| 6 | 代理下载失败后回退直连重试，避免坏的代理把本来可用的线路挡住 |

发布流程也做了修正：CI 先把 Release 发成**预发行**，等所有 OpenWrt 包和
`SHA256SUMS-packages` 都上传完才转为正式版。`/releases/latest` 会跳过预发行，
所以发布过程中检查更新不会再出现 `release does not provide SHA256SUMS-packages`
这种半成品错误。

### 新增：代理设置页面

**服务 → Rust DNS → Proxy Settings（代理设置）** 可以填写 GitHub 代理前缀，
留空即直连。保存后 Geodata Update 和 System Upgrade 共用这个值；
结尾斜杠可写可不写，非 `http://`/`https://` 开头的值会被忽略。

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

如果暂时不升级，也可以先把代理清空或补上斜杠再检查：

```sh
uci set rust-dns.config.github_proxy='https://gh-proxy.com/'
uci commit rust-dns
```

## 四、验证

```sh
# 服务包脚本应为 0.1.8（含 IPv4 重试和代理归一化）
grep -c 'uclient-fetch -q -4' /usr/share/rust-dns/rust-dns.uc   # 1

# 直接跑一次检查，不经过 LuCI
ucode /usr/share/rust-dns/rust-dns.uc upgrade --check; echo "exit=$?"
cat /var/rust-dns/upgrade-check.json
```

`exit=0` 且 JSON 里有 `latest` 就表示检查正常。然后重新打开 System Upgrade
页面：旧的失败日志会标注为“上次运行”，状态不会再显示成当前失败。
