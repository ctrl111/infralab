---
title: 多卡 GPU 拓扑基线：读懂 nvidia-smi topo
description: 交付与扩容后如何固化 NVLink/PCIe 拓扑基线，并在性能回退时快速比对。
date: 2026-12-08
category: GPU
tags: [NVLink, 拓扑, 基线, H200]
---

# 多卡 GPU 拓扑基线：读懂 nvidia-smi topo

多卡训练变慢、NCCL 异常、跨卡带宽掉档，第一眼往往不该看框架日志，而该看**拓扑是否还和交付时一致**。

## 采集拓扑

```bash
nvidia-smi topo -m
nvidia-smi topo -p2p r
```

把完整输出连同主机名、驱动版本、采集时间一并保存。矩阵里的标记大致表示路径类型，例如 NVLink 档位、PCIe、跨 NUMA 等（具体图例以当前驱动文档为准）。

## 基线该长什么样

交付验收时至少固定：

- 同板卡内 GPU 之间是否为预期 NVLink 全连接或分区连接
- 跨 CPU / 跨 PCIe Switch 的路径是否可接受
- 是否存在意外的 `SYS` / 远路径成为热点通信对

扩容、换板、重插线缆、升级固件后，用同一命令重采并做 diff。

## 异常时怎么读

1. **某对 GPU 从 NVLink 变成更远路径**：优先查线缆、NVSwitch / 桥片、物理安装  
2. **整机组拓扑「看起来正常」但带宽测不上去**：继续查时钟、电源策略、ECC、以及是否绑核错误  
3. **只有特定进程慢**：结合 `CUDA_VISIBLE_DEVICES`、进程实际落在哪些 UUID 上

## 和业务指标一起看

拓扑基线要和一次简单带宽/延迟自测一起存档，例如业务侧认可的 NCCL test 或内部 microbenchmark。只有拓扑矩阵、没有性能数字，后期很难判断「变慢多少算异常」。

## 一句话原则

拓扑是基础设施契约。契约变了，先修契约，再调软件参数。
