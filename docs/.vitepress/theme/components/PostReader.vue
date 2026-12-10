<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import { EyeOff, FilePenLine, LoaderCircle, Trash2 } from '@lucide/vue'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'
import { extractOutline, renderMarkdown } from '../data/render-markdown'
import { useAdminSession } from '../composables/useAdminSession'
import CatalogEditor, { type CatalogStudioDraft } from './CatalogEditor.vue'
import UnlockModal from './UnlockModal.vue'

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
  featured?: boolean
  extra?: Record<string, unknown>
}

const { theme } = useData()
const { unlocked, refresh } = useAdminSession()
const apiBase = ref('')
const post = ref<Post | null>(null)
const error = ref('')
const loading = ref(false)
const needsUnlock = ref(false)
const unlockOpen = ref(false)
const pendingEdit = ref(false)
const pendingDelete = ref(false)
const deleting = ref(false)
const actionError = ref('')
const activeId = ref('')
const gateCollection = ref('knowledge')
const editor = ref<{ openStudio: (draft?: CatalogStudioDraft) => void } | null>(null)

const bodySource = computed(() => {
  const raw = post.value?.body || ''
  const title = post.value?.title?.trim()
  if (!title) return raw
  // Avoid duplicating the page H1 when body starts with the same heading.
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return raw.replace(new RegExp(`^#\\s+${escaped}\\s*\\r?\\n+`), '')
})

const html = computed(() => post.value ? renderMarkdown(bodySource.value) : '')
const outline = computed(() => post.value ? extractOutline(bodySource.value) : [])
const editorKind = computed(() => {
  const kind = post.value?.collection
  if (kind === 'cases' || kind === 'commands' || kind === 'knowledge') return kind
  return 'knowledge'
})
const canEdit = computed(() => Boolean(post.value && (post.value.collection === 'knowledge' || post.value.collection === 'cases')))
function leaveLockedPage() {
  const collection = gateCollection.value === 'cases' ? 'cases' : 'knowledge'
  if (typeof window !== 'undefined') {
    window.location.href = withBase(`/${collection}/`)
  }
}

async function load() {
  refresh()
  apiBase.value = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  const params = new URLSearchParams(location.search)
  const collection = params.get('collection') || ''
  const slug = params.get('slug') || ''
  const wantPrivate = params.get('private') === '1'
  gateCollection.value = collection === 'cases' ? 'cases' : 'knowledge'
  needsUnlock.value = wantPrivate
  if (!apiBase.value) {
    error.value = '尚未配置 API 地址（themeConfig.siteApi）。'
    return
  }
  if (!collection || !slug) {
    error.value = '缺少 collection 或 slug 参数。'
    return
  }
  if (wantPrivate && !readOwnerSession()) {
    error.value = ''
    post.value = null
    loading.value = false
    unlockOpen.value = true
    return
  }
  loading.value = true
  error.value = ''
  post.value = null
  try {
    const query = wantPrivate ? '?private=1' : ''
    const data = await apiFetch<{ post: Post }>(
      apiBase.value,
      `/api/posts/${collection}/${encodeURIComponent(slug)}${query}`,
      { owner: wantPrivate }
    )
    post.value = data.post
    needsUnlock.value = false
    await nextTick()
    setupScrollSpy()
  } catch (err) {
    const message = err instanceof Error ? err.message : '加载失败'
    if (wantPrivate && /解锁|口令|401|未授权/i.test(message)) {
      error.value = ''
      unlockOpen.value = true
      return
    }
    error.value = message
  } finally {
    loading.value = false
  }
}

function onUnlockDismissed() {
  refresh()
  if (needsUnlock.value && !unlocked.value && !post.value) {
    leaveLockedPage()
  }
}

function openEditor() {
  if (!post.value || !canEdit.value) return
  refresh()
  if (!readOwnerSession()) {
    pendingEdit.value = true
    unlockOpen.value = true
    return
  }
  editor.value?.openStudio({
    slug: post.value.slug,
    title: post.value.title,
    description: post.value.description,
    date: post.value.date,
    category: post.value.category,
    tags: post.value.tags,
    featured: post.value.featured === true,
    body: post.value.body,
    private: post.value.private === true
  })
}

async function removeArticle() {
  if (!post.value || !canEdit.value || !apiBase.value) return
  refresh()
  if (!readOwnerSession()) {
    pendingDelete.value = true
    unlockOpen.value = true
    return
  }
  const label = post.value.title.trim() || post.value.slug
  const ok = window.confirm(`确定删除「${label}」？此操作不可撤销。`)
  if (!ok) return
  deleting.value = true
  actionError.value = ''
  try {
    const query = post.value.private ? '?private=1' : ''
    await apiFetch(
      apiBase.value,
      `/api/posts/${post.value.collection}/${encodeURIComponent(post.value.slug)}${query}`,
      { method: 'DELETE', owner: true }
    )
    onDeleted()
  } catch (err) {
    actionError.value = err instanceof Error ? err.message : '删除失败'
    refresh()
  } finally {
    deleting.value = false
  }
}

