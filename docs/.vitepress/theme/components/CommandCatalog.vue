<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { commands } from '../data/commands'
import { matchesQuery } from '../data/catalog'
import { useCatalogFilters } from '../composables/useCatalogFilters'

const { q: query, category, reset } = useCatalogFilters(['q', 'category'])
const copied = ref('')
const feedback = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
let copyAttempt = 0
const categories = [...new Set(commands.map(item => item.category))]
const results = computed(() => commands.filter(item => (!category.value || item.category === category.value)
  && matchesQuery(query.value, [item.title, item.category, item.command, item.description, item.requirement])))
async function copy(id: string, command: string) {
  const attempt = ++copyAttempt
  clearTimeout(timer)
  copied.value = ''; feedback.value = ''
  try {
    await navigator.clipboard.writeText(command)
    if (attempt !== copyAttempt) return
    copied.value = id; feedback.value = `已复制：${command}`
  } catch {
    if (attempt !== copyAttempt) return
    feedback.value = '无法访问剪贴板，请选中命令手动复制。'
  }
  timer = setTimeout(() => { copied.value = ''; feedback.value = '' }, 4000)
}
onUnmounted(() => { ++copyAttempt; clearTimeout(timer) })
</script>

<template>
  <section class="catalog" aria-label="命令快速查找">
    <div class="catalog-tools">
      <label class="catalog-search">查找命令<input v-model="query" type="search" placeholder="输入命令、用途或依赖名称" autocomplete="off"></label>
      <label>命令分类<select v-model="category"><option value="">全部分类</option><option v-if="category && !categories.includes(category)" :value="category">{{ category }}（未收录）</option><option v-for="item in categories" :key="item">{{ item }}</option></select></label>
    </div>
    <p class="catalog-hint">筛选条件保存在网址中，可收藏或分享当前页面。</p>
    <div class="catalog-summary"><span role="status">找到 {{ results.length }} / {{ commands.length }} 条命令</span><button v-if="query || category" type="button" @click="reset">重置筛选</button></div>
    <p class="catalog-feedback" role="status">{{ feedback }}</p>
    <div class="catalog-results">
      <article v-for="item in results" :key="item.id" class="catalog-card">
        <span class="catalog-meta">{{ item.category }} · 只读</span>
        <h3>{{ item.title }}</h3><p>{{ item.description }}</p>
        <div class="catalog-command"><code>{{ item.command }}</code><button type="button" :aria-label="`复制命令：${item.command}`" @click="copy(item.id, item.command)">{{ copied === item.id ? '已复制' : '复制' }}</button></div>
        <p class="catalog-requirement">{{ item.requirement }}</p>
        <a :href="`#${item.guide}`">查看使用说明</a>
      </article>
    </div>
    <div v-if="!results.length" class="catalog-empty"><p>没有匹配的命令，试试其他关键词。</p><button type="button" @click="reset">显示全部命令</button></div>
  </section>
</template>
