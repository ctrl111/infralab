<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useData } from 'vitepress'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'
import { renderMarkdown } from '../data/render-markdown'
import PassphraseUnlock from './PassphraseUnlock.vue'

interface Post {
  title: string
  description: string
  category: string
  tags: string[]
  date: string
  body: string
  collection: string
  slug: string
  private?: boolean
  extra?: Record<string, unknown>
}

const PRIVATE = new Set(['notes', 'drafts', 'incidents', 'assets'])

const { theme } = useData()
const apiBase = ref('')
const post = ref<Post | null>(null)
const error = ref('')
const loading = ref(false)
const needsUnlock = ref(false)
const html = computed(() => post.value ? renderMarkdown(post.value.body || '') : '')

async function load() {
  apiBase.value = normalizeApiBase((theme.value as { siteApi?: string; commentApi?: string }).siteApi
    ?? (theme.value as { commentApi?: string }).commentApi)
  const params = new URLSearchParams(location.search)
  const collection = params.get('collection') || ''
  const slug = params.get('slug') || ''
  needsUnlock.value = PRIVATE.has(collection)
  if (!apiBase.value) {
    error.value = '尚未配置 API 地址（themeConfig.siteApi）。'
    return
  }
  if (!collection || !slug) {
    error.value = '缺少 collection 或 slug 参数。'
    return
  }
  if (needsUnlock.value && !readOwnerSession()) {
    error.value = '私人内容需要口令解锁后才能查看。'
    post.value = null
    return
  }
  loading.value = true
  error.value = ''
  post.value = null
  try {
    const data = await apiFetch<{ post: Post }>(
      apiBase.value,
      `/api/posts/${collection}/${encodeURIComponent(slug)}`,
      { owner: needsUnlock.value }
    )
    post.value = data.post
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载失败'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <article class="post-reader">
    <PassphraseUnlock v-if="needsUnlock" :api-base="apiBase" @unlocked="load" @locked="load" />
    <p v-if="loading">加载中…</p>
    <p v-else-if="error" class="post-reader-error">{{ error }}</p>
    <template v-else-if="post">
      <p class="post-reader-meta">
        <span v-if="post.category">{{ post.category }}</span>
        <time :datetime="post.date">{{ post.date }}</time>
      </p>
      <h1>{{ post.title }}</h1>
      <p v-if="post.description" class="post-reader-desc">{{ post.description }}</p>
      <p v-if="post.tags?.length" class="post-reader-tags">
        <span v-for="tag in post.tags" :key="tag">{{ tag }}</span>
      </p>
      <div v-if="post.collection === 'commands' && post.extra?.command" class="post-reader-command">
        <pre><code>{{ post.extra.command }}</code></pre>
        <p v-if="post.extra.requirement">{{ post.extra.requirement }}</p>
      </div>
      <div class="post-reader-body vp-doc" v-html="html" />
    </template>
  </article>
</template>