function onDeleted() {
  const collection = post.value?.collection === 'cases' ? 'cases' : 'knowledge'
  if (typeof window !== 'undefined') {
    window.location.href = withBase(`/${collection}/`)
  }
}

async function onUnlocked() {
  refresh()
  await load()
  if (pendingDelete.value && post.value) {
    pendingDelete.value = false
    await removeArticle()
    return
  }
  if (pendingEdit.value && post.value) {
    pendingEdit.value = false
    openEditor()
  }
}

function onPublished(url?: string) {
  if (url) {
    const next = withBase(url)
    if (typeof window !== 'undefined') {
      const current = `${window.location.pathname}${window.location.search}`
      if (current !== next) {
        window.location.href = next
        return
      }
    }
  }
  load()
}

function jumpTo(id: string, event: Event) {
  event.preventDefault()
  const el = document.getElementById(id)
  if (!el) return
  activeId.value = id
  el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  history.replaceState(null, '', `#${id}`)
}

let observer: IntersectionObserver | null = null

function setupScrollSpy() {
  observer?.disconnect()
  observer = null
  if (typeof window === 'undefined' || !outline.value.length) return
  const nodes = outline.value
    .map(item => document.getElementById(item.id))
    .filter((node): node is HTMLElement => Boolean(node))
  if (!nodes.length) return
  observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter(entry => entry.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
    if (visible[0]?.target?.id) activeId.value = visible[0].target.id
  }, { rootMargin: '-20% 0px -65% 0px', threshold: [0, 1] })
  for (const node of nodes) observer.observe(node)
  if (!activeId.value) activeId.value = outline.value[0]?.id || ''
}

onMounted(load)
onUnmounted(() => observer?.disconnect())
watch(() => (typeof location !== 'undefined' ? location.search : ''), load)
watch(outline, async () => {
  await nextTick()
  setupScrollSpy()
})
watch(unlockOpen, (open, wasOpen) => {
  if (wasOpen && !open) onUnlockDismissed()
})
</script>

<template>
  <div class="post-reader-shell" :class="{ 'has-outline': outline.length && !!post }">
    <article class="post-reader">
      <p v-if="loading">加载中…</p>
      <p v-else-if="error" class="post-reader-error">{{ error }}</p>
      <template v-else-if="post">
        <div v-if="canEdit && unlocked" class="article-edit-bar">
          <div class="article-edit-actions">
            <button
              type="button"
              class="article-edit-btn"
              :disabled="deleting"
              title="编辑此内容"
              @click="openEditor"
            >
              <FilePenLine :size="14" :stroke-width="1.85" />
              编辑此页
            </button>
            <button
              type="button"
              class="article-edit-btn is-danger"
              :disabled="deleting"
              title="删除此内容"
              @click="removeArticle"
            >
              <LoaderCircle v-if="deleting" :size="14" :stroke-width="2" class="is-spin" />
              <Trash2 v-else :size="14" :stroke-width="1.85" />
              {{ deleting ? '删除中…' : '删除' }}
            </button>
          </div>
          <p v-if="actionError" class="article-edit-error" role="alert">{{ actionError }}</p>
        </div>
        <p class="post-reader-meta">
          <span
            v-if="post.private"
            class="post-reader-private"
            title="不公开"
            aria-label="不公开"
          >
            <EyeOff :size="13" :stroke-width="2" aria-hidden="true" />
          </span>
          <span v-if="post.category">{{ post.category }}</span>
          <time :datetime="post.date">{{ post.date }}</time>
        </p>
        <h1>{{ post.title }}</h1>
        <p v-if="post.description" class="post-reader-desc">{{ post.description }}</p>
        <p v-if="post.tags?.length" class="post-reader-tags">
          <span v-for="tag in post.tags" :key="tag">{{ tag }}</span>
        </p>
        <div class="post-reader-body vp-doc" v-html="html" />
        <CatalogEditor
          v-if="canEdit"
          ref="editor"
          :kind="editorKind"
          hide-launch
          @published="onPublished"
          @deleted="onDeleted"
        />
      </template>
      <UnlockModal v-model:open="unlockOpen" @unlocked="onUnlocked" @locked="load" />
    </article>

    <aside v-if="outline.length" class="post-reader-aside" aria-label="本页目录">
      <p class="post-reader-aside-title">本页目录</p>
      <nav class="post-reader-outline">
        <a
          v-for="item in outline"
          :key="item.id"
          :href="`#${item.id}`"
          class="post-reader-outline-link"
          :class="{ active: activeId === item.id, 'is-h3': item.level === 3 }"
          @click="jumpTo(item.id, $event)"
        >{{ item.text }}</a>
      </nav>
    </aside>
  </div>
</template>
