<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FilePenLine,
  FileText,
  LockKeyhole,
  Trash2,
  ShieldCheck
} from '@lucide/vue'
import { normalizeDateInput } from '../data/catalog'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'
import { useAdminSession } from '../composables/useAdminSession'
import { rememberPopulatedCategory } from '../composables/useSidebarCatalogPresence'
import CategoryPicker from './CategoryPicker.vue'
import MarkdownField from './MarkdownField.vue'
import UnlockModal from './UnlockModal.vue'

export interface CatalogStudioDraft {
  title?: string
  description?: string
  date?: string
  category?: string
  tags?: string[] | string
  featured?: boolean
  body?: string
  private?: boolean
  slug?: string
}

const props = withDefaults(defineProps<{
  kind: 'knowledge' | 'cases' | 'commands'
  hideLaunch?: boolean
}>(), {
  hideLaunch: false
})
const emit = defineEmits<{ published: [url?: string]; deleted: [] }>()

const { theme } = useData()
const { unlocked, remainingLabel, refresh } = useAdminSession()
const apiBase = ref('')
const busy = ref(false)
const feedback = ref('')
const publishedUrl = ref('')
const unlockOpen = ref(false)
const pendingPublish = ref(false)
const isPrivate = ref(false)
const open = ref(false)
const dirty = ref(false)
const lastSaved = ref('')
const savedAgo = ref('')
const editingSlug = ref('')
const isEditing = computed(() => Boolean(editingSlug.value))

const form = ref({
  title: '',
  description: '',
  date: '',
  category: props.kind === 'cases' ? '硬件' : 'GPU',
  tags: '',
  featured: false,
  body: ''
})

const kindLabel = computed(() => {
  if (props.kind === 'cases') return '故障案例'
  if (props.kind === 'commands') return '命令手册'
  return '知识库'
})

const editorTitle = computed(() => {
  if (isEditing.value) {
    if (props.kind === 'cases') return '编辑案例'
    if (props.kind === 'commands') return '编辑命令'
    return '编辑文章'
  }
  if (props.kind === 'cases') return '案例编辑'
  if (props.kind === 'commands') return '命令编辑'
  return '文章编辑'
})

const publishLabel = computed(() => {
  if (busy.value) return '提交中…'
  if (isEditing.value) return isPrivate.value ? '保存不公开' : '保存更改'
  if (isPrivate.value) return '保存不公开'
  if (props.kind === 'cases') return '发布案例'
  if (props.kind === 'commands') return '发布命令'
  return '发布文章'
})

const wordCount = computed(() => (form.value.body || '').replace(/\s+/g, '').length)
const tagList = computed(() => parseTags(form.value.tags))

function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function parseTags(value: string): string[] {
  return value.split(/[,，]/).map(tag => tag.trim()).filter(Boolean)
}

function resolveLink(href: string): string {
  return withBase(href)
}

function markDirty() {
  dirty.value = true
}

function syncSavedAgo() {
  if (!lastSaved.value) {
    savedAgo.value = ''
    return
  }
  savedAgo.value = `已自动保存 · ${lastSaved.value}`
}

function resetForm() {
  editingSlug.value = ''
  isPrivate.value = false
  form.value = {
    title: '',
    description: '',
    date: today(),
    category: props.kind === 'cases' ? '硬件' : 'GPU',
    tags: '',
    featured: false,
    body: ''
  }
  dirty.value = false
  feedback.value = ''
  publishedUrl.value = ''
}

function applyDraft(draft?: CatalogStudioDraft) {
  if (!draft) {
    resetForm()
    return
  }
  editingSlug.value = draft.slug?.trim() || ''
  isPrivate.value = draft.private === true
  const tags = Array.isArray(draft.tags)
    ? draft.tags.join(', ')
    : typeof draft.tags === 'string'
      ? draft.tags
      : ''
  form.value = {
    title: draft.title?.trim() || '',
    description: draft.description?.trim() || '',
    date: normalizeDateInput(draft.date, today()),
    category: draft.category?.trim() || (props.kind === 'cases' ? '硬件' : 'GPU'),
    tags,
    featured: draft.featured === true,
    body: draft.body || ''
  }
  dirty.value = false
  feedback.value = ''
  publishedUrl.value = ''
}

function setStudio(value: boolean, draft?: CatalogStudioDraft) {
  if (!value && dirty.value && form.value.body.trim()) {
    const ok = window.confirm('有未发布内容，确定退出写作台？')
    if (!ok) return
  }
  if (value) applyDraft(draft)
  else {
    editingSlug.value = ''
    pendingPublish.value = false
  }
  open.value = value
  document.body.classList.toggle('write-studio-lock', value)
  if (value) {
    feedback.value = ''
    publishedUrl.value = ''
    if (!form.value.date) form.value.date = today()
  }
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value && !unlockOpen.value) setStudio(false)
}

