<script setup lang="ts">
import { computed, onMounted, ref, watch, type Component } from 'vue'
import { useData, withBase } from 'vitepress'
import {
  Calendar,
  FileText,
  FolderOpen,
  LayoutGrid,
  LayoutList,
  EyeOff,
  Plus,
  Search
} from '@lucide/vue'
import { filterArticles, type Article } from '../data/catalog'
import { CATALOG_CATEGORIES, categoryTone as toneOf } from '../data/catalog-categories'
import { categoryIcon as iconOf } from '../data/category-icons'
import { useCatalogFilters } from '../composables/useCatalogFilters'
import { setPopulatedCategories } from '../composables/useSidebarCatalogPresence'
import { apiFetch, normalizeApiBase } from '../data/site-api'
import { useAdminSession } from '../composables/useAdminSession'
import CatalogEditor, { type CatalogStudioDraft } from './CatalogEditor.vue'
import EmptyState from './EmptyState.vue'
import UnlockModal from './UnlockModal.vue'

const props = defineProps<{
  articles: Article[]
  kind: 'knowledge' | 'cases' | 'commands'
  title: string
  description: string
}>()

const { theme } = useData()
const { unlocked, refresh } = useAdminSession()
const remote = ref<Article[]>([])
const unlockOpen = ref(false)
const pendingCreate = ref(false)
const pendingArticleUrl = ref('')
const view = ref<'list' | 'grid'>('grid')
const editor = ref<{ openStudio: (draft?: CatalogStudioDraft) => void } | null>(null)
const { q: query, category, tag, sort, reset } = useCatalogFilters()

const kindPath = computed(() => {
  if (props.kind === 'cases') return { label: '故障案例', href: '/cases/' }
  if (props.kind === 'commands') return { label: '命令手册', href: '/commands/' }
  return { label: '知识库', href: '/knowledge/' }
})

const unitLabel = computed(() => {
  if (props.kind === 'cases') return '案例'
  if (props.kind === 'commands') return '命令'
  return '文章'
})

function articleSlug(article: Article): string {
  const read = article.url.match(/[?&]slug=([^&]+)/)
  if (read?.[1]) return decodeURIComponent(read[1])
  const path = article.url.replace(/\.html$/i, '').replace(/\/+$/, '')
  const parts = path.split('/').filter(Boolean)
  return parts[parts.length - 1] || article.url
}

const articles = computed(() => {
  const map = new Map<string, Article>()
  for (const article of props.articles) {
    map.set(`${article.private ? 'p' : 'o'}:${articleSlug(article)}`, article)
  }
  for (const article of remote.value) {
    // API 同名条目覆盖仓库种子文，避免编辑后出现重复卡片。
    map.set(`${article.private ? 'p' : 'o'}:${articleSlug(article)}`, article)
  }
  return [...map.values()]
})
const populatedCategories = computed(() =>
  [...new Set(articles.value.map(article => article.category).filter(Boolean))].sort((a, b) => {
    const ai = (CATALOG_CATEGORIES as readonly string[]).indexOf(a)
    const bi = (CATALOG_CATEGORIES as readonly string[]).indexOf(b)
    if (ai >= 0 && bi >= 0) return ai - bi
    if (ai >= 0) return -1
    if (bi >= 0) return 1
    return a.localeCompare(b, 'zh')
  })
)
const categories = computed(() => {
  const used = populatedCategories.value
  const extras = category.value && !used.includes(category.value) ? [category.value] : []
  return [...used, ...extras]
})
const tags = computed(() => [...new Set(articles.value.flatMap(article => article.tags))].sort())
const results = computed(() => filterArticles(articles.value, query.value, category.value, tag.value, sort.value))
const active = computed(() => !!(query.value || category.value || tag.value || sort.value !== 'newest'))
const privateCount = computed(() => articles.value.filter(item => item.private).length)

watch(
  populatedCategories,
  value => {
    setPopulatedCategories(props.kind, value)
  },
  { immediate: true }
)

