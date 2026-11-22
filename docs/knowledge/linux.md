---
title: Linux 故障排查：先保留现场
description: 用时间、主机与内核日志构建排查起点。
date: 2026-11-18
category: Linux
tags: [日志, 排查, 时间线]
---

# Linux 故障排查：先保留现场

## 确认时间和主机

```bash
date -Is
hostname
uname -r
```

记录时区与内核版本，使不同设备的日志可以对应到同一条时间线。

## 查看本次启动的内核日志

```bash
journalctl -k -b --no-pager
```

`-k` 筛选内核消息，`-b` 限制为本次启动，`--no-pager` 直接输出。部分系统需要额外日志读取权限。

## 建立时间线

将首次出现时间、近期变更、告警与恢复时间并列记录。保留原始输出，再提出假设与验证步骤。
