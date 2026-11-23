<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'
import PassphraseUnlock from './PassphraseUnlock.vue'

const props = defineProps<{ kind: 'knowledge' | 'cases' | 'commands' }>()
const emit = defineEmits<{ published: [] }>()

const { theme } = useData()
const apiBase = ref('')
const unlocked = ref(false)
const busy = ref(false)
const feedback = ref('')
const publishedUrl = ref('')

const knowledge = ref({
  title: '',
  description: '',
  date: '',
  category: 'GPU',
  tags: '',
  featured: false,
  body: ''
})
const caseForm = ref({
  title: '',
  description: '',
  date: '',
  category: 'GPU',
  tags: '',
  body: [
    '## 现象\n\n',
    '## 环境\n\n| 项目 | 内容 |\n| --- | --- |\n| 设备与型号 |  |\n| 操作系统与内核 |  |\n| 驱动与固件 |  |\n| 近期变更 |  |\n\n',
    '## 排查\n\n',
    '## 根因\n\n待验证。\n\n',
    '## 解决方案\n\n',
    '## 经验总结\n'
  ].join('')
})
const command = ref({
  id: '',
  category: 'GPU',
  title: '',
  command: '',
  description: '',
  requirement: '',
  guide: 'gpu'
})

const title = computed(() => {
  if (props.kind === 'cases') return '编辑并发布案例'
  if (props.kind === 'commands') return '编辑并发布命令'
  return '编辑并发布文章'
})

function today(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function parseTags(value: string): string[] {
  return value.split(/[,，]/).map(tag => tag.trim()).filter(Boolean)
}

function onUnlocked() {
  unlocked.value = Boolean(readOwnerSession())
}

async function publish() {
  if (!apiBase.value) {
    feedback.value = '尚未配置 API。'
    return
  }
  if (!readOwnerSession()) {
    feedback.value = '请先输入口令解锁。'
    unlocked.value = false
    return
  }
  busy.value = true
  feedback.value = ''
  publishedUrl.value = ''
  try {
    let payload: Record<string, unknown>
    if (props.kind === 'knowledge') {
      payload = {
        collection: 'knowledge',
        title: knowledge.value.title,
        description: knowledge.value.description,
        date: knowledge.value.date,
        category: knowledge.value.category,
        tags: parseTags(knowledge.value.tags),
        featured: knowledge.value.featured,
        body: knowledge.value.body
      }
    } else if (props.kind === 'cases') {
      payload = {
        collection: 'cases',
        title: caseForm.value.title,
        description: caseForm.value.description,
        date: caseForm.value.date,
        category: caseForm.value.category,
        tags: parseTags(caseForm.value.tags),
        body: caseForm.value.body
      }
    } else {
      payload = {
        collection: 'commands',
        slug: command.value.id,
        title: command.value.title,
        description: command.value.description,
        date: today(),
        category: command.value.category,
        body: command.value.description,
        extra: {
          id: command.value.id,
          category: command.value.category,
          command: command.value.command,
          requirement: command.value.requirement,
          guide: command.value.guide
        }
      }
    }
    const data = await apiFetch<{ post?: { url?: string; title?: string } }>(apiBase.value, '/api/posts', {
      method: 'POST',
      owner: true,
      body: JSON.stringify(payload)
    })
    publishedUrl.value = data.post?.url || ''
    feedback.value = `已发布：${data.post?.title || ''}。刷新后会出现在上方列表。`
    emit('published')
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '发布失败'
    onUnlocked()
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  apiBase.value = normalizeApiBase((theme.value as { siteApi?: string; commentApi?: string }).siteApi
    ?? (theme.value as { commentApi?: string }).commentApi)
  const day = today()
  knowledge.value.date = day
  caseForm.value.date = day
  onUnlocked()
})

watch(() => props.kind, () => {
  feedback.value = ''
  publishedUrl.value = ''
})
</script>

<template>
  <details class="catalog-editor">
    <summary>{{ title }}</summary>
    <PassphraseUnlock :api-base="apiBase" compact @unlocked="onUnlocked" @locked="onUnlocked" />

    <form v-if="unlocked && kind === 'knowledge'" class="editor-form" @submit.prevent="publish">
      <label>标题</label><input v-model="knowledge.title" required maxlength="120">
      <label>简介</label><input v-model="knowledge.description" required maxlength="200">
      <label>日期</label><input v-model="knowledge.date" type="date" required>
      <label>分类</label><input v-model="knowledge.category" required maxlength="40">
      <label>标签（逗号分隔）</label><input v-model="knowledge.tags" placeholder="巡检, NVIDIA">
      <label class="editor-check"><input v-model="knowledge.featured" type="checkbox"> 精选</label>
      <label>正文（Markdown）</label><textarea v-model="knowledge.body" rows="10" required />
      <button type="submit" :disabled="busy">{{ busy ? '发布中…' : '直接发布' }}</button>
    </form>

    <form v-else-if="unlocked && kind === 'cases'" class="editor-form" @submit.prevent="publish">
      <label>标题</label><input v-model="caseForm.title" required maxlength="120">
      <label>简介</label><input v-model="caseForm.description" required maxlength="200">
      <label>日期</label><input v-model="caseForm.date" type="date" required>
      <label>分类</label><input v-model="caseForm.category" required maxlength="40">
      <label>标签（逗号分隔）</label><input v-model="caseForm.tags" placeholder="排查, GPU">
      <label>正文（Markdown）</label><textarea v-model="caseForm.body" rows="12" required />
      <button type="submit" :disabled="busy">{{ busy ? '发布中…' : '直接发布' }}</button>
    </form>

    <form v-else-if="unlocked && kind === 'commands'" class="editor-form" @submit.prevent="publish">
      <label>命令 id（小写与短横线）</label><input v-model="command.id" required pattern="[a-z0-9-]+" placeholder="gpu-topo">
      <label>分类</label><input v-model="command.category" required>
      <label>标题</label><input v-model="command.title" required>
      <label>命令</label><input v-model="command.command" required placeholder="nvidia-smi -L">
      <label>用途</label><input v-model="command.description" required>
      <label>依赖说明</label><input v-model="command.requirement" placeholder="需要 NVIDIA 驱动">
      <button type="submit" :disabled="busy">{{ busy ? '发布中…' : '直接发布' }}</button>
    </form>

    <p v-else-if="!unlocked" class="editor-locked">解锁后即可在本页直接发布，内容永久保存，马上可看。</p>
    <p v-if="feedback" class="editor-feedback" role="status">{{ feedback }}</p>
    <p v-if="publishedUrl" class="editor-feedback"><a :href="withBase(publishedUrl)">打开刚发布的内容</a></p>
  </details>
</template>
