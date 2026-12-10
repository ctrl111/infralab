---
title: GPU 服务器日常巡检：从基线到异常信号
description: 用可复用的采集顺序，把 UUID、驱动、温度、功耗与错误计数固定成一份能对比的巡检记录。
date: 2026-12-01
category: GPU
tags: [巡检, NVIDIA, 基线, nvidia-smi]
featured: true
---

# GPU 服务器日常巡检：从基线到异常信号

巡检不是「看一眼 nvidia-smi」，而是留下**可对比的现场快照**。索引会变，UUID 相对稳定；单次采样只说明当下，基线才说明「正常长什么样」。

## 1. 固定身份信息

先确认主机、时间与 GPU 身份，避免事后对不上机：

```bash
date -Is
hostname
nvidia-smi -L
nvidia-smi --query-gpu=index,uuid,name,driver_version --format=csv
```

把 `UUID`、驱动版本写入当日记录。后续所有告警、宕机、热迁移都按 UUID 对齐，不要只记 `GPU 0`。

## 2. 采集运行态

```bash
nvidia-smi
nvidia-smi -q -d PERFORMANCE,TEMPERATURE,POWER,ECC,CLOCK
```

关注这些字段是否偏离基线：

| 项 | 看什么 |
| --- | --- |
| 温度 / 功耗 | 是否持续顶在上限附近 |
| 显存 used/total | 是否异常占满或泄漏趋势 |
| ECC / 退役页 | 是否新增不可纠正错误 |
| Persistence / 驱动 | 驱动是否被意外卸载或降级 |

有训练或推理负载时，再补一条进程视图：

```bash
nvidia-smi --query-compute-apps=gpu_uuid,pid,process_name,used_memory --format=csv
```

## 3. 拓扑与互联（多卡机）

多卡节点建议周期性核对 NVLink / PCIe 拓扑是否仍符合交付时的预期：

```bash
nvidia-smi topo -m
```

矩阵里若出现异常的 `X`、带宽档位回落，或跨 NUMA 路径突然变多，优先排查线缆、转接板与固件，而不是先怀疑训练框架。

## 4. 写进基线，而不是聊天记录

每台机建议保留一份最小基线：

- 驱动 / CUDA / 容器运行时版本
- 空闲与满载温度、功耗区间
- 拓扑截图或 `topo -m` 原文
- 上次巡检时间与执行人

异常时先回答三句话：**何时开始、和基线差在哪、近期改过什么**。这三句比立刻重装驱动更有用。
