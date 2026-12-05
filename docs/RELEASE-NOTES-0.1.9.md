# rust-dns 0.1.9 发布说明

> 0.1.10 修复了 `uclient-fetch` 损坏时 Statistics 报 API 不可达的问题，见
> [`RELEASE-NOTES-0.1.10.md`](RELEASE-NOTES-0.1.10.md)。

修复在仍装有 `luci-app-mosdns` 的设备上安装 LuCI 包失败的问题：

```text
 * check_data_file_clashes: Package luci-app-rust-dns wants to install file
   /www/luci-static/resources/codemirror5/codemirror.min.js
        But that file is already provided by package  * luci-app-mosdns
 * opkg_install_cmd: Cannot install package luci-app-rust-dns.
```

## 一、根因

`luci-app-rust-dns` 自带一份 CodeMirror 5，放在 LuCI 的公共静态目录：

```text
/www/luci-static/resources/codemirror5/
```

`luci-app-mosdns` 也在同一路径安装了同一套文件。opkg 不允许两个已安装包声明
同一个文件，于是整包安装失败；随后依赖它的 i18n 包也会失败（opkg 会尝试从
软件源补装 `luci-app-rust-dns`，但软件源里没有这个包）。

## 二、0.1.9 的修复

CodeMirror 改放到 rust-dns 自己的目录：

```text
/www/luci-static/resources/codemirror5-rustdns/
```

Basic 页的 YAML 编辑器随之使用新路径。这样：

- 与 `luci-app-mosdns` 不再有文件冲突，两个 LuCI 应用可以同时安装；
- 以后卸载/升级其中任意一个都不会删掉对方正在用的 CodeMirror；
- 不再需要 `--force-overwrite`。

本次不涉及 DNS 核心、升级工具或代理逻辑；这些与 0.1.8 相同。

## 三、安装 / 升级到 0.1.9

已经装好 0.1.8 的，只需要更新 LuCI 包：

```sh
cd /tmp
BASE=https://github.com/moliango/rust-dns/releases/download/v0.1.9
wget "$BASE/24.10.8_x86_64-24.10.8_luci-app-rust-dns_0.1.9-r1_all.ipk"
opkg install ./24.10.8_x86_64-24.10.8_luci-app-rust-dns_0.1.9-r1_all.ipk
```

23.05 的文件名是 `23.05.5_<架构>-23.05.5_luci-app-rust-dns_0.1.9_all.ipk`。

如果还在 0.1.8、又不想等 0.1.9，可以先处理冲突再装：

```sh
opkg remove luci-app-mosdns          # 不再使用 mosdns 的 LuCI 界面时
# 或者临时覆盖（两个应用可能互相影响 CodeMirror 文件）
opkg install --force-overwrite ./luci-app-rust-dns_0.1.8_*.ipk
```

## 四、验证

```sh
opkg list-installed | grep -E 'luci-app-(rust-dns|mosdns)'
ls /www/luci-static/resources/ | grep codemirror
```

应能看到 `codemirror5-rustdns`，并且 `luci-app-rust-dns` 安装成功。打开
**服务 → Rust DNS → Basic Settings**，YAML 编辑器（CodeMirror）应正常显示。
