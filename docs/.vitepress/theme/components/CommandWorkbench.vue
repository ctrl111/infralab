<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData } from 'vitepress'
import {
  Clock,
  Copy,
  FileCode2,
  FileText,
  Flame,
  LayoutGrid,
  Layers,
  List,
  EyeOff,
  MoreHorizontal,
  Plus,
  Search,
  Star,
  Terminal,
  Upload,
  Workflow
} from '@lucide/vue'
import {
  COMMAND_CATEGORIES,
  KIND_LABELS,
  RISK_LABELS,
  buildCommandStats,
  downloadCommandJson,
  filterCommands,
  formatLastUsed,
  formatUpdatedAt,
  getUseCount,
  getWorkflowSteps,
  groupCommandsText,
  mapRemotePost,
  mergeCommandRecords,
  pageCount,
  paginate,
  parseCommandImportJson,
  readCommandPrefs,
  resolveGroupCommands,
  seedCommands,
  toggleFavorite,
  touchRecent,
  workflowStepsText,
  type CommandKind,
  type CommandPrefs,
  type CommandRecord,
  type CommandSort,
  type CommandView,
  type QuickFilter,
  type RiskLevel
} from '../data/command-manual'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'
import { useAdminSession } from '../composables/useAdminSession'
import CommandSideNav from './CommandSideNav.vue'
import CommandPreviewPanel from './CommandPreviewPanel.vue'
import CommandDetailView from './CommandDetailView.vue'
import CommandEditorForm from './CommandEditorForm.vue'
import UnlockModal from './UnlockModal.vue'

const PAGE_SIZE_OPTIONS = [10, 20, 50]

const { theme } = useData()
const { unlocked, refresh } = useAdminSession()

const view = ref<CommandView>('list')
const selectedId = ref('')
const editing = ref<CommandRecord | null>(null)
const importDraft = ref<CommandRecord | null>(null)
const unlockOpen = ref(false)
const pendingImport = ref(false)
const pendingDeleteId = ref('')
const pendingCreate = ref(false)
const pendingEditId = ref('')
const importInput = ref<HTMLInputElement | null>(null)

const query = ref('')
const category = ref('')
const kind = ref<'' | CommandKind>('')
const risk = ref<'' | RiskLevel>('')
const quick = ref<QuickFilter>('all')
const sort = ref<CommandSort>('newest')
const layout = ref<'list' | 'grid'>('grid')
const page = ref(1)
const pageSize = ref(12)
const remote = ref<CommandRecord[]>([])
const prefs = ref<CommandPrefs>({ favorites: [], recent: [], usage: {} })
const copied = ref('')
const feedback = ref('')
const menuId = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | undefined
let copyAttempt = 0
let syncingUrl = false

const catalog = computed(() => mergeCommandRecords(seedCommands, remote.value))

const categories = computed(() => {
  const fromData = catalog.value.map(item => item.category)
  return [...new Set([...COMMAND_CATEGORIES, ...fromData])].filter(Boolean)
})

const stats = computed(() => buildCommandStats(catalog.value, prefs.value))

const results = computed(() => filterCommands(catalog.value, {
  q: query.value,
  category: category.value,
  kind: kind.value,
  risk: risk.value,
  quick: quick.value,
  favorites: prefs.value.favorites,
  recent: prefs.value.recent,
  prefs: prefs.value,
  sort: sort.value
}))

const totalPages = computed(() => pageCount(results.value.length, pageSize.value))
const pageItems = computed(() => paginate(results.value, page.value, pageSize.value))

const pageNumbers = computed(() => {
  const total = totalPages.value
  const current = page.value
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set<number>([1, total, current, current - 1, current + 1, current - 2, current + 2])
  return [...pages].filter(n => n >= 1 && n <= total).sort((a, b) => a - b)
})

const selectedItem = computed(() =>
  catalog.value.find(item => item.id === selectedId.value) || null
)

