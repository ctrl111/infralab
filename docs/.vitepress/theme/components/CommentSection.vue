<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import { apiFetch, normalizeApiBase } from '../data/site-api'

interface CommentItem {
  id: string
  nick: string
  body: string
  created_at: string
}

const { theme, page } = useData()
const apiBase = ref('')
const comments = ref<CommentItem[]>([])
const nick = ref('')
const body = ref('')
const website = ref('')
const feedback = ref('')
const loading = ref(false)
const submitting = ref(false)

function commentPath(): string {
  const relative = page.value.relativePath?.replace(/\\/g, '/') ?? ''
  if (relative.endsWith('.md')) {
    const withoutExt = relative.slice(0, -3)
    if (withoutExt.endsWith('/index')) return `/${withoutExt.slice(0, -'/index'.length) || ''}` || '/'
    return `/${withoutExt}`
  }
  return '/'
}

async function load() {
  apiBase.value = normalizeApiBase((theme.value as { siteApi?: string; commentApi?: string }).siteApi
    ?? (theme.value as { commentApi?: string }).commentApi)
  if (!apiBase.value) return
  loading.value = true
  try {
    const data = await apiFetch<{ comments: CommentItem[] }>(
      apiBase.value,
      `/api/comments?path=${encodeURIComponent(commentPath())}`
    )
    comments.value = data.comments ?? []
  } catch {
    comments.value = []
  } finally {
    loading.value = false
  }
}

async function submit() {
  if (!apiBase.value) return
  submitting.value = true
  feedback.value = ''
  try {
    await apiFetch(apiBase.value, '/api/comments', {
      method: 'POST',
      body: JSON.stringify({
        path: commentPath(),
        nick: nick.value,
        body: body.value,
        website: website.value
      })
    })
    body.value = ''
    feedback.value = '评论已发布。'
    await load()
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '评论失败'
  } finally {
    submitting.value = false
  }
}

onMounted(load)
watch(() => page.value.relativePath, load)
</script>

<template>
  <section v-if="apiBase" class="comment-section">
    <h2>评论</h2>
    <p class="comment-hint">游客可直接留言，无需登录。</p>
    <p v-if="loading" class="comment-hint">加载评论…</p>
    <ul v-else-if="comments.length" class="comment-list">
      <li v-for="item in comments" :key="item.id" class="comment-item">
        <div class="comment-meta"><strong>{{ item.nick }}</strong><time :datetime="item.created_at">{{ item.created_at.slice(0, 16).replace('T', ' ') }}</time></div>
        <p class="comment-body">{{ item.body }}</p>
      </li>
    </ul>
    <p v-else class="comment-empty">还没有评论。</p>
    <form class="comment-form" @submit.prevent="submit">
      <label class="comment-honeypot" aria-hidden="true">网站<input v-model="website" tabindex="-1" autocomplete="off"></label>
      <label>昵称<input v-model="nick" maxlength="32" required autocomplete="nickname"></label>
      <label>内容<textarea v-model="body" rows="4" maxlength="2000" required /></label>
      <button type="submit" :disabled="submitting">{{ submitting ? '提交中…' : '发表评论' }}</button>
    </form>
    <p v-if="feedback" class="comment-feedback" role="status">{{ feedback }}</p>
  </section>
</template>