async function loadRemote() {
  refresh()
  const base = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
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
      private?: boolean
    }> }>(base, `/api/posts?collection=${props.kind}`, { owner: unlocked.value })
    remote.value = (data.posts ?? []).map(post => ({
      title: post.title,
      description: post.description,
      category: post.category,
      tags: post.tags ?? [],
      date: post.date,
      url: post.url,
      featured: post.featured === true,
      private: post.private === true
    }))
  } catch {
    remote.value = []
  }
}

function articleHref(article: Article): string | undefined {
  if (article.private && !unlocked.value) return undefined
  return withBase(article.url)
}

function openArticle(article: Article, event?: Event) {
  if (article.private && !unlocked.value) {
    event?.preventDefault()
    pendingArticleUrl.value = withBase(article.url)
    unlockOpen.value = true
    return
  }
  const href = withBase(article.url)
  if (event) return
  if (typeof window !== 'undefined') window.location.href = href
}

function openCreate() {
  refresh()
  if (!unlocked.value) {
    pendingCreate.value = true
    unlockOpen.value = true
    return
  }
  editor.value?.openStudio()
}

function onUnlocked() {
  refresh()
  void loadRemote()
  if (pendingCreate.value && unlocked.value) {
    pendingCreate.value = false
    editor.value?.openStudio()
    return
  }
  if (pendingArticleUrl.value && unlocked.value) {
    const url = pendingArticleUrl.value
    pendingArticleUrl.value = ''
    if (typeof window !== 'undefined') window.location.href = url
  }
}

function onLocked() {
  pendingCreate.value = false
  pendingArticleUrl.value = ''
  void loadRemote()
}

function categoryTone(category: string) {
  return toneOf(category)
}

function categoryIcon(category: string): Component {
  return iconOf(category)
}

function goTemplate() {
  if (typeof window !== 'undefined') window.location.href = withBase('/cases/template')
}

onMounted(loadRemote)
</script>

