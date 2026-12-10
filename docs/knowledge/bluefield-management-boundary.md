---
title: BlueField-3：先画清主机、DPU 与网络的管理边界
description: DPU 排障最容易踩坑的地方，是把 Host 现象直接当成 DPU 根因。先分清三条管理面。
date: 2026-12-06
category: DPU
tags: [BlueField, DPU, RShim, 管理边界]
featured: true
---

# BlueField-3：先画清主机、DPU 与网络的管理边界

BlueField-3 相关故障，常见失败模式不是「命令不会敲」，而是**观察对象搞错了**：Host 上的网卡消失、DPU Arm 系统异常、线缆/交换机侧问题，被揉成同一个「掉卡」结论。

## 三条边界

1. **Host 侧**：x86/ARM 主机 OS、主机驱动、PCIe 枚举、主机管理口
2. **DPU 侧**：BlueField SoC、BF OS / DOCA、RShim、DPU 内部网卡与加速功能
3. **网络侧**：上联交换机、光模块、PFC/路由、对端设备

排查前先写一句：「我现在看到的现象，属于哪一条边界？」写不出来就先别改配置。

## Host 侧最小确认

```bash
lspci -nn | grep -Ei 'Mellanox|BlueField|NVIDIA'
sudo lspci -vvv -s <BF_PCI_BDF> | grep -E 'LnkCap:|LnkSta:|Kernel driver'
lsmod | grep -E 'mlx5|ib_core|nvme'
dmesg -T | grep -Ei 'mlx5|bluefield|mellanox|AER|PCIe' | tail -n 80
```

确认 PCIe 是否还在、链路速率/宽度有没有掉、驱动是否还绑定。

## DPU 管理通道

RShim / 控制台是否可达，往往比「业务口 ping」更先要确认：

```bash
# 视部署方式检查 rshim 服务与设备节点
systemctl status rshim
ls -l /dev/rshim* /dev/ttyUSB* 2>/dev/null
```

能进 DPU 控制面后，再看 BF 内部系统负载、网卡状态、防火墙/零信任策略是否把管理路径掐断。

## 网络侧不要靠猜

- 管理网与业务网是否被接到了不同 VRF / VLAN
- 光模块、线缆、对端端口是否与交付拓扑一致
- 安全策略是否只放行了 Host 口、没放行 DPU 口

## 建议的排查顺序

1. Host PCIe 枚举是否还在  
2. 驱动 / 固件版本是否与变更窗口对得上  
3. RShim / Console / BMC 管理通道是否可达  
4. DPU 内部系统与接口状态  
5. 上联交换机与对端路径  

把边界画清楚，很多「玄学掉卡」会变成可分工的工单：主机组、DPU 组、网络组各查一段，而不是所有人同时改同一台机器。
