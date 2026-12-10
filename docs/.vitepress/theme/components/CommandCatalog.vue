<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useData } from 'vitepress'
import { commands as staticCommands } from '../data/commands'
import { matchesQuery } from '../data/catalog'
import { useCatalogFilters } from '../composables/useCatalogFilters'
import { apiFetch, normalizeApiBase } from '../data/site-api'
import CatalogEditor from './CatalogEditor.vue'
import EmptyState from './EmptyState.vue'

interface CommandItem {
  id: string
  category: string
  title: string
  command: string
  description: string
  requirement: string
  guide: string
}

const { theme } = useData()
const remote = ref<CommandItem[]>([])
const { q: query, category, reset } = useCatalogFilters(['q', 'category'])
const copied = ref('')
const feedback = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
let copyAttempt = 0

const commands = computed(() => {
  const map = new Map<string, CommandItem>()
  for (const item of staticCommands) map.set(item.id, item)
  for (const item of remote.value) map.set(item.id, item)
  return [...map.values()]
})
const categories = computed(() => [...new Set(commands.value.map(item => item.category))])
const results = computed(() => commands.value.filter(item => (!category.value || item.category === category.value)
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

async function loadRemote() {
  const base = normalizeApiBase((theme.value as { siteApi?: string; commentApi?: string }).siteApi
    ?? (theme.value as { commentApi?: string }).commentApi)
  if (!base) return
  try {
    const data = await apiFetch<{ posts: Array<{
      slug: string
      title: string
      description: string
      category: string
      extra?: Record<string, unknown>
    }> }>(base, '/api/posts?collection=commands')
    remote.value = (data.posts ?? []).map(post => ({
      id: post.slug,
      category: post.category || String(post.extra?.category || '其他'),
      title: post.title,
      command: String(post.extra?.command || ''),
      description: post.description,
      requirement: String(post.extra?.requirement || ''),
      guide: String(post.extra?.guide || post.category || '')
    })).filter(item => item.command)
  } catch {
    remote.value = []
  }
}

onMounted(loadRemote)
onUnmounted(() => { ++copyAttempt; clearTimeout(timer) })
</script>

<template>
  <section class="catalog" aria-label="命令快速查找">
    <CatalogEditor kind="commands" @published="loadRemote" />
    <div class="catalog-tools">
      <label class="catalog-search">查找命令<input v-model="query" type="search" placeholder="输入命令、用途或依赖名称" autocomplete="off"></label>
      <label>命令分类<select v-model="category"><option value="">全部分类</option><option v-if="category && !categories.includes(category)" :value="category">{{ category }}（未收录）</option><option v-for="item in categories" :key="item">{{ item }}</option></select></label>
    </div>
    <p class="catalog-hint">筛选保存在网址中；新发布的命令会即时出现。</p>
    <div class="catalog-summary"><span role="status">找到 {{ results.length }} / {{ commands.length }} 条命令</span><button v-if="query || category" type="button" @click="reset">重置筛选</button></div>
    <p class="catalog-feedback" role="status">{{ feedback }}</p>
    <div class="catalog-results">
      <article v-for="item in results" :key="item.id" class="catalog-card">
        <span class="catalog-meta">{{ item.category }} · 只读</span>
        <h3>{{ item.title }}</h3><p>{{ item.description }}</p>
        <div class="catalog-command"><code>{{ item.command }}</code><button type="button" :aria-label="`复制命令：${item.command}`" @click="copy(item.id, item.command)">{{ copied === item.id ? '已复制' : '复制' }}</button></div>
        <p class="catalog-requirement">{{ item.requirement }}</p>
        <a v-if="item.guide" :href="`#${item.guide}`">查看使用说明</a>
      </article>
    </div>
    <EmptyState
      v-if="!results.length"
      kind="filtered"
      title="没有匹配的命令"
      description="试试更换关键词或分类，或重置筛选条件。"
      primary-label="显示全部命令"
      @primary="reset"
    />
  </section>
</template>
