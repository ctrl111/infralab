---
title: RDMA / InfiniBand / RoCE：先分清再排查
description: 把三类概念的边界说清楚，并给出从链路状态到端到端连通的最小排查路径。
date: 2026-12-05
category: 网络
tags: [RDMA, RoCE, InfiniBand, 排查]
---

# RDMA / InfiniBand / RoCE：先分清再排查

很多「RDMA 不通」工单，根因其实是把 InfiniBand 与 RoCE 的排查路径混在一起。先分清对象，再选工具。

## 概念边界

| 名称 | 它是什么 | 排查时盯什么 |
| --- | --- | --- |
| RDMA | 远程直接内存访问能力 | 应用能否注册内存、建 QP、完成传输 |
| InfiniBand | 原生 IB 交换体系 | `ibstat` / LID / SM / 物理链路 |
| RoCE | 以太网上跑 RDMA（常见为 RoCEv2） | PFC / ECN、VLAN、GID、路由与丢包 |

RoCE 看起来像「网卡 + IP」，但拥塞控制与无损以太配置往往比普通 TCP 网卡更敏感。

## 最小体检清单

### 设备是否在位

```bash
lspci -nn | grep -Ei 'Mellanox|NVIDIA|Infiniband|Ethernet controller'
ibdev2netdev
rdma link
```

确认 RDMA 设备名、对应 netdev，以及端口是否 `ACTIVE` / `UP`。

### InfiniBand 路径

```bash
ibstat
ibstatus
sminfo   # 视环境是否有 Subnet Manager
```

关注 `State: Active`、`Physical state: LinkUp`，以及速率/宽度是否符合预期。

### RoCE 路径

```bash
ip -br link
rdma link show
# 视发行版与驱动，检查 GID / RoCE 模式相关参数
cat /sys/class/infiniband/*/ports/*/gids/* 2>/dev/null | head
```

同时核对接入交换机的 PFC / ECN / DSCP 策略是否与网卡侧一致。链路灯亮不等于 RoCE 无损路径健康。

## 常见误判

1. **只看 `ping`**：ICMP 通不能证明 RDMA 路径可用。
2. **只看驱动版本字符串**：还要核对接线、光模块、对端端口与拥塞配置。
3. **把应用超时直接当网卡故障**：先分清是建链失败、重传暴增，还是纯算力/GPU 侧阻塞。

## 建议的记录模板

每次排障至少留下：

- 主机名、网卡型号、固件 / OFED 或 DOCA 版本
- `ibdev2netdev` 与 `rdma link` 原文
- 对端交换机端口、VLAN、PFC 配置摘要
- 复现命令与首次失败时间

概念对齐之后，排障路径会短很多。
