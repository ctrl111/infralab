---
title: GPU 服务器的日常巡检清单
description: 从设备识别、状态采集到基线记录，建立清晰的 GPU 巡检路径。
date: 2026-11-21
category: GPU
tags: [巡检, NVIDIA, 基线]
featured: true
---

# GPU 服务器的日常巡检清单

巡检的第一步是保留现场。将设备清单、驱动版本和采集时间放在同一份记录中，方便后续比较。

::: info 示例文章
以下展示只读采集流程，不代表任何真实生产环境的故障结论。
:::

## 识别设备

```bash
# 列出 GPU 及其 UUID
nvidia-smi -L
```

记录设备 UUID，避免仅用可能变化的索引关联历史数据。

## 采集状态

```bash
# 查看当前设备状态
nvidia-smi

# 查看详细信息
nvidia-smi -q
```

重点比较温度、显存使用、功耗与已有基线。单次采样只是一个时间点，应结合负载变化分析。

## 记录基线

| 记录项 | 说明 |
| --- | --- |
| 时间与主机 | 统一时区，记录主机名 |
| GPU UUID | 对应具体设备 |
| 驱动版本 | 与部署记录核对 |
| 业务负载 | 空闲、训练或推理 |
| 异常信息 | 保留原始输出和相关日志 |

## 下一步

出现异常时，用[故障记录模板](/cases/template)整理证据；常用采集命令见[命令手册](/commands/)。

参考：[NVIDIA System Management Interface](https://docs.nvidia.com/deploy/nvidia-smi/index.html)。