const detailItem = computed(() => {
  if (view.value !== 'detail') return null
  return catalog.value.find(item => item.id === selectedId.value) || null
})

watch([query, category, kind, risk, quick, sort, pageSize], () => {
  page.value = 1
})

watch(results, () => {
  if (page.value > totalPages.value) page.value = totalPages.value
  if (selectedId.value && !results.value.some(item => item.id === selectedId.value)) {
    if (view.value === 'list') selectedId.value = pageItems.value[0]?.id || ''
  }
})

watch(pageItems, items => {
  if (view.value === 'list' && !selectedId.value && items.length) {
    selectedId.value = items[0]!.id
  }
})

function readUrlState() {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  const mode = params.get('mode')
  const id = params.get('id') || ''
  syncingUrl = true
  if (mode === 'create') {
    view.value = 'editor'
    editing.value = null
    selectedId.value = ''
  } else if (mode === 'edit' && id) {
    const item = catalog.value.find(entry => entry.id === id) || null
    view.value = 'editor'
    editing.value = item
    selectedId.value = id
  } else if (id) {
    view.value = 'detail'
    selectedId.value = id
    editing.value = null
  } else {
    view.value = 'list'
    editing.value = null
  }
  const q = params.get('q')
  const cat = params.get('category')
  const k = params.get('kind') as CommandKind | null
  const r = params.get('risk') as RiskLevel | null
  const qf = params.get('quick') as QuickFilter | null
  if (q != null) query.value = q
  if (cat != null) category.value = cat
  if (k === 'single' || k === 'group' || k === 'workflow' || k === 'template' || k === '') kind.value = k || ''
  if (r === 'readonly' || r === 'routine' || r === 'mutate' || r === 'danger' || r === '') risk.value = r || ''
  if (qf === 'all' || qf === 'favorites' || qf === 'recent' || qf === 'frequent') quick.value = qf
  syncingUrl = false
}

