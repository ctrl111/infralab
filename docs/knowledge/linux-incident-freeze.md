---
title: Linux 故障排查：先冻结现场，再谈修复
description: 故障当下最贵的是证据。先固定时间线、日志与变更窗口，再决定重启还是改配置。
date: 2026-12-03
category: Linux
tags: [排查, 日志, journalctl, 时间线]
featured: true
---

# Linux 故障排查：先冻结现场，再谈修复

线上异常时最常见的浪费，是**还没看日志就重启**。重启可能恢复业务，但也会抹掉本次启动内的关键证据。正确顺序是：冻结现场 → 建时间线 → 提出可证伪假设 → 再动手。

## 1. 对齐时间与主机身份

```bash
date -Is
timedatectl
hostnamectl
uname -a
uptime -p
```

确认时区、NTP 是否正常。跨主机对比日志时，时钟漂移会直接毁掉时间线。

## 2. 固定内核与系统日志

```bash
# 本次启动的内核日志
journalctl -k -b --no-pager | tee /tmp/kmsg-$(date +%Y%m%d-%H%M%S).log

# 故障前后一段时间的系统日志（按实际窗口调整）
journalctl --since "2 hours ago" --no-pager | tee /tmp/journal-window.log
```

有 dmesg 习惯也可以并行保留：

```bash
dmesg -T | tee /tmp/dmesg-$(date +%Y%m%d-%H%M%S).log
```

原始输出先落盘，再做 `grep`。过滤后的片段不能替代原文。

## 3. 记录资源与变更窗口

```bash
free -h
df -h
cat /proc/loadavg
ip -br link
ss -ltnp | head
```

同时问清楚业务侧：

- 首次发现时间 / 最近一次正常时间
- 近期是否发版、改路由、换驱动、动过 BIOS / BMC
- 影响范围是单机、机架还是整池

把这些写进同一张时间线表，而不是散落在聊天里。

## 4. 再决定下一步

现场齐了之后，才在下面几类动作里选：

1. **可逆且局部**：限流、摘流、隔离进程
2. **需要窗口**：重启服务、重载驱动、failover
3. **高风险**：重装系统、刷固件、大规模回滚

没有时间线的「先重启试试」，最后往往变成第二次故障。