<template>
  <section class="catalog-page" :aria-label="title">
    <nav class="catalog-breadcrumb" aria-label="面包屑">
      <a :href="withBase('/')">首页</a>
      <span>/</span>
      <span>{{ kindPath.label }}</span>
    </nav>

    <header class="catalog-hero">
      <div class="catalog-hero-copy">
        <p class="catalog-heading" role="heading" aria-level="1">{{ title }}</p>
        <p class="catalog-lead">{{ description }}</p>
        <div class="catalog-stats">
          <span class="catalog-stat">
            <FileText :size="14" :stroke-width="1.75" />
            <strong>{{ articles.length }}</strong> 篇{{ unitLabel }}
          </span>
          <span class="catalog-stat">
            <FolderOpen :size="14" :stroke-width="1.75" />
            <strong>{{ categories.length }}</strong> 个分类
          </span>
          <span v-if="privateCount" class="catalog-stat">
            <EyeOff :size="14" :stroke-width="1.75" />
            <strong>{{ privateCount }}</strong> 篇不公开
          </span>
        </div>
      </div>
      <button
        v-if="unlocked"
        type="button"
        class="catalog-primary"
        @click="openCreate"
      >
        <Plus :size="16" :stroke-width="2.25" />
        新建
      </button>
    </header>

    <CatalogEditor ref="editor" :kind="kind" hide-launch @published="loadRemote" @deleted="loadRemote" />

    <div class="catalog-toolbar">
      <label class="catalog-search">
        <Search :size="15" :stroke-width="1.75" aria-hidden="true" />
        <input
          v-model="query"
          class="catalog-search-input"
          type="search"
          placeholder="搜索标题、简介或标签"
          autocomplete="off"
          aria-label="关键词"
        >
      </label>
      <select v-model="category" aria-label="分类">
        <option value="">全部分类</option>
        <option v-if="category && !categories.includes(category)" :value="category">{{ category }}（未收录）</option>
        <option v-for="item in categories" :key="item">{{ item }}</option>
      </select>
      <select v-if="tags.length || tag" v-model="tag" aria-label="标签">
        <option value="">全部标签</option>
        <option v-if="tag && !tags.includes(tag)" :value="tag">{{ tag }}（未收录）</option>
        <option v-for="item in tags" :key="item">{{ item }}</option>
      </select>
      <select v-model="sort" aria-label="排序">
        <option value="newest">最新优先</option>
        <option value="oldest">最早优先</option>
      </select>
      <div class="catalog-view" role="group" aria-label="视图">
        <button type="button" :aria-pressed="view === 'list'" title="列表" @click="view = 'list'">
          <LayoutList :size="15" />
        </button>
        <button type="button" :aria-pressed="view === 'grid'" title="卡片" @click="view = 'grid'">
          <LayoutGrid :size="15" />
        </button>
      </div>
    </div>

    <div v-if="active" class="catalog-summary">
      <span role="status">显示 {{ results.length }} / {{ articles.length }}</span>
      <button type="button" @click="reset">重置筛选</button>
    </div>

    <div v-if="results.length" class="catalog-results" :class="view === 'grid' ? 'is-grid' : 'is-list'">
      <article
        v-for="article in results"
        :key="`${article.private ? 'p' : 'o'}:${article.url}`"
        class="catalog-card"
        :class="[
          categoryTone(article.category),
          { 'is-private': article.private, 'is-locked': article.private && !unlocked }
        ]"
        role="link"
        tabindex="0"
        @click="openArticle(article)"
        @keydown.enter.prevent="openArticle(article)"
      >
        <div class="catalog-card-corner">
          <span
            v-if="article.private"
            class="catalog-private-mark"
            title="不公开"
            aria-label="不公开"
          >
            <EyeOff :size="13" :stroke-width="2" aria-hidden="true" />
          </span>
          <time class="catalog-date" :datetime="article.date">
            <Calendar :size="13" :stroke-width="1.75" aria-hidden="true" />
            {{ article.date }}
          </time>
        </div>
        <div class="catalog-card-top">
          <div class="catalog-card-icon" :class="categoryTone(article.category)" aria-hidden="true">
            <component :is="categoryIcon(article.category)" :size="18" :stroke-width="1.75" />
          </div>
          <div class="catalog-card-copy">
            <p class="catalog-title">
              <a
                :href="articleHref(article)"
                :title="article.title"
                :aria-disabled="article.private && !unlocked ? 'true' : undefined"
                @click.stop="openArticle(article, $event)"
              >{{ article.title }}</a>
            </p>
            <p class="catalog-desc">{{ article.description }}</p>
          </div>
        </div>
        <div class="catalog-card-foot">
          <span class="catalog-chip" :class="categoryTone(article.category)">{{ article.category || '未分类' }}</span>
          <div v-if="article.tags.length" class="catalog-tags" aria-label="文章标签">
            <button
              v-for="item in article.tags.slice(0, 4)"
              :key="item"
              type="button"
              :aria-pressed="tag === item"
              @click.stop="tag = tag === item ? '' : item"
            >{{ item }}</button>
          </div>
        </div>
      </article>
    </div>

    <EmptyState
      v-else-if="articles.length"
      kind="filtered"
      title="没有匹配的内容"
      description="试试更换关键词、分类或标签，或重置筛选条件。"
      primary-label="重置筛选"
      @primary="reset"
    />
    <EmptyState
      v-else
      kind="empty"
      :title="kind === 'cases' ? '还没有故障案例' : kind === 'commands' ? '还没有命令条目' : '还没有文章'"
      :description="kind === 'cases'
        ? '记录每一次故障现象、排查过程和维修结果，逐步建立可复用的工程经验。'
        : kind === 'commands'
          ? '把常用排查命令整理成可检索手册，方便下次快速复用。'
          : '从 GPU、DPU、网络到 Linux，把可复用的工程笔记写在这里。'"
      :primary-label="kind === 'cases' ? '新建故障案例' : kind === 'commands' ? '新建命令' : '写第一篇'"
      :secondary-label="kind === 'cases' ? '查看记录模板' : undefined"
      @primary="openCreate"
      @secondary="goTemplate"
    />

    <UnlockModal v-model:open="unlockOpen" @unlocked="onUnlocked" @locked="onLocked" />
  </section>
</template>