function removeTag(tag: string) {
  form.value.tags = parseTags(form.value.tags).filter(item => item !== tag).join(', ')
}

function onTagKeydown(event: KeyboardEvent) {
  const input = event.target as HTMLInputElement
  if (event.key !== 'Enter' && event.key !== ',') return
  event.preventDefault()
  const next = input.value.trim().replace(/,$/, '')
  if (!next) return
  const tags = parseTags(form.value.tags)
  if (!tags.includes(next)) tags.push(next)
  form.value.tags = tags.join(', ')
  input.value = ''
}

async function publish() {
  apiBase.value = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  if (!apiBase.value) {
    feedback.value = '尚未配置 API。'
    return
  }
  if (!readOwnerSession()) {
    feedback.value = '请先解锁为管理员。'
    pendingPublish.value = true
    unlockOpen.value = true
    return
  }
  if (!form.value.title.trim() || !form.value.body.trim()) {
    feedback.value = '请填写标题与正文。'
    return
  }
  if (!form.value.date.trim()) {
    form.value.date = today()
  }
  busy.value = true
  feedback.value = ''
  publishedUrl.value = ''
  pendingPublish.value = false
  try {
    const data = await apiFetch<{ post?: { url?: string; title?: string; slug?: string } }>(apiBase.value, '/api/posts', {
      method: 'POST',
      owner: true,
      body: JSON.stringify({
        collection: props.kind,
        title: form.value.title,
        description: form.value.description || form.value.title,
        date: form.value.date || today(),
        category: form.value.category || '其他',
        tags: parseTags(form.value.tags),
        featured: !isPrivate.value && form.value.featured,
        body: form.value.body,
        private: isPrivate.value,
        ...(editingSlug.value ? { slug: editingSlug.value } : {})
      })
    })
    if (data.post?.slug) editingSlug.value = data.post.slug
    publishedUrl.value = data.post?.url || ''
    feedback.value = isEditing.value
      ? `已保存：${data.post?.title || ''}。`
      : isPrivate.value
        ? `已保存为不公开：${data.post?.title || ''}。`
        : `已发布：${data.post?.title || ''}。`
    dirty.value = false
    lastSaved.value = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    syncSavedAgo()
    rememberPopulatedCategory(props.kind, form.value.category || '其他')
    emit('published', publishedUrl.value || undefined)
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '保存失败'
    refresh()
  } finally {
    busy.value = false
  }
}

function onUnlocked() {
  refresh()
  if (pendingPublish.value && readOwnerSession()) {
    void publish()
  }
}

async function removePost() {
  if (!isEditing.value || !editingSlug.value) return
  if (!apiBase.value) {
    feedback.value = '尚未配置 API。'
    return
  }
  if (!readOwnerSession()) {
    feedback.value = '请先解锁为管理员。'
    unlockOpen.value = true
    return
  }
  const label = form.value.title.trim() || editingSlug.value
  const ok = window.confirm(`确定删除「${label}」？此操作不可撤销。`)
  if (!ok) return
  busy.value = true
  feedback.value = ''
  publishedUrl.value = ''
  try {
    const query = isPrivate.value ? '?private=1' : ''
    await apiFetch(
      apiBase.value,
      `/api/posts/${props.kind}/${encodeURIComponent(editingSlug.value)}${query}`,
      { method: 'DELETE', owner: true }
    )
    dirty.value = false
    setStudio(false)
    emit('deleted')
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '删除失败'
    refresh()
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  apiBase.value = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  form.value.date = today()
  refresh()
  window.addEventListener('keydown', onKey)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  document.body.classList.remove('write-studio-lock')
})

watch(() => props.kind, () => {
  feedback.value = ''
  publishedUrl.value = ''
})

watch(form, () => { if (open.value) markDirty() }, { deep: true })

defineExpose({
  openStudio: (draft?: CatalogStudioDraft) => setStudio(true, draft)
})
</script>

