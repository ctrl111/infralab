<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useData } from 'vitepress'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'
import { useWorkbenchLink } from '../composables/useWorkbenchLink'
import PassphraseUnlock from '../../../../docs/.vitepress/theme/components/PassphraseUnlock.vue'

interface PostItem {
  title: string
  date: string
  collection: string
  url: string
  slug: string
}

const { theme } = useData()
const workbenchLink = useWorkbenchLink()
const apiBase = ref('')
const unlocked = ref(false)
const posts = ref<PostItem[]>([])
const error = ref('')
const loading = ref(false)

function syncUnlock() {
  unlocked.value = Boolean(readOwnerSession())
}

async function load() {
  syncUnlock()
  apiBase.value = normalizeApiBase((theme.value as { workbenchApi?: string; siteApi?: string }).workbenchApi
    ?? (theme.value as { siteApi?: string }).siteApi)
  if (!apiBase.value) {
    error.value = '尚未配置 API。'
    return
  }
  if (!unlocked.value) {
    posts.value = []
    error.value = ''
    return
  }
  loading.value = true
  error.value = ''
  try {
    const data = await apiFetch<{ posts: PostItem[] }>(apiBase.value, '/api/posts?private=1', { owner: true })
    posts.value = data.posts ?? []
  } catch (err) {
    error.value = err instanceof Error ? err.message : '加载失败'
    posts.value = []
    syncUnlock()
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="online-private">
    <h2>线上私人记录</h2>
    <p class="composer-notice">需要口令才能查看。会话有时效，到期后重新输入；可与公开站跨域使用同一套 API。</p>
    <PassphraseUnlock :api-base="apiBase" @unlocked="load" @locked="load" />
    <p v-if="loading">加载中…</p>
    <p v-else-if="error" class="composer-feedback">{{ error }}</p>
    <ul v-else-if="unlocked && posts.length" class="online-list">
      <li v-for="item in posts" :key="`${item.collection}/${item.slug}`">
        <a :href="workbenchLink(item.url)">{{ item.title }}</a>
        <span>{{ item.collection }} · {{ item.date }}</span>
      </li>
    </ul>
    <p v-else-if="unlocked" class="composer-feedback">还没有线上私人记录。可在记录工具里「保存到线上」。</p>
  </section>
</template>
