<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  ArrowDownUp,
  Bold,
  Code2,
  Columns2,
  Eye,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  PencilLine,
  Quote,
  SquareCode,
  Table2
} from '@lucide/vue'
import { renderMarkdown } from '../data/render-markdown'

const props = withDefaults(defineProps<{
  modelValue: string
  rows?: number
  required?: boolean
  placeholder?: string
  id?: string
  label?: string
  defaultMode?: 'edit' | 'split' | 'preview'
  fill?: boolean
}>(), {
  rows: 14,
  required: false,
  placeholder: '',
  id: undefined,
  label: undefined,
  defaultMode: 'edit',
  fill: false
})

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

type ViewMode = 'edit' | 'split' | 'preview'

const textarea = ref<HTMLTextAreaElement | null>(null)
const previewEl = ref<HTMLElement | null>(null)
const showImage = ref(false)
const imageAlt = ref('')
const imageUrl = ref('')
const imageError = ref('')
const mode = ref<ViewMode>(props.defaultMode)
const focused = ref(false)
const scrollFollow = ref(true)
let syncingScroll = false

const previewHtml = computed(() => {
  const source = props.modelValue || ''
  return source.trim()
    ? renderMarkdown(source)
    : '<p class="markdown-preview-empty">预览会显示在这里</p>'
})
const charCount = computed(() => (props.modelValue || '').length)
const lineCount = computed(() => (props.modelValue || '').split(/\r?\n/).length)
const showEditor = computed(() => mode.value !== 'preview')
const showPreviewPane = computed(() => mode.value !== 'edit')

function setFocused(value: boolean) {
  focused.value = value
  document.body.classList.toggle('markdown-focus-lock', value)
  if (value) nextTick(() => textarea.value?.focus())
}

function onGlobalKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && focused.value) {
    event.preventDefault()
    setFocused(false)
  }
}

watch(focused, value => {
  if (!value) document.body.classList.remove('markdown-focus-lock')
})

function syncScroll(from: 'editor' | 'preview') {
  if (!scrollFollow.value || mode.value !== 'split' || syncingScroll) return
  const src = from === 'editor' ? textarea.value : previewEl.value
  const dst = from === 'editor' ? previewEl.value : textarea.value
  if (!src || !dst) return
  const maxSrc = src.scrollHeight - src.clientHeight
  const maxDst = dst.scrollHeight - dst.clientHeight
  if (maxSrc <= 0 || maxDst <= 0) {
    dst.scrollTop = 0
    return
  }
  syncingScroll = true
  dst.scrollTop = (src.scrollTop / maxSrc) * maxDst
  requestAnimationFrame(() => {
    syncingScroll = false
  })
}

function onEditorScroll() {
  syncScroll('editor')
}

function onPreviewScroll() {
  syncScroll('preview')
}

watch([mode, scrollFollow, () => props.modelValue], async () => {
  if (mode.value !== 'split' || !scrollFollow.value) return
  await nextTick()
  syncScroll('editor')
})

onMounted(() => window.addEventListener('keydown', onGlobalKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  document.body.classList.remove('markdown-focus-lock')
})

function setValue(value: string, start: number, end: number) {
  emit('update:modelValue', value)
  nextTick(() => {
    const el = textarea.value
    if (!el) return
    el.focus()
    el.setSelectionRange(start, end)
  })
}

