<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'
import { filterArticles, type Article } from '../data/catalog'
import { useCatalogFilters } from '../composables/useCatalogFilters'
import { apiFetch, normalizeApiBase } from '../data/site-api'
import CatalogEditor from './CatalogEditor.vue'

const props = defineProps<{ articles: Article[]; kind: 'knowledge' | 'cases' }>()
const { theme } = useData()
const remote = ref<Article[]>([])
const { q: query, category, tag, sort, reset } = useCatalogFilters()

const articles = computed(() => {
  const map = new Map<string, Article>()
  for (const article of [...props.articles, ...remote.value]) map.set(article.url, article)
  return [...map.values()]
})
const categories = computed(() => [...new Set(articles.value.map(article => article.category))].sort())
const tags = computed(() => [...new Set(articles.value.flatMap(article => article.tags))].sort())
const results = computed(() => filterArticles(articles.value, query.value, category.value, tag.value, sort.value))
const active = computed(() => !!(query.value || category.value || tag.value || sort.value !== 'newest'))

async function loadRemote() {
  const base = normalizeApiBase((theme.value as { siteApi?: string; commentApi?: string }).siteApi
    ?? (theme.value as { commentApi?: string }).commentApi)
  if (!base) return
  try {
    const data = await apiFetch<{ posts: Array<{
      title: string
      description: string
      category: string
      tags: string[]
      date: string
      url: string
      featured?: boolean
    }> }>(base, `/api/posts?collection=${props.kind}`)
    remote.value = (data.posts ?? []).map(post => ({
      title: post.title,
      description: post.description,
      category: post.category,
      tags: post.tags ?? [],
      date: post.date,
      url: post.url,
      featured: post.featured === true
    }))
  } catch {
    remote.value = []
  }
}

onMounted(loadRemote)
</script>

<template>
  <section class="catalog" :aria-label="kind === 'cases' ? '案例筛选' : '文章筛选'">
    <CatalogEditor :kind="kind" @published="loadRemote" />

    <template v-if="articles.length">
      <div class="catalog-tools">
        <label class="catalog-search">关键词
          <input v-model="query" type="search" placeholder="搜索标题、简介或标签" autocomplete="off">
        </label>
        <label>分类<select v-model="category"><option value="">全部分类</option><option v-if="category && !categories.includes(category)" :value="category">{{ category }}（未收录）</option><option v-for="item in categories" :key="item">{{ item }}</option></select></label>
        <label v-if="tags.length || tag">标签<select v-model="tag"><option value="">全部标签</option><option v-if="tag && !tags.includes(tag)" :value="tag">{{ tag }}（未收录）</option><option v-for="item in tags" :key="item">{{ item }}</option></select></label>
        <label>排序<select v-model="sort"><option value="newest">最新优先</option><option value="oldest">最早优先</option></select></label>
      </div>
      <p class="catalog-hint">筛选条件保存在网址中。站内新发布的内容会与仓库文章一并显示。</p>
      <div class="catalog-summary"><span role="status">找到 {{ results.length }} / {{ articles.length }} 篇</span><button v-if="active" type="button" @click="reset">重置筛选</button></div>
      <div v-if="results.length" class="catalog-results">
        <article v-for="article in results" :key="article.url" class="catalog-card">
          <div class="catalog-meta"><span>{{ article.category }}</span><time :datetime="article.date">{{ article.date }}</time></div>
          <h3><a :href="withBase(article.url)">{{ article.title }}</a></h3>
          <p>{{ article.description }}</p>
          <div v-if="article.tags.length" class="catalog-tags" aria-label="文章标签"><button v-for="item in article.tags" :key="item" type="button" :aria-pressed="tag === item" @click="tag = tag === item ? '' : item">{{ item }}</button></div>
        </article>
      </div>
      <div v-else class="catalog-empty"><p>没有匹配的内容，试试减少关键词或清除筛选。</p><button type="button" @click="reset">显示全部内容</button></div>
    </template>
    <div v-else class="catalog-empty"><p>{{ kind === 'cases' ? '还没有公开的故障案例。可在上方解锁后直接发布。' : '还没有收录文章。可在上方解锁后直接发布。' }}</p></div>
  </section>
</template>
