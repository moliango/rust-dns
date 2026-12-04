# rust-dns 0.1.7 发布说明

> 0.1.8 修复了页面把上一次升级失败的旧日志当成当前状态的问题，见
> [`RELEASE-NOTES-0.1.8.md`](RELEASE-NOTES-0.1.8.md)。

修复 System Upgrade 在 Release 资产 CDN 不可达时直接失败的问题：

```text
upgrade check failed: failed to download SHA256SUMS-packages
upgrade failed with code 3
```

## 一、根因

升级检查原本要下载两个 GitHub 地址：

1. `api.github.com` 的 Release JSON —— 用来选包；
2. `github.com/.../releases/download/...` 的 `SHA256SUMS-packages` —— 实际由
   `release-assets.githubusercontent.com` 提供。

第二条走的是不同的域名和 CDN。只要这条线路超时或被拦，即使 API 正常，检查
也会失败，而且：

- `uclient-fetch` 只调用一次，没有重试；
- 标准错误被丢进 `/dev/null`，界面只能看到笼统的
  `failed to download SHA256SUMS-packages`；
- 即使已经是最新版本、根本不会升级，也照样先下载校验和清单。

## 二、0.1.7 的修复

| # | 修复 |
|---|---|
| 1 | 直接使用 GitHub Release API 为每个资产返回的 `sha256:` digest 校验包，检查阶段不再依赖资产 CDN |
| 2 | 只有旧 Release 缺少 digest 时才下载 `SHA256SUMS-packages`；两者都存在时交叉比对，不一致按校验失败处理 |
| 3 | 下载失败自动重试：`uclient-fetch` → `uclient-fetch -4`（只走 IPv4）→ `busybox wget`，每次 20 秒超时 |
| 4 | 失败信息带上真实原因（例如 `Connection timed out`），显示在 System Upgrade 页面和升级日志里 |
| 5 | 已经是最新版本时不再下载校验和清单，“检查更新”只访问 API |

`github_proxy` 选项保持不变：Release 下载 URL 含 `github.com` 时会自动加前缀，
仍然适用于资产 CDN 被完全阻断的情况（Geodata Update 页面填写）。

## 三、升级到 0.1.7

0.1.6 及更早版本自带的升级工具无法用新逻辑升级自己，需要先手动装一次服务包：

```sh
cd /tmp
BASE=https://github.com/moliango/rust-dns/releases/download/v0.1.7
wget "$BASE/24.10.8_x86_64-24.10.8_rust-dns_0.1.7-r1_x86_64.ipk"
opkg install ./24.10.8_x86_64-24.10.8_rust-dns_0.1.7-r1_x86_64.ipk
```

25.12 / apk 换成对应的 `rust-dns-0.1.7-r1.apk`，用
`apk add --allow-untrusted` 安装。只升级服务包即可修复检查失败；之后可以继续
用 System Upgrade 升级 LuCI（0.1.7 的 LuCI 包与 0.1.6 功能相同）。

路由器上无法下载时，在电脑上下载后 `scp` 到 `/tmp` 再安装。

## 四、验证

1. 打开 System Upgrade，点“检查更新”。如果线路正常，应立即返回最新版本；
   如果资产 CDN 不通，检查仍应成功（digest 来自 API）。
2. 点“升级”时若包下载失败，日志里应出现具体原因，而不是只有
   `download failed: <文件名>`。
3. 已是最新版本时，检查更新不应再访问资产 CDN。