function writeUrlState() {
  if (typeof window === 'undefined' || syncingUrl) return
  const params = new URLSearchParams()
  if (view.value === 'editor') {
    params.set('mode', editing.value ? 'edit' : 'create')
    if (editing.value) params.set('id', editing.value.id)
  } else if (view.value === 'detail' && selectedId.value) {
    params.set('id', selectedId.value)
  }
  if (query.value) params.set('q', query.value)
  if (category.value) params.set('category', category.value)
  if (kind.value) params.set('kind', kind.value)
  if (risk.value) params.set('risk', risk.value)
  if (quick.value !== 'all') params.set('quick', quick.value)
  const qs = params.toString()
  const next = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash || ''}`
  window.history.replaceState(null, '', next)
}

watch([view, selectedId, editing, query, category, kind, risk, quick], writeUrlState)

async function loadRemote() {
  refresh()
  const base = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  if (!base) return
  try {
    const data = await apiFetch<{ posts: Array<{
      slug: string
      title: string
      description?: string
      category?: string
      tags?: string[]
      body?: string
      private?: boolean
      date?: string
      extra?: Record<string, unknown>
    }> }>(base, '/api/posts?collection=commands', { owner: unlocked.value })
    remote.value = (data.posts ?? [])
      .map(mapRemotePost)
      .filter((item): item is CommandRecord => Boolean(item))
  } catch {
    remote.value = []
  }
}

async function copyText(id: string, text: string) {
  const attempt = ++copyAttempt
  clearTimeout(copyTimer)
  copied.value = ''
  feedback.value = ''
  try {
    await navigator.clipboard.writeText(text)
    if (attempt !== copyAttempt) return
    copied.value = id
    feedback.value = '已复制到剪贴板'
    prefs.value = touchRecent(id)
  } catch {
    if (attempt !== copyAttempt) return
    feedback.value = '无法访问剪贴板，请手动复制。'
  }
  copyTimer = setTimeout(() => {
    copied.value = ''
    feedback.value = ''
  }, 2500)
}

function copyItem(item: CommandRecord) {
  if (item.kind === 'group') {
    const text = groupCommandsText(item, catalog.value)
    if (!text) {
      feedback.value = '命令组为空。'
      return
    }
    void copyText(item.id, text)
    return
  }
  if (item.kind === 'workflow') {
    const text = workflowStepsText(item)
    if (!text) return
    void copyText(item.id, text)
    return
  }
  if (!item.command) return
  void copyText(item.id, item.command)
}

function onFavorite(item: CommandRecord) {
  prefs.value = toggleFavorite(item.id)
}

function selectCard(item: CommandRecord) {
  selectedId.value = item.id
}

function openDetail(item: CommandRecord) {
  menuId.value = ''
  selectedId.value = item.id
  if (item.private && !unlocked.value) {
    unlockOpen.value = true
    return
  }
  view.value = 'detail'
  prefs.value = touchRecent(item.id)
}

function requestUnlock() {
  unlockOpen.value = true
}

function openCreate() {
  menuId.value = ''
  refresh()
  if (!unlocked.value) {
    pendingCreate.value = true
    unlockOpen.value = true
    return
  }
  editing.value = null
  importDraft.value = null
  view.value = 'editor'
}

function openEdit(item: CommandRecord) {
  menuId.value = ''
  refresh()
  if (!unlocked.value) {
    pendingEditId.value = item.id
    unlockOpen.value = true
    return
  }
  editing.value = item
  importDraft.value = null
  selectedId.value = item.id
  view.value = 'editor'
}

function exportItem(item: CommandRecord) {
  try {
    let payload = item
    if (item.kind === 'group') {
      const resolved = resolveGroupCommands(item, catalog.value)
      payload = {
        ...item,
        steps: resolved.map(step => ({
          id: step.id,
          title: step.title,
          command: step.command,
          ...(step.stepNote ? { note: step.stepNote } : {}),
          ...(step.stepExpected ? { expected: step.stepExpected } : {})
        }))
      }
    }
    downloadCommandJson(payload)
    feedback.value = '已导出 JSON'
    menuId.value = ''
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '导出失败'
  }
}

function requestImport() {
  refresh()
  if (!unlocked.value) {
    pendingImport.value = true
    unlockOpen.value = true
    feedback.value = '导入前请先解锁管理员'
    return
  }
  pendingImport.value = false
  importInput.value?.click()
}

function onUnlockSuccess() {
  refresh()
  void loadRemote().then(() => {
    if (pendingImport.value && unlocked.value) {
      pendingImport.value = false
      importInput.value?.click()
      return
    }
    if (pendingCreate.value && unlocked.value) {
      pendingCreate.value = false
      openCreate()
      return
    }
    if (pendingEditId.value && unlocked.value) {
      const item = catalog.value.find(entry => entry.id === pendingEditId.value)
      pendingEditId.value = ''
      if (item) openEdit(item)
      return
    }
    if (pendingDeleteId.value && unlocked.value) {
      const item = catalog.value.find(entry => entry.id === pendingDeleteId.value)
      pendingDeleteId.value = ''
      if (item) void removeItem(item)
    }
  })
}

function onUnlockLocked() {
  pendingImport.value = false
  pendingCreate.value = false
  pendingEditId.value = ''
  pendingDeleteId.value = ''
  refresh()
  if (view.value === 'detail' && selectedItem.value?.private) {
    view.value = 'list'
  }
  void loadRemote()
}

async function removeItem(item: CommandRecord) {
  menuId.value = ''
  refresh()
  if (!readOwnerSession()) {
    pendingDeleteId.value = item.id
    unlockOpen.value = true
    return
  }
  if (item.source !== 'remote') {
    feedback.value = '仓库种子命令无法从站内删除，可在编辑后覆盖保存。'
    return
  }
  const ok = window.confirm(`确定删除「${item.title}」？此操作不可撤销。`)
  if (!ok) return
  const base = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  if (!base) {
    feedback.value = '尚未配置 API。'
    return
  }
  try {
    const query = item.private ? '?private=1' : ''
    await apiFetch(
      base,
      `/api/posts/commands/${encodeURIComponent(item.id)}${query}`,
      { method: 'DELETE', owner: true }
    )
    if (selectedId.value === item.id) selectedId.value = ''
    if (editing.value?.id === item.id) editing.value = null
    feedback.value = `已删除：${item.title}`
    await loadRemote()
    backToList()
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '删除失败'
    refresh()
  }
}

async function onImportFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const raw = await file.text()
    const draft = parseCommandImportJson(raw)
    editing.value = null
    importDraft.value = draft
    view.value = 'editor'
    menuId.value = ''
    feedback.value = '已载入导入内容，确认后保存即可发布'
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '导入失败'
  }
}

function backToList() {
  view.value = 'list'
  editing.value = null
  importDraft.value = null
  if (!selectedId.value && pageItems.value[0]) selectedId.value = pageItems.value[0].id
}

function backFromEditor() {
  if (editing.value) {
    selectedId.value = editing.value.id
    editing.value = null
    importDraft.value = null
    view.value = 'detail'
    return
  }
  importDraft.value = null
  backToList()
}

function openDetailFromEditor() {
  if (!editing.value) {
    backToList()
    return
  }
  selectedId.value = editing.value.id
  editing.value = null
  importDraft.value = null
  view.value = 'detail'
}

function onPublished() {
  importDraft.value = null
  void loadRemote()
  backToList()
}

function onDeleted() {
  const id = editing.value?.id || selectedId.value
  if (id && selectedId.value === id) selectedId.value = ''
  editing.value = null
  importDraft.value = null
  feedback.value = '已删除'
  void loadRemote()
  backToList()
}

function navigateHome() {
  view.value = 'list'
  editing.value = null
  importDraft.value = null
}

function toggleMenu(id: string, event?: Event) {
  event?.stopPropagation()
  menuId.value = menuId.value === id ? '' : id
}

function kindIcon(itemKind: CommandKind) {
  if (itemKind === 'group') return Layers
  if (itemKind === 'workflow') return Workflow
  if (itemKind === 'template') return FileCode2
  return Terminal
}

function groupPreview(item: CommandRecord) {
  return resolveGroupCommands(item, catalog.value)
}

function groupSummary(item: CommandRecord) {
  const steps = groupPreview(item)
  if (!steps.length) return item.description || '命令组'
  return `包含 ${steps.length} 条命令：${steps.map(s => s.stepNote || s.title).slice(0, 5).join('、')}`
}

function flowSummary(item: CommandRecord) {
  const steps = getWorkflowSteps(item)
  if (item.description) return item.description
  return `共 ${steps.length} 个步骤：${steps.map(s => s.title).join(' -> ')}`
}

function onDocClick() {
  menuId.value = ''
}

function onPopState() {
  readUrlState()
}

function onSearchHotkey(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return
  if (view.value !== 'list') return
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, [contenteditable="true"]') && target !== searchInput.value) return
  event.preventDefault()
  searchInput.value?.focus()
  searchInput.value?.select()
}

onMounted(() => {
  prefs.value = readCommandPrefs()
  void loadRemote().then(() => {
    readUrlState()
    if (view.value === 'list' && !selectedId.value && pageItems.value[0]) {
      selectedId.value = pageItems.value[0].id
    }
  })
  readUrlState()
  document.addEventListener('click', onDocClick)
  window.addEventListener('popstate', onPopState)
  window.addEventListener('keydown', onSearchHotkey)
})

onUnmounted(() => {
  ++copyAttempt
  clearTimeout(copyTimer)
  document.removeEventListener('click', onDocClick)
  window.removeEventListener('popstate', onPopState)
  window.removeEventListener('keydown', onSearchHotkey)
})
</script>

<template>
  <section class="cmd-wb" :data-view="view" aria-label="命令手册">
    <CommandSideNav
      :quick="quick"
      :category="category"
      :stats="stats"
      @update:quick="quick = $event"
      @update:category="category = $event"
      @navigate-home="navigateHome"
    />

    <div class="cmd-wb-stage">
      <!-- LIST -->
      <template v-if="view === 'list'">
        <header class="cmd-wb-hero">
          <div class="cmd-wb-title-row">
            <span class="cmd-wb-hero-icon" aria-hidden="true">
              <Terminal :size="18" :stroke-width="2.1" />
            </span>
            <h1>命令手册</h1>
            <span class="cmd-wb-lead">共 {{ stats.total }} 条</span>
          </div>
          <div class="cmd-wb-hero-right">
            <div class="cmd-wb-stats" aria-label="统计概览">
              <button type="button" class="cmd-wb-stat" @click="quick = 'favorites'">
                <Star :size="14" :stroke-width="1.9" aria-hidden="true" />
                我的收藏
                <strong>{{ stats.favorites }}</strong>
              </button>
              <button type="button" class="cmd-wb-stat" @click="quick = 'recent'">
                <Clock :size="14" :stroke-width="1.9" aria-hidden="true" />
                最近使用
                <strong>{{ stats.recent }}</strong>
              </button>
              <button type="button" class="cmd-wb-stat" @click="quick = 'frequent'">
                <Flame :size="14" :stroke-width="1.9" aria-hidden="true" />
                高频命令
                <strong>{{ stats.frequent }}</strong>
              </button>
            </div>
            <div class="cmd-wb-hero-actions">
              <input
                ref="importInput"
                type="file"
                accept=".json,application/json"
                class="cmd-wb-file-input"
                @change="onImportFile"
              >
              <template v-if="unlocked">
                <button type="button" class="cmd-wb-new is-ghost" @click="requestImport">
                  <Upload :size="15" :stroke-width="2.2" />
                  导入
                </button>
                <button type="button" class="cmd-wb-new" @click="openCreate">
                  <Plus :size="15" :stroke-width="2.2" />
                  新建命令
                </button>
              </template>
            </div>
          </div>
        </header>

        <div class="cmd-wb-list-body">
          <div class="cmd-wb-center">
            <div class="cmd-wb-center-scroll">
              <div class="cmd-wb-toolbar">
                <label class="cmd-wb-search">
                  <Search :size="15" :stroke-width="1.85" aria-hidden="true" />
                  <input
                    ref="searchInput"
                    v-model="query"
                    type="search"
                    placeholder="搜索命令、关键词、故障代码（如：Xid 74、rshim、nvlink…）"
                    autocomplete="off"
                    aria-label="搜索命令"
                  >
                  <kbd>Ctrl K</kbd>
                </label>
                <select v-model="kind" aria-label="内容类型">
                  <option value="">全部类型</option>
                  <option value="single">单条命令</option>
                  <option value="group">命令组</option>
                  <option value="workflow">操作流程</option>
                  <option value="template">参数模板</option>
                </select>
                <select v-model="category" aria-label="分类">
                  <option value="">全部分类</option>
                  <option v-for="item in categories" :key="item" :value="item">{{ item }}</option>
                </select>
                <select v-model="risk" aria-label="风险等级">
                  <option value="">全部风险</option>
                  <option v-for="(label, key) in RISK_LABELS" :key="key" :value="key">{{ label }}</option>
                </select>
                <select v-model="sort" aria-label="排序">
                  <option value="newest">最新优先</option>
                  <option value="name">按名称</option>
                  <option value="category">按分类</option>
                  <option value="recent">最近使用</option>
                  <option value="frequent">使用次数</option>
                </select>
                <div class="cmd-layout-toggle" role="group" aria-label="视图切换">
                  <button
                    type="button"
                    :class="{ active: layout === 'list' }"
                    aria-label="列表视图"
                    @click="layout = 'list'"
                  >
                    <List :size="15" />
                  </button>
                  <button
                    type="button"
                    :class="{ active: layout === 'grid' }"
                    aria-label="网格视图"
                    @click="layout = 'grid'"
                  >
                    <LayoutGrid :size="15" />
                  </button>
                </div>
              </div>

              <p v-if="feedback" class="cmd-wb-feedback" role="status">{{ feedback }}</p>

              <div class="cmd-wb-list" :class="{ 'is-grid': layout === 'grid' }" aria-label="命令列表">
                <article
                  v-for="item in pageItems"
                  :key="item.id"
                  class="cmd-wb-card"
                  :class="{ selected: selectedId === item.id }"
                  :data-kind="item.kind"
                  @click="selectCard(item)"
                  @dblclick="openDetail(item)"
                >
                  <div class="cmd-wb-card-meta">
                    <span class="cmd-wb-kind" :data-kind="item.kind">
                      <component :is="kindIcon(item.kind)" :size="13" :stroke-width="2" aria-hidden="true" />
                      {{ KIND_LABELS[item.kind] }}
                    </span>
                    <span
                      v-if="item.private"
                      class="cmd-wb-private"
                      title="不公开"
                      aria-label="不公开"
                    >
                      <EyeOff :size="12" :stroke-width="2" aria-hidden="true" />
                    </span>
                    <span class="cmd-wb-risk" :class="`is-${item.risk}`">{{ RISK_LABELS[item.risk] }}</span>
                  </div>

                  <h2 class="cmd-wb-card-title">
                    <button type="button" @click.stop="openDetail(item)">{{ item.title }}</button>
                  </h2>

                  <div class="cmd-wb-card-tags">
                    <span class="cmd-chip">{{ item.category }}</span>
                    <span v-for="entry in item.tags.slice(0, 2)" :key="entry" class="cmd-chip">{{ entry }}</span>
                  </div>

                  <p class="cmd-wb-card-desc">
                    {{
                      item.kind === 'group'
                        ? groupSummary(item)
                        : item.kind === 'workflow'
                          ? flowSummary(item)
                          : (item.description || '暂无说明')
                    }}
                  </p>

                  <div
                    v-if="item.kind === 'single' || item.kind === 'template'"
                    class="cmd-wb-card-code"
                  >
                    <code>{{ item.command }}</code>
                    <button
                      type="button"
                      class="cmd-wb-icon-btn"
                      aria-label="复制"
                      @click.stop="copyItem(item)"
                    >
                      <Copy :size="13" />
                    </button>
                  </div>

                  <div class="cmd-wb-card-foot">
                    <span class="cmd-muted">
                      {{ item.kind === 'single' || item.kind === 'template'
                        ? `使用 ${getUseCount(item, prefs)} 次 · ${formatLastUsed(item, prefs)}`
                        : `更新于 ${formatUpdatedAt(item)}` }}
                    </span>
                    <div class="cmd-wb-side-actions" @click.stop>
                      <button
                        type="button"
                        class="cmd-wb-icon-btn"
                        :class="{ on: prefs.favorites.includes(item.id) }"
                        :aria-label="prefs.favorites.includes(item.id) ? '取消收藏' : '收藏'"
                        @click="onFavorite(item)"
                      >
                        <Star
                          :size="14"
                          :stroke-width="1.9"
                          :fill="prefs.favorites.includes(item.id) ? 'currentColor' : 'none'"
                        />
                      </button>
                      <div class="cmd-wb-menu-wrap">
                        <button
                          type="button"
                          class="cmd-wb-icon-btn"
                          aria-label="更多操作"
                          @click="toggleMenu(item.id, $event)"
                        >
                          <MoreHorizontal :size="14" />
                        </button>
                        <div v-if="menuId === item.id" class="cmd-wb-menu" @click.stop>
                          <button type="button" @click="openDetail(item)">查看详情</button>
                          <button v-if="unlocked" type="button" @click="openEdit(item)">编辑</button>
                          <button type="button" @click="exportItem(item)">导出 JSON</button>
                          <button type="button" @click="copyItem(item); menuId = ''">复制内容</button>
                          <button
                            v-if="unlocked && item.source === 'remote'"
                            type="button"
                            class="is-danger"
                            @click="removeItem(item)"
                          >删除</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>

                <div v-if="!pageItems.length" class="cmd-wb-empty">
                  <p>没有匹配的命令。</p>
                  <p>{{ unlocked ? '试试更换关键词，或新建一条常用命令。' : '试试更换关键词，或清空筛选条件。' }}</p>
                  <button v-if="unlocked" type="button" class="cmd-wb-new is-ghost" @click="openCreate">
                    <Plus :size="15" />
                    新建命令
                  </button>
                </div>
              </div>
            </div>

            <footer class="cmd-wb-pager">
              <div class="cmd-wb-pager-total">
                <FileText :size="14" :stroke-width="1.9" aria-hidden="true" />
                <span>共 {{ results.length }} 条记录</span>
              </div>
              <div class="cmd-wb-pager-controls">
                <label class="cmd-wb-page-size">
                  <span>每页</span>
                  <select v-model.number="pageSize" aria-label="每页条数">
                    <option v-for="size in PAGE_SIZE_OPTIONS" :key="size" :value="size">{{ size }}</option>
                  </select>
                  <span>条</span>
                </label>
                <nav class="cmd-wb-pages" aria-label="分页">
                  <button
                    type="button"
                    class="cmd-wb-page-btn"
                    :disabled="page <= 1 || !results.length"
                    @click="page = Math.max(1, page - 1)"
                  >上一页</button>
                  <template v-for="(num, index) in pageNumbers" :key="num">
                    <span
                      v-if="index > 0 && num - pageNumbers[index - 1]! > 1"
                      class="cmd-wb-page-ellipsis"
                    >…</span>
                    <button
                      type="button"
                      class="cmd-wb-page-btn"
                      :class="{ active: page === num }"
                      @click="page = num"
                    >{{ num }}</button>
                  </template>
                  <button
                    type="button"
                    class="cmd-wb-page-btn"
                    :disabled="page >= totalPages || !results.length"
                    @click="page = Math.min(totalPages, page + 1)"
                  >下一页</button>
                </nav>
              </div>
            </footer>
          </div>

          <CommandPreviewPanel
            :item="selectedItem"
            :catalog="catalog"
            :prefs="prefs"
            :copied-id="copied"
            :can-manage="unlocked"
            :unlocked="unlocked"
            @favorite="onFavorite"
            @copy="copyItem"
            @open-detail="openDetail"
            @edit="openEdit"
            @unlock="requestUnlock"
          />
        </div>
      </template>

      <!-- DETAIL -->
      <CommandDetailView
        v-else-if="view === 'detail' && detailItem"
        :item="detailItem"
        :catalog="catalog"
        :prefs="prefs"
        :copied-id="copied"
        :can-manage="unlocked"
        @back="backToList"
        @favorite="onFavorite"
        @copy="copyItem"
        @copy-step="(id, text) => copyText(id, text)"
        @edit="openEdit"
        @export="exportItem"
        @delete="removeItem"
        @open-item="openDetail"
      />
      <div v-else-if="view === 'detail'" class="cmd-wb-center">
        <p class="cmd-wb-feedback">未找到该命令。</p>
        <button type="button" class="cmd-wb-new is-ghost" @click="backToList">返回列表</button>
      </div>

      <!-- EDITOR -->
      <CommandEditorForm
        v-else
        :catalog="catalog"
        :editing="editing"
        :draft="importDraft"
        @cancel="backToList"
        @back="backFromEditor"
        @open-detail="openDetailFromEditor"
        @published="onPublished"
        @deleted="onDeleted"
      />
    </div>

    <UnlockModal
      v-model:open="unlockOpen"
      @unlocked="onUnlockSuccess"
      @locked="onUnlockLocked"
    />
  </section>
</template>
