<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vitepress'
import { Download } from '@lucide/vue'
import { collections, isCollection, type CollectionKey } from '../data/collections'
import { normalizeRecordDate, recordFilename, recordMarkdown } from '../data/records'
import { useDownloadConfirmation } from '../composables/useDownloadConfirmation'

const kind = ref<CollectionKey>('notes')
const title = ref('')
const body = ref('')
const feedback = ref('')
const date = ref('')
const router = useRouter()
let previousRouteGuard: typeof router.onBeforeRouteChange
const markdown = computed(() => recordMarkdown(kind.value, title.value, body.value, date.value))
const filename = computed(() => recordFilename(title.value, date.value))
const { canConfirm, isConfirmed, request, confirm } = useDownloadConfirmation(markdown)
const hasContent = computed(() => Boolean(title.value.trim() || body.value.trim()))
const dirty = computed(() => hasContent.value && !isConfirmed.value)
watch(markdown, () => { feedback.value = '' })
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
    feedback.value = '已发起下载。请检查下载文件，再点击“已确认文件保存成功”。'
  } catch {
    feedback.value = '未能发起下载，输入仍在当前页面。请重试，或复制下方生成内容手动保存。'
  } finally {
    link?.remove()
    if (url) { const objectUrl = url; setTimeout(() => URL.revokeObjectURL(objectUrl), 10000) }
  }
}
function confirmSaved() {
  if (confirm()) feedback.value = '已确认当前版本保存。请将文件放入下方对应目录，才会进入记录列表。'
}
onMounted(() => {
  const now = new Date()
  date.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const requested = new URLSearchParams(location.search).get('collection')
  if (isCollection(requested)) kind.value = requested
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
    <p class="composer-notice">内容只保留在当前页面。离开前请下载并确认文件保存成功；工具不会自动写入文件或上传服务器。</p>
    <label for="note-kind">记录类型</label><select id="note-kind" v-model="kind"><option v-for="collection in collections" :key="collection.key" :value="collection.key">{{ collection.title }}</option></select>
    <label for="note-title">标题</label><input id="note-title" v-model="title" maxlength="120" required placeholder="例如：一次 GPU 巡检的观察" autocomplete="off">
    <label for="note-date">记录日期</label><input id="note-date" v-model="date" type="date" required min="0001-01-01" max="9999-12-31">
    <label for="note-body">先记下的内容</label><textarea id="note-body" v-model="body" rows="8" placeholder="写下背景、观察或待办。对应的记录模板会附在后面。" />
    <p class="save-location">保存位置：<code>workbench/content/{{ kind }}/</code></p>
    <p class="save-location">文件名：<code>{{ filename }}</code></p>
    <button class="private-button" type="submit"><Download :size="17" />下载 Markdown</button>
    <p v-if="hasContent" class="save-state" role="status">{{ isConfirmed ? '当前版本已确认保存。' : '当前版本尚未确认保存。修改内容后请重新下载。' }}</p>
    <button v-if="canConfirm" class="private-confirm" type="button" @click="confirmSaved">已确认文件保存成功</button>
    <p class="composer-feedback" role="status" aria-live="polite">{{ feedback }}</p>
    <details><summary>查看生成内容</summary><pre>{{ markdown }}</pre></details>
  </form>
</template>
