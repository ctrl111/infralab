---
title: DOCA / OFED 安装后检查清单
description: 装完驱动栈不要直接交业务。用一份固定清单确认设备、版本、链路与用户态工具可用。
date: 2026-12-09
category: 驱动与固件
tags: [DOCA, OFED, Mellanox, 验收]
---

# DOCA / OFED 安装后检查清单

驱动或 DOCA/OFED 升级完成后，最容易出现的问题是「安装脚本成功了，但业务侧半可用」。用固定清单做验收，比凭感觉试跑更稳。

## 1. 版本与包是否齐全

```bash
# Debian/Ubuntu 示例
dpkg -l | grep -Ei 'doca|ofed|mlnx|mellanox'

# 版本工具（视安装组件而定）
ofed_info -s
```

记录：内核版本、OFED/DOCA 版本、固件版本。三者要能对上厂商兼容矩阵。

## 2. 内核模块与设备绑定

```bash
lsmod | grep -E 'mlx5_core|mlx5_ib|ib_core|ib_uverbs'
lspci -nn | grep -Ei 'Mellanox|NVIDIA'
ibdev2netdev
```

确认模块已加载，PCIe 设备在，且 RDMA 设备与 netdev 映射正确。

## 3. 链路状态

```bash
ibstat
rdma link
ip -br link
```

端口应为预期的 Active / UP，速率与宽度符合机型规格。

## 4. 用户态能力冒烟

按环境选择最小冒烟（示例）：

```bash
# 工具存在性
which ibstat ibdev2netdev rdma

# 若环境允许，再做受控的短时连通测试（在维护窗口内）
# 具体命令以团队标准用例为准
```

冒烟失败时，先回到版本与模块，不要先改业务配置。

## 5. 验收记录

每次升级保留：

- 变更单号与执行窗口
- 升级前后版本对照
- 上述命令的原文输出
- 业务侧签字：训练 / 推理 / 存储流量是否恢复正常

「安装成功」只是脚本退出码；**验收通过**才是可以交业务的状态。
