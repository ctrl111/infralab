<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import { FilePenLine, LoaderCircle, Trash2 } from '@lucide/vue'
import { data as articleSources } from '../data/article-sources.data'
import { normalizeDateInput } from '../data/catalog'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'
import { useAdminSession } from '../composables/useAdminSession'
import CatalogEditor, { type CatalogStudioDraft } from './CatalogEditor.vue'
import UnlockModal from './UnlockModal.vue'

const { theme, page, frontmatter } = useData()
const { unlocked, refresh } = useAdminSession()

const editor = ref<{ openStudio: (draft?: CatalogStudioDraft) => void } | null>(null)
const unlockOpen = ref(false)
const busy = ref(false)
const deleting = ref(false)
const error = ref('')
const pendingOpen = ref(false)
const pendingDelete = ref(false)

const relativePath = computed(() => page.value.relativePath?.replaceAll('\\', '/') ?? '')

const routeInfo = computed(() => {
  const match = relativePath.value.match(/^(knowledge|cases)\/([^/]+)\.md$/i)
  if (!match) return null
  const slug = match[2]
  if (slug === 'index' || slug === 'template' || slug === 'write') return null
  return {
    collection: match[1] as 'knowledge' | 'cases',
    slug,
    key: `${match[1]}/${slug}`
  }
})

const kind = computed(() => routeInfo.value?.collection || 'knowledge')
const visible = computed(() => Boolean(routeInfo.value))

const seed = computed(() => {
  if (!routeInfo.value) return null
  return articleSources[routeInfo.value.key] || null
})

function seedDraft(): CatalogStudioDraft {
  const info = routeInfo.value!
  const source = seed.value
  const fm = frontmatter.value || {}
  const tags = Array.isArray(fm.tags)
    ? fm.tags.map(tag => String(tag).trim()).filter(Boolean)
    : source?.tags || []
  return {
    slug: info.slug,
    title: typeof fm.title === 'string' ? fm.title : source?.title || '',
    description: typeof fm.description === 'string' ? fm.description : source?.description || '',
    date: normalizeDateInput(fm.date, normalizeDateInput(source?.date)),
    category: typeof fm.category === 'string' ? fm.category : source?.category || '其他',
    tags,
    featured: fm.featured === true || source?.featured === true,
    body: source?.body || '',
    private: false
  }
}

async function loadDraft(): Promise<CatalogStudioDraft> {
  const info = routeInfo.value!
  const fallback = seedDraft()
  const base = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  if (!base) return fallback
  try {
    const data = await apiFetch<{ post: CatalogStudioDraft & { private?: boolean } }>(
      base,
      `/api/posts/${info.collection}/${encodeURIComponent(info.slug)}`,
      { owner: Boolean(readOwnerSession()) }
    )
    const post = data.post
    if (!post) return fallback
    return {
      slug: info.slug,
      title: post.title || fallback.title,
      description: post.description || fallback.description,
      date: normalizeDateInput(post.date, fallback.date),
      category: post.category || fallback.category,
      tags: Array.isArray(post.tags) && post.tags.length ? post.tags : fallback.tags,
      featured: post.featured === true || fallback.featured === true,
      body: post.body || fallback.body,
      private: post.private === true
    }
  } catch {
    return fallback
  }
}

async function openEditor() {
  if (!routeInfo.value) return
  refresh()
  if (!readOwnerSession()) {
    pendingOpen.value = true
    unlockOpen.value = true
    return
  }
  busy.value = true
  error.value = ''
  try {
    const draft = await loadDraft()
    editor.value?.openStudio(draft)
  } catch (err) {
    error.value = err instanceof Error ? err.message : '无法打开编辑器'
  } finally {
    busy.value = false
  }
}

async function removeArticle() {
  if (!routeInfo.value) return
  refresh()
  if (!readOwnerSession()) {
    pendingDelete.value = true
    unlockOpen.value = true
    return
  }
  const base = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  if (!base) {
    error.value = '尚未配置 API。'
    return
  }
  const info = routeInfo.value
  const draft = await loadDraft()
  const label = draft.title?.trim() || info.slug
  const ok = window.confirm(`确定删除「${label}」？将移除站内数据库中的版本。`)
  if (!ok) return
  deleting.value = true
  error.value = ''
  try {
    const query = draft.private ? '?private=1' : ''
    await apiFetch(
      base,
      `/api/posts/${info.collection}/${encodeURIComponent(info.slug)}${query}`,
      { method: 'DELETE', owner: true }
    )
    onDeleted()
  } catch (err) {
    error.value = err instanceof Error ? err.message : '删除失败'
    refresh()
  } finally {
    deleting.value = false
  }
}

function onDeleted() {
  if (!routeInfo.value) return
  if (typeof window !== 'undefined') {
    window.location.href = withBase(`/${routeInfo.value.collection}/`)
  }
}

async function onUnlocked() {
  refresh()
  if (pendingDelete.value) {
    pendingDelete.value = false
    await removeArticle()
    return
  }
  if (!pendingOpen.value) return
  pendingOpen.value = false
  await openEditor()
}

function onPublished(url?: string) {
  if (!url) return
  const next = withBase(url)
  if (typeof window !== 'undefined' && window.location.pathname + window.location.search !== next) {
    window.location.href = next
  }
}

watch(relativePath, () => {
  error.value = ''
  pendingOpen.value = false
  pendingDelete.value = false
})
</script>

<template>
  <div v-if="visible && unlocked" class="article-edit-bar">
    <div class="article-edit-actions">
      <button
        type="button"
        class="article-edit-btn"
        :disabled="busy || deleting"
        title="编辑并保存到站内数据库"
        @click="openEditor"
      >
        <LoaderCircle v-if="busy" :size="14" :stroke-width="2" class="is-spin" />
        <FilePenLine v-else :size="14" :stroke-width="1.85" />
        {{ busy ? '打开中…' : '编辑此页' }}
      </button>
      <button
        type="button"
        class="article-edit-btn is-danger"
        :disabled="busy || deleting"
        title="删除站内数据库版本"
        @click="removeArticle"
      >
        <LoaderCircle v-if="deleting" :size="14" :stroke-width="2" class="is-spin" />
        <Trash2 v-else :size="14" :stroke-width="1.85" />
        {{ deleting ? '删除中…' : '删除' }}
      </button>
    </div>
    <p v-if="error" class="article-edit-error" role="alert">{{ error }}</p>
    <CatalogEditor
      ref="editor"
      :kind="kind"
      hide-launch
      @published="onPublished"
      @deleted="onDeleted"
    />
    <UnlockModal v-model:open="unlockOpen" @unlocked="onUnlocked" @locked="refresh" />
  </div>
</template>
