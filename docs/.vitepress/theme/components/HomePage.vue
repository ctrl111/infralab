<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useData } from 'vitepress'
import {
  ArrowRight,
  FileText,
  TriangleAlert
} from '@lucide/vue'
import { data as seedArticles } from '../data/articles.data'
import { data as seedCases } from '../data/cases.data'
import type { Article } from '../data/catalog'
import { CATALOG_CATEGORIES } from '../data/catalog-categories'
import { categoryIcon } from '../data/category-icons'
import { apiFetch, normalizeApiBase } from '../data/site-api'
import { useAdminSession } from '../composables/useAdminSession'

const { theme } = useData()
const { unlocked, refresh } = useAdminSession()
const remote = ref<Article[]>([])

onMounted(async () => {
  refresh()
  const base = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  if (!base) return
  try {
    const data = await apiFetch<{ posts?: Article[] }>(
      base,
      '/api/posts?collection=knowledge',
      { owner: unlocked.value }
    )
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
})

function articleKey(article: Article): string {
  const fromQuery = article.url.match(/[?&]slug=([^&]+)/)
  if (fromQuery?.[1]) return decodeURIComponent(fromQuery[1])
  const path = article.url.replace(/\.html$/i, '').replace(/\/+$/, '')
  const parts = path.split('/').filter(Boolean)
  return parts[parts.length - 1] || article.url
}

const articles = computed(() => {
  const map = new Map<string, Article>()
  for (const article of seedArticles) {
    map.set(articleKey(article), article)
  }
  for (const article of remote.value) {
    map.set(articleKey(article), article)
  }
  return [...map.values()]
})

function categoryRank(category: string): number {
  const index = (CATALOG_CATEGORIES as readonly string[]).indexOf(category)
  return index >= 0 ? index : 1000
}

const fields = computed(() => {
  const groups = new Map<string, Article[]>()
  for (const article of articles.value) {
    const category = article.category?.trim()
    if (!category) continue
    const list = groups.get(category) || []
    list.push(article)
    groups.set(category, list)
  }

  return [...groups.entries()]
    .map(([category, items]) => {
      const tags = [...new Set(items.flatMap(item => item.tags))]
        .filter(Boolean)
        .slice(0, 4)
      return {
        title: category,
        count: items.length,
        tags,
        href: `/knowledge/?category=${encodeURIComponent(category)}`,
        icon: categoryIcon(category)
      }
    })
    .sort((a, b) => categoryRank(a.title) - categoryRank(b.title) || b.count - a.count)
})

const recent = computed(() =>
  [...articles.value]
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'zh'))
    .slice(0, 3)
)

const caseCount = seedCases.length
</script>

<template>
  <main class="lab-home">
    <section class="home-hero" aria-labelledby="hero-title">
      <div class="home-hero-grid" aria-hidden="true" />
      <div class="home-hero-inner">
        <div class="home-hero-copy">
          <p class="home-kicker">Infrastructure Engineering</p>
          <h1 id="hero-title">理解基础设施。<br>记录工程实践。</h1>
          <p class="home-lead">
            一个 GPU 运维工程师的技术知识库，系统整理计算、网络、Linux 与硬件等基础设施知识，以及每一次故障排查和处理的经验。
          </p>
          <div class="home-actions">
            <a class="home-btn primary" href="/knowledge/">
              探索知识库
              <ArrowRight :size="16" :stroke-width="2.25" />
            </a>
            <a class="home-btn" href="/about">关于我</a>
          </div>
        </div>

        <aside class="home-terminal" aria-label="终端示意">
          <div class="home-terminal-chrome">
            <span class="dots" aria-hidden="true">
              <span class="dot red" /><span class="dot yellow" /><span class="dot green" />
            </span>
            <em>infralab@host:~</em>
          </div>
          <pre class="home-terminal-body"><code><span class="prompt">$</span> nvidia-smi -L
GPU 0: NVIDIA H200 (<span class="accent">UUID: GPU-a1b2…</span>)
GPU 1: NVIDIA H200 (<span class="accent">UUID: GPU-c3d4…</span>)

<span class="prompt">$</span> ibstat
CA 'mlx5_0'
      State: Active
      Physical state: LinkUp
      Rate: 400

<span class="prompt">$</span> echo <span class="accent">"Keep learning."</span>
Keep learning.</code></pre>
        </aside>
      </div>
    </section>

    <section class="home-fields" aria-labelledby="fields-title">
      <div class="home-section-head">
        <h2 id="fields-title">探索技术领域</h2>
        <a href="/knowledge/">全部分类 <ArrowRight :size="14" :stroke-width="2" /></a>
      </div>
      <div v-if="fields.length" class="home-field-grid">
        <a v-for="field in fields" :key="field.href" :href="field.href" class="home-field">
          <span class="home-field-icon" aria-hidden="true">
            <component :is="field.icon" :size="18" :stroke-width="1.75" />
          </span>
          <div class="home-field-body">
            <strong class="home-field-title">{{ field.title }}</strong>
            <div v-if="field.tags.length" class="home-field-tags">
              <span v-for="tag in field.tags" :key="tag">{{ tag }}</span>
            </div>
            <span class="home-field-link">{{ field.count }} 篇笔记 →</span>
          </div>
        </a>
      </div>
      <p v-else class="home-empty-hint">暂无公开分类，去知识库写第一篇吧。</p>
    </section>

    <section class="home-split" aria-label="更新与案例">
      <div class="home-split-col">
        <div class="home-section-head">
          <h2>最近更新</h2>
          <a href="/knowledge/">查看更多 <ArrowRight :size="14" :stroke-width="2" /></a>
        </div>
        <div v-if="recent.length" class="home-recent-list">
          <a v-for="article in recent" :key="article.url" :href="article.url" class="home-recent-row">
            <span class="home-recent-icon" aria-hidden="true">
              <FileText :size="15" :stroke-width="1.75" />
            </span>
            <strong>{{ article.title }}</strong>
            <span class="home-chip">{{ article.category || '笔记' }}</span>
            <time :datetime="article.date">{{ article.date }}</time>
          </a>
        </div>
        <p v-else class="home-empty-hint">暂无公开更新。</p>
      </div>

      <div class="home-split-col">
        <div class="home-section-head">
          <h2>故障案例</h2>
          <a href="/cases/">查看全部 <ArrowRight :size="14" :stroke-width="2" /></a>
        </div>
        <a class="home-case-card" href="/cases/">
          <span class="home-case-icon" aria-hidden="true">
            <TriangleAlert :size="18" :stroke-width="1.75" />
          </span>
          <div class="home-case-copy">
            <p>
              <strong>{{ caseCount ? `已有 ${caseCount} 篇案例。` : '记录问题，沉淀经验。' }}</strong>
              从现象、日志到根因与验证，把每一次排查与修复过程整理为可复用的工程笔记。
            </p>
          </div>
          <div class="home-case-art" aria-hidden="true">
            <span class="sheet sheet-a" />
            <span class="sheet sheet-b">
              <i /><i /><i />
            </span>
          </div>
        </a>
      </div>
    </section>
  </main>
</template>