function wrapSelection(before: string, after = before, placeholder = '文本') {
  const el = textarea.value
  const value = props.modelValue || ''
  if (!el) {
    emit('update:modelValue', `${value}${before}${placeholder}${after}`)
    return
  }
  const start = el.selectionStart
  const end = el.selectionEnd
  const selected = value.slice(start, end) || placeholder
  const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`
  const cursor = start + before.length
  setValue(next, cursor, cursor + selected.length)
}

function insertBlock(block: string, selectPlaceholder?: { text: string; offset: number }) {
  const el = textarea.value
  const value = props.modelValue || ''
  if (!el) {
    emit('update:modelValue', value ? `${value}\n\n${block}` : block)
    return
  }
  const start = el.selectionStart
  const end = el.selectionEnd
  const before = value.slice(0, start)
  const after = value.slice(end)
  const prefix = before && !before.endsWith('\n') ? '\n\n' : before.endsWith('\n\n') || !before ? '' : '\n'
  const suffix = after && !after.startsWith('\n') ? '\n' : ''
  const inserted = `${prefix}${block}${suffix}`
  const next = `${before}${inserted}${after}`
  if (selectPlaceholder) {
    const anchor = before.length + prefix.length + selectPlaceholder.offset
    setValue(next, anchor, anchor + selectPlaceholder.text.length)
  } else {
    const cursor = before.length + inserted.length
    setValue(next, cursor, cursor)
  }
}

function toggleLinePrefix(prefix: string, placeholder = '内容') {
  const el = textarea.value
  const value = props.modelValue || ''
  if (!el) {
    insertBlock(`${prefix}${placeholder}`, { text: placeholder, offset: prefix.length })
    return
  }
  const start = el.selectionStart
  const end = el.selectionEnd
  const lineStart = value.lastIndexOf('\n', start - 1) + 1
  const lineEndIndex = value.indexOf('\n', end)
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex
  const block = value.slice(lineStart, lineEnd)
  const lines = block.split('\n')
  const allPrefixed = lines.every(line => line.startsWith(prefix) || !line.trim())
  const nextLines = lines.map(line => {
    if (!line.trim()) return line
    if (allPrefixed) return line.startsWith(prefix) ? line.slice(prefix.length) : line
    return line.startsWith(prefix) ? line : `${prefix}${line}`
  })
  const replacement = nextLines.join('\n') || `${prefix}${placeholder}`
  const next = `${value.slice(0, lineStart)}${replacement}${value.slice(lineEnd)}`
  setValue(next, lineStart, lineStart + replacement.length)
}

function insertHeading(level: 2 | 3) {
  toggleLinePrefix(`${'#'.repeat(level)} `, '标题')
}

function insertBold() { wrapSelection('**', '**', '加粗文本') }
function insertItalic() { wrapSelection('*', '*', '斜体文本') }
function insertInlineCode() { wrapSelection('`', '`', 'code') }
function insertCodeBlock() {
  insertBlock('```bash\n命令或日志\n```', { text: '命令或日志', offset: 8 })
}
function insertQuote() { toggleLinePrefix('> ', '引用内容') }
function insertList() { toggleLinePrefix('- ', '列表项') }

function insertOrderedList() {
  const el = textarea.value
  const value = props.modelValue || ''
  if (!el) {
    insertBlock('1. 列表项', { text: '列表项', offset: 3 })
    return
  }
  const start = el.selectionStart
  const end = el.selectionEnd
  const lineStart = value.lastIndexOf('\n', start - 1) + 1
  const lineEndIndex = value.indexOf('\n', end)
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex
  const block = value.slice(lineStart, lineEnd)
  const lines = block.split('\n')
  const allOrdered = lines.every(line => /^\d+\. /.test(line) || !line.trim())
  const nextLines = lines.map((line, index) => {
    if (!line.trim()) return line
    if (allOrdered) return line.replace(/^\d+\. /, '')
    const text = line.replace(/^[-*]\s+/, '').replace(/^\d+\.\s+/, '')
    return `${index + 1}. ${text || '列表项'}`
  })
  const replacement = nextLines.join('\n') || '1. 列表项'
  const next = `${value.slice(0, lineStart)}${replacement}${value.slice(lineEnd)}`
  setValue(next, lineStart, lineStart + replacement.length)
}

function insertLink() { wrapSelection('[', '](https://)', '链接文字') }
function insertRule() { insertBlock('---') }
function insertTable() {
  insertBlock('| 项目 | 内容 |\n| --- | --- |\n|  |  |', { text: '项目', offset: 2 })
}

function openImage() {
  imageAlt.value = ''
  imageUrl.value = ''
  imageError.value = ''
  showImage.value = true
  if (mode.value === 'preview') mode.value = 'edit'
}

function isSafeImageUrl(url: string): boolean {
  return /^(https?:\/\/|\/)\S+$/i.test(url.trim())
}

function confirmImage() {
  const alt = imageAlt.value.trim() || '图片'
  const url = imageUrl.value.trim()
  if (!isSafeImageUrl(url)) {
    imageError.value = '请使用 http(s) 链接或以 / 开头的站内路径。'
    return
  }
  insertBlock(`![${alt}](${url})`)
  showImage.value = false
}

function onKeydown(event: KeyboardEvent) {
  const mod = event.metaKey || event.ctrlKey
  if (mod && event.key.toLowerCase() === 'b') { event.preventDefault(); insertBold(); return }
  if (mod && event.key.toLowerCase() === 'i') { event.preventDefault(); insertItalic(); return }
  if (mod && event.key.toLowerCase() === 'k') { event.preventDefault(); insertLink(); return }
  if (mod && event.key.toLowerCase() === 'e') {
    event.preventDefault()
    mode.value = mode.value === 'preview' ? 'edit' : mode.value === 'edit' ? 'split' : 'preview'
    return
  }
  if (mod && event.shiftKey && event.key.toLowerCase() === 'f') {
    event.preventDefault()
    setFocused(!focused.value)
    return
  }
  if (event.key === 'Tab') {
    const el = textarea.value
    if (!el) return
    event.preventDefault()
    const start = el.selectionStart
    const end = el.selectionEnd
    const value = props.modelValue || ''
    if (event.shiftKey) {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1
      const chunk = value.slice(lineStart, end)
      const nextChunk = chunk.replace(/^( {1,2}|\t)/gm, '')
      const next = `${value.slice(0, lineStart)}${nextChunk}${value.slice(end)}`
      const removed = chunk.length - nextChunk.length
      setValue(next, Math.max(lineStart, start - Math.min(2, removed)), Math.max(lineStart, end - removed))
      return
    }
    const next = `${value.slice(0, start)}  ${value.slice(end)}`
    setValue(next, start + 2, start + 2)
    return
  }
  if (event.key === 'Enter' && !event.shiftKey && !mod) {
    const el = textarea.value
    if (!el) return
    const value = props.modelValue || ''
    const start = el.selectionStart
    const end = el.selectionEnd
    if (start !== end) return
    const lineStart = value.lastIndexOf('\n', start - 1) + 1
    const currentLine = value.slice(lineStart, start)
    const listMatch = currentLine.match(/^(\s*)([-*] |\d+\. |> )(.*)$/)
    if (!listMatch) return
    const [, indent, marker, text] = listMatch
    if (!text.trim()) {
      event.preventDefault()
      const next = `${value.slice(0, lineStart)}${value.slice(start)}`
      setValue(next, lineStart, lineStart)
      return
    }
    event.preventDefault()
    let nextMarker = marker
    if (/^\d+\. /.test(marker)) nextMarker = `${Number(marker) + 1}. `
    const insert = `\n${indent}${nextMarker}`
    const next = `${value.slice(0, start)}${insert}${value.slice(end)}`
    const cursor = start + insert.length
    setValue(next, cursor, cursor)
  }
}
</script>

<template>
  <div class="markdown-field" :class="[`is-${mode}`, { 'is-focused': focused, 'is-fill': fill }]">
    <div v-if="label && !focused && !fill" class="markdown-field-label">{{ label }}</div>

    <div class="markdown-shell">
      <div class="markdown-toolbar" role="toolbar" aria-label="Markdown 工具栏">
        <div class="toolbar-group">
          <button type="button" title="二级标题" aria-label="二级标题" @click="insertHeading(2)"><Heading2 :size="16" /></button>
          <button type="button" title="三级标题" aria-label="三级标题" @click="insertHeading(3)"><Heading3 :size="16" /></button>
        </div>
        <div class="toolbar-group">
          <button type="button" title="加粗 Ctrl+B" aria-label="加粗" @click="insertBold"><Bold :size="16" /></button>
          <button type="button" title="斜体 Ctrl+I" aria-label="斜体" @click="insertItalic"><Italic :size="16" /></button>
          <button type="button" title="行内代码" aria-label="行内代码" @click="insertInlineCode"><Code2 :size="16" /></button>
        </div>
        <div class="toolbar-group">
          <button type="button" title="无序列表" aria-label="无序列表" @click="insertList"><List :size="16" /></button>
          <button type="button" title="有序列表" aria-label="有序列表" @click="insertOrderedList"><ListOrdered :size="16" /></button>
          <button type="button" title="引用" aria-label="引用" @click="insertQuote"><Quote :size="16" /></button>
        </div>
        <div class="toolbar-group">
          <button type="button" title="链接 Ctrl+K" aria-label="链接" @click="insertLink"><Link2 :size="16" /></button>
          <button type="button" title="图片链接" aria-label="图片" @click="openImage"><ImagePlus :size="16" /></button>
          <button type="button" title="代码块" aria-label="代码块" @click="insertCodeBlock"><SquareCode :size="16" /></button>
          <button type="button" title="表格" aria-label="表格" @click="insertTable"><Table2 :size="16" /></button>
          <button type="button" title="分隔线" aria-label="分隔线" @click="insertRule"><Minus :size="16" /></button>
        </div>

        <div class="toolbar-modes" role="group" aria-label="编辑视图">
          <button type="button" title="写作" aria-label="写作" :class="{ active: mode === 'edit' }" @click="mode = 'edit'">
            <PencilLine :size="15" /><span>写作</span>
          </button>
          <button type="button" title="预览 Ctrl+E" aria-label="预览" :class="{ active: mode === 'preview' }" @click="mode = 'preview'">
            <Eye :size="15" /><span>预览</span>
          </button>
          <button type="button" title="分栏预览" aria-label="分栏预览" :class="{ active: mode === 'split' }" @click="mode = 'split'">
            <Columns2 :size="15" /><span>分栏预览</span>
          </button>
          <button
            v-if="mode === 'split'"
            type="button"
            title="预览跟随滚动"
            aria-label="预览跟随"
            :class="{ active: scrollFollow }"
            :aria-pressed="scrollFollow"
            @click="scrollFollow = !scrollFollow"
          >
            <ArrowDownUp :size="15" /><span>预览跟随</span>
          </button>
        </div>

        <button
          v-if="!fill"
          type="button"
          class="toolbar-focus"
          :title="focused ? '退出专注 Esc' : '专注写作 Ctrl+Shift+F'"
          :aria-label="focused ? '退出专注' : '专注写作'"
          :class="{ active: focused }"
          @click="setFocused(!focused)"
        >
          <Minimize2 v-if="focused" :size="16" />
          <Maximize2 v-else :size="16" />
        </button>
      </div>

      <div v-if="showImage" class="markdown-image-form">
        <label>图片说明<input v-model="imageAlt" maxlength="80" placeholder="例如：拓扑示意" @keydown.enter.prevent="confirmImage"></label>
        <label>图片地址<input v-model="imageUrl" maxlength="500" placeholder="https://… 或 /images/demo.png" @keydown.enter.prevent="confirmImage" @keydown.esc.prevent="showImage = false"></label>
        <p v-if="imageError" class="markdown-image-error">{{ imageError }}</p>
        <div class="markdown-image-actions">
          <button type="button" class="secondary" @click="showImage = false">取消</button>
          <button type="button" @click="confirmImage">插入</button>
        </div>
      </div>

      <div class="markdown-panes">
        <textarea
          v-show="showEditor"
          :id="id"
          ref="textarea"
          class="markdown-input"
          :value="modelValue"
          :rows="rows"
          :required="required"
          :placeholder="placeholder || '支持 Markdown。工具栏可插入格式，Ctrl+B / Ctrl+I / Ctrl+K 也可用。'"
          spellcheck="false"
          @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
          @keydown="onKeydown"
          @scroll="onEditorScroll"
        />
        <div
          v-show="showPreviewPane"
          ref="previewEl"
          class="markdown-preview vp-doc"
          v-html="previewHtml"
          @scroll="onPreviewScroll"
        />
      </div>

      <div v-if="!fill" class="markdown-status">
        <span>Markdown {{ charCount }} 字 · {{ lineCount }} 行</span>
        <span class="markdown-status-hint">Tab 缩进 · Ctrl+B / Ctrl+I / Ctrl+K · Ctrl+E 切换视图</span>
      </div>
    </div>
  </div>
</template>
