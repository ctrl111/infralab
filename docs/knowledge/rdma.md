---
title: RDMA、InfiniBand 与 RoCE 的知识地图
description: 从技术概念到网络路径，梳理高速互联的学习顺序。
date: 2026-11-19
category: 网络
tags: [RDMA, RoCE, 排查]
---

# RDMA、InfiniBand 与 RoCE 的知识地图

这是一篇用于搭建知识体系的示例笔记。

## 概念层

RDMA 是远程直接内存访问技术。InfiniBand 与 RoCE 是理解 RDMA 网络时需要区分的技术体系；RoCE 在以太网上承载 RDMA。

## 排查层

从端到端路径整理信息：应用、操作系统、网卡、物理链路和交换网络。先确认实际使用的接口与路径，再开展性能分析。

## 实验记录

记录拓扑、MTU、驱动和固件版本。性能结果应同时注明消息大小、并发条件与测量工具，避免脱离环境比较数字。
