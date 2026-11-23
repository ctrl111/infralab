<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, useRouter } from 'vitepress'
import { CloudUpload, Download } from '@lucide/vue'
import { collections, isCollection, type CollectionKey } from '../data/collections'
import { normalizeRecordDate, recordFilename, recordMarkdown } from '../data/records'
import { useDownloadConfirmation } from '../composables/useDownloadConfirmation'
import { useWorkbenchLink } from '../composables/useWorkbenchLink'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'
import PassphraseUnlock from '../../../../docs/.vitepress/theme/components/PassphraseUnlock.vue'

const kind = ref<CollectionKey>('notes')
const title = ref('')
const body = ref('')
const feedback = ref('')
const date = ref('')
const apiBase = ref('')
const unlocked = ref(false)
const uploading = ref(false)
const publishedUrl = ref('')
const router = useRouter()
const { theme } = useData()
const workbenchLink = useWorkbenchLink()
let previousRouteGuard: typeof router.onBeforeRouteChange
const markdown = computed(() => recordMarkdown(kind.value, title.value, body.value, date.value))
const filename = computed(() => recordFilename(title.value, date.value))
const { canConfirm, isConfirmed, request, confirm } = useDownloadConfirmation(markdown)
const hasContent = computed(() => Boolean(title.value.trim() || body.value.trim()))
const dirty = computed(() => hasContent.value && !isConfirmed.value)
const onlineReady = computed(() => Boolean(apiBase.value) && unlocked.value)

watch(markdown, () => { feedback.value = ''; publishedUrl.value = '' })

function syncUnlock() {
  unlocked.value = Boolean(readOwnerSession())
}

function beforeUnload(event: BeforeUnloadEvent) {
  if (dirty.value) { event.preventDefault(); event.returnValue = '' }
}

async function beforeRouteChange(to: string) {
  if (dirty.value && !window.confirm('当前内容尚未确认保存，离开后输入会丢失。仍要离开吗？')) return false
  return previousRouteGuard?.(to)
}

function download() {
  if (!title.value.trim()) { feedback.value = '请先填写记录标题。'; return }
  if (!normalizeRecordDate(date.value)) { feedback.value = '请填写有效的记录日期。'; return }
  const snapshot = markdown.value
  let url: string | undefined
  let link: HTMLAnchorElement | undefined
  try {
    url = URL.createObjectURL(new Blob([snapshot], { type: 'text/markdown;charset=utf-8' }))
    link = document.createElement('a')
    link.href = url
    link.download = filename.value
    document.body.appendChild(link)
    link.click()
    request(snapshot)
    feedback.value = '已发起下载。解锁后也可「保存到线上」。'
  } catch {
    feedback.value = '未能发起下载，输入仍在当前页面。'
  } finally {
    link?.remove()
    if (url) { const objectUrl = url; setTimeout(() => URL.revokeObjectURL(objectUrl), 10000) }
  }
}

function confirmSaved() {
  if (confirm()) feedback.value = '已确认本机文件保存。'
}

async function saveOnline() {
  if (!apiBase.value) { feedback.value = '尚未配置 API。'; return }
  if (!readOwnerSession()) { feedback.value = '请先输入口令解锁。'; syncUnlock(); return }
  if (!title.value.trim()) { feedback.value = '请先填写记录标题。'; return }
  if (!normalizeRecordDate(date.value)) { feedback.value = '请填写有效的记录日期。'; return }
  uploading.value = true
  feedback.value = ''
  publishedUrl.value = ''
  try {
    const snapshot = markdown.value
    const slug = filename.value.replace(/\.md$/i, '')
    const data = await apiFetch<{ post?: { url?: string } }>(apiBase.value, '/api/posts', {
      method: 'POST',
      owner: true,
      body: JSON.stringify({
        collection: kind.value,
        slug,
        title: title.value.trim(),
        description: '',
        date: date.value,
        body: snapshot,
        private: true
      })
    })
    request(snapshot)
    confirm()
    publishedUrl.value = data.post?.url || ''
    feedback.value = '已永久保存到线上。口令会话有效期内可随时查看。'
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '线上保存失败'
    syncUnlock()
  } finally {
    uploading.value = false
  }
}

onMounted(() => {
  const now = new Date()
  date.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const requested = new URLSearchParams(location.search).get('collection')
  if (isCollection(requested)) kind.value = requested
  apiBase.value = normalizeApiBase((theme.value as { workbenchApi?: string; siteApi?: string }).workbenchApi
    ?? (theme.value as { siteApi?: string }).siteApi)
  syncUnlock()
  previousRouteGuard = router.onBeforeRouteChange
  router.onBeforeRouteChange = beforeRouteChange
  window.addEventListener('beforeunload', beforeUnload)
})

onUnmounted(() => {
  window.removeEventListener('beforeunload', beforeUnload)
  if (router.onBeforeRouteChange === beforeRouteChange) router.onBeforeRouteChange = previousRouteGuard
})
</script>

<template>
  <form class="note-composer" @submit.prevent="download">
    <p class="composer-notice">
      解锁口令后可「保存到线上」永久保存；也可下载到本机目录作备份。私人内容只有口令会话有效期内能看。
    </p>

    <PassphraseUnlock :api-base="apiBase" compact @unlocked="syncUnlock" @locked="syncUnlock" />

    <label for="note-kind">记录类型</label>
    <select id="note-kind" v-model="kind">
      <option v-for="collection in collections" :key="collection.key" :value="collection.key">{{ collection.title }}</option>
    </select>
    <label for="note-title">标题</label>
    <input id="note-title" v-model="title" maxlength="120" required placeholder="例如：一次 GPU 巡检的观察" autocomplete="off">
    <label for="note-date">记录日期</label>
    <input id="note-date" v-model="date" type="date" required min="0001-01-01" max="9999-12-31">
    <label for="note-body">先记下的内容</label>
    <textarea id="note-body" v-model="body" rows="8" placeholder="写下背景、观察或待办。对应的记录模板会附在后面。" />
    <p class="save-location">本机备份目录：<code>workbench/content/{{ kind }}/</code></p>
    <p class="save-location">文件名：<code>{{ filename }}</code></p>
    <div class="composer-actions">
      <button class="private-button" type="button" :disabled="!onlineReady || uploading" @click="saveOnline">
        <CloudUpload :size="17" />{{ uploading ? '保存中…' : '保存到线上' }}
      </button>
      <button class="private-button" type="submit"><Download :size="17" />下载备份</button>
    </div>
    <p v-if="hasContent" class="save-state" role="status">{{ isConfirmed ? '当前版本已确认保存。' : '当前版本尚未确认保存。' }}</p>
    <button v-if="canConfirm" class="private-confirm" type="button" @click="confirmSaved">已确认文件保存成功</button>
    <p class="composer-feedback" role="status" aria-live="polite">{{ feedback }}</p>
    <p v-if="publishedUrl" class="composer-feedback"><a :href="workbenchLink(publishedUrl)">打开线上记录</a></p>
    <details><summary>查看生成内容</summary><pre>{{ markdown }}</pre></details>
  </form>
</template>
