---
aside: false
outline: false
prev: false
next: false
comments: false
collection: true
---

<script setup>
import ContentCatalog from '../.vitepress/theme/components/ContentCatalog.vue'
import { data as articles } from '../.vitepress/theme/data/cases.data'
</script>

<ContentCatalog
  :articles="articles"
  kind="cases"
  title="故障案例"
  description="经过验证的排查复盘。不公开案例需先解锁。"
/>