<template>
  <div v-if="!hideLaunch" class="write-launch">
    <button type="button" class="write-launch-btn" @click="setStudio(true)">
      <FilePenLine :size="16" :stroke-width="1.75" />
      写一篇{{ kindLabel }}
    </button>
  </div>

  <Teleport to="body">
    <div v-if="open" class="write-studio" role="dialog" aria-modal="true" :aria-label="editorTitle">
      <header class="write-studio-top">
        <div class="write-studio-top-left">
          <button type="button" class="write-studio-back" @click="setStudio(false)">
            <ArrowLeft :size="16" :stroke-width="1.85" />
            <span>返回</span>
          </button>
          <div class="write-studio-brand">
            <img class="write-studio-logo" src="/favicon.svg" alt="" width="18" height="18">
            <strong>InfraLab</strong>
            <span class="write-studio-sep">/</span>
            <span class="write-studio-kind">{{ editorTitle }}</span>
          </div>
        </div>

        <div class="write-studio-top-actions">
          <span class="write-chip" :data-tone="dirty ? 'warn' : 'muted'">
            <FileText :size="14" :stroke-width="1.85" />
            {{ dirty ? '未保存更改' : (isEditing ? '编辑中' : '草稿') }}
          </span>
          <button
            type="button"
            class="write-chip is-btn"
            :data-tone="isPrivate ? 'muted' : 'ok'"
            :title="isPrivate ? '切换为公开' : '切换为不公开'"
            @click="isPrivate = !isPrivate"
          >
            <EyeOff v-if="isPrivate" :size="14" :stroke-width="1.85" />
            <Eye v-else :size="14" :stroke-width="1.85" />
            {{ isPrivate ? '未公开' : '公开' }}
          </button>
          <button
            type="button"
            class="write-chip is-btn"
            :data-tone="unlocked ? 'brand' : 'muted'"
            @click="unlockOpen = true"
          >
            <ShieldCheck v-if="unlocked" :size="14" :stroke-width="1.85" />
            <LockKeyhole v-else :size="14" :stroke-width="1.85" />
            {{ unlocked ? `已解锁 · 管理员` : '解锁管理员' }}
            <ChevronDown :size="14" :stroke-width="1.85" />
          </button>
          <button
            v-if="isEditing"
            type="button"
            class="write-studio-delete"
            :disabled="busy"
            title="删除此内容"
            @click="removePost"
          >
            <Trash2 :size="14" :stroke-width="1.85" />
            删除
          </button>
          <button type="button" class="write-studio-publish" :disabled="busy" @click="publish">
            {{ publishLabel }}
          </button>
        </div>
      </header>

      <div class="write-studio-body">
        <section class="write-card write-card-head">
          <div class="write-studio-title-wrap">
            <input
              v-model="form.title"
              class="write-studio-title"
              maxlength="120"
              placeholder="输入标题"
              aria-label="标题"
            >
          </div>

          <div class="write-props" aria-label="文章属性">
            <label class="write-prop is-summary">
              <span class="write-prop-label">简介</span>
              <input
                v-model="form.description"
                maxlength="200"
                placeholder="一句话摘要（可选）"
                aria-label="简介"
              >
            </label>

            <label class="write-prop is-date">
              <span class="write-prop-label">日期</span>
              <input v-model="form.date" type="date" required aria-label="日期">
            </label>

            <label class="write-prop is-category">
              <span class="write-prop-label">分类</span>
              <CategoryPicker v-model="form.category" aria-label="分类" />
            </label>

            <div class="write-prop is-tags">
              <span class="write-prop-label">标签</span>
              <div class="write-tags" aria-label="标签">
                <button
                  v-for="tag in tagList"
                  :key="tag"
                  type="button"
                  class="write-tag"
                  :title="`移除 ${tag}`"
                  @click="removeTag(tag)"
                >{{ tag }}</button>
                <input
                  class="write-tag-input"
                  placeholder="回车添加"
                  aria-label="添加标签"
                  @keydown="onTagKeydown"
                >
              </div>
            </div>

            <label v-if="!isPrivate" class="write-prop is-featured">
              <span class="write-prop-label">精选</span>
              <button
                type="button"
                class="write-switch"
                role="switch"
                :aria-checked="form.featured"
                :aria-label="form.featured ? '取消精选' : '设为精选'"
                @click="form.featured = !form.featured"
              >
                <span class="write-switch-knob" />
              </button>
            </label>
          </div>

          <p v-if="feedback" class="write-studio-feedback" role="status">
            {{ feedback }}
            <a v-if="publishedUrl" class="write-studio-link" :href="resolveLink(publishedUrl)">查看</a>
          </p>
        </section>

        <section class="write-card write-card-editor write-studio-editor">
          <MarkdownField
            v-model="form.body"
            fill
            default-mode="split"
            :rows="24"
            required
            placeholder="开始写作… 支持 Markdown、代码块与表格。"
          />
        </section>
      </div>

      <footer class="write-studio-status">
        <span class="write-studio-saved">
          <Check v-if="!dirty && lastSaved" :size="14" :stroke-width="2.2" />
          {{ dirty ? '有未发布更改' : (savedAgo || '草稿尚未发布') }}
          <template v-if="unlocked && remainingLabel"> · 管理员剩余 {{ remainingLabel }}</template>
        </span>
        <span class="write-studio-meta-right">
          共 {{ wordCount }} 字
          <em>Markdown</em>
        </span>
      </footer>

      <UnlockModal v-model:open="unlockOpen" @unlocked="onUnlocked" @locked="refresh" />
    </div>
  </Teleport>
</template>
