<script setup>
import ContentCatalog from '../.vitepress/theme/components/ContentCatalog.vue'
import { data as articles } from '../.vitepress/theme/data/cases.data'
</script>

# 故障案例库

把一次故障变成下一次排查的起点。

收录经过验证与脱敏的故障记录，支持关键词、分类和标签筛选。

<ContentCatalog :articles="articles" kind="cases" />

## 记录规范

每篇案例包含：现象、环境、排查、根因、解决方案和经验总结。

使用[故障记录模板](./template)开始记录。区分已确认事实与待验证假设，并对日志中的主机名、IP 和业务信息脱敏。
