# rust-dns 0.1.10 发布说明

修复部分设备上 Statistics/Logs 等页面报 **API 不可达** 的问题，即使
`rust-dns` 正在运行、`127.0.0.1:9091` 也在监听。

## 一、根因

LuCI 的 rpcd 模块用 `uclient-fetch` 访问本机的统计 API。有些路由器的
`uclient-fetch` 与 `libuclient` 版本不匹配：

```text
Error relocating /bin/uclient-fetch: uclient_new_ssl_context: symbol not found
```

命令直接以 127 退出，rpcd 拿不到任何数据，页面就显示“API 不可达”。
rust-dns 本身和统计采集器都没有问题：

```text
netstat -lnp | grep 9091
tcp  0  0 127.0.0.1:9091  0.0.0.0:*  LISTEN  <pid>/rust-dns
```

## 二、0.1.10 的修复

rpcd 的 `api_call()` 在 `uclient-fetch` 失败时自动回退到 busybox 的
`wget -q -O -`。busybox 不依赖 `libuclient`，因此即使系统的
`uclient-fetch` 坏了，本地 API 页面也能正常读取。

这只影响 LuCI 读取 API 的方式；DNS 服务、升级工具和代理逻辑不变
（升级工具本身已有 IPv4/wget 回退）。

## 三、建议同时修复系统里的 uclient-fetch

`uclient-fetch` 被其他组件使用，0.1.10 只是绕过了它。建议重装匹配的版本：

```sh
opkg update
opkg list-installed | grep -i uclient     # 记下 libuclient 的实际包名
opkg install --force-reinstall uclient-fetch libuclient20201210
```

如果重装后仍然报同样的 symbol 错误，说明软件源与系统版本不一致（例如把
23.05.5 的源用在了更老的 23.05 系统上），需要把 `/etc/opkg/distfeeds.conf`
对齐到设备实际版本后重新 `opkg update`。

## 四、升级到 0.1.10

只改了 LuCI 包，已装 0.1.9 的只需要更新 `luci-app-rust-dns`：

```sh
cd /tmp
BASE=https://github.com/moliango/rust-dns/releases/download/v0.1.10
wget "$BASE/24.10.8_x86_64-24.10.8_luci-app-rust-dns_0.1.10-r1_all.ipk"
opkg install ./24.10.8_x86_64-24.10.8_luci-app-rust-dns_0.1.10-r1_all.ipk
```

23.05 的文件名是 `23.05.5_<架构>-23.05.5_luci-app-rust-dns_0.1.10_all.ipk`。

## 五、验证

```sh
ubus call luci.rust_dns get_stats '{}'
```

应返回统计数据，而不是 `rust-dns admin API unreachable`。

另外，`/var/etc/rust-dns/last-error.log` 里的
`listen_port 5335 conflicts with mosdns` 是 init 根据 mosdns 的 UCI 配置给出的
警告；如果 `ps` 里没有 mosdns 进程，它不影响运行，只是提示以后同时启动会冲突。
