<script setup>
import ContentCatalog from '../.vitepress/theme/components/ContentCatalog.vue'
import { data as articles } from '../.vitepress/theme/data/articles.data'
</script>

# 知识地图

沿着计算、互联与操作系统三个层次，建立可复用的运维知识体系。

## 全部笔记

按关键词、分类与标签查找笔记；多个关键词用空格分隔。

<ContentCatalog :articles="articles" kind="knowledge" />

## 按领域入门

| 领域 | 阅读入口 | 关注的问题 |
| --- | --- | --- |
| GPU 服务器 | [日常巡检](./gpu-health) | 设备识别、状态采集与基线 |
| NVIDIA DPU | [认识 BlueField-3](./bluefield) | 主机与 DPU 的管理边界 |
| 高速网络 | [RDMA 与 RoCE](./rdma) | 理解链路与协议层次 |
| Linux | [排查起点](./linux) | 从现场信息建立时间线 |

::: tip 内容说明
当前内容为项目初始化示例。生产操作前应核对设备型号、驱动版本与维护流程。
:::
