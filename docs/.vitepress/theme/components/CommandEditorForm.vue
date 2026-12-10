<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useData } from 'vitepress'
import {
  ArrowLeft,
  Copy,
  Eye,
  FileText,
  GripVertical,
  ImagePlus,
  Info,
  Layers,
  List,
  Plus,
  Save,
  Terminal,
  Trash2,
  Workflow,
  X
} from '@lucide/vue'
import {
  COMMAND_CATEGORIES,
  KIND_LABELS,
  RISK_LABELS,
  getGroupSteps,
  getWorkflowSteps,
  seedCommands,
  slugifyCommandTitle,
  type CommandGroupStep,
  type CommandKind,
  type CommandRecord,
  type RiskLevel,
  type StepExpectedOutput,
  type WorkflowStep
} from '../data/command-manual'
import { apiFetch, normalizeApiBase, readOwnerSession } from '../data/site-api'
import { useAdminSession } from '../composables/useAdminSession'
import UnlockModal from './UnlockModal.vue'

const props = defineProps<{
  catalog: CommandRecord[]
  editing?: CommandRecord | null
  /** Prefill create form (e.g. JSON import) without treating it as an edit */
  draft?: CommandRecord | null
}>()

const emit = defineEmits<{
  cancel: []
  back: []
  openDetail: []
  published: []
  deleted: []
}>()

const CREATE_KINDS = ['single', 'group', 'workflow'] as const

const DEMO_CREATE = {
  title: '查看 GPU 拓扑结构',
  category: 'GPU / NVIDIA',
  risk: 'readonly' as RiskLevel,
  tags: ['拓扑', 'NVLink', 'H200', 'B300'],
  command: 'nvidia-smi topo -m',
  description: '查看 GPU 之间的 PCIe / NVLink 连接拓扑，确认多卡互联是否符合预期，常用于上机摸底与性能问题排查。',
  expected: '矩阵中出现 NV18 / NV12 等 NVLink 标识；跨 NUMA 可能显示 SYS / NODE / PHB。若出现 X 或异常断开，需进一步排查线缆与固件。',
  notes: '需已安装 NVIDIA 驱动\nH200 / B300 等机型需硬件支持对应 NVLink 带宽\n只读查询，不会修改系统配置'
}

const { theme } = useData()
const { unlocked, refresh } = useAdminSession()
const unlockOpen = ref(false)
const busy = ref(false)
const feedback = ref('')
const tagInput = ref('')
const copiedPreview = ref(false)

const kind = ref<CommandKind>('single')
const title = ref('')
const category = ref('GPU / NVIDIA')
const customCategory = ref('')
const risk = ref<RiskLevel>('readonly')
const tagList = ref<string[]>([])
const command = ref('')
const steps = ref<CommandGroupStep[]>([])
const workflowSteps = ref<WorkflowStep[]>([])
const duration = ref('')
const description = ref('')
const expected = ref('')
const expectedImages = ref<string[]>([])
const expectedOpen = ref(false)
const notes = ref('')
const isPrivate = ref(false)
const editingId = ref<string | null>(null)
const templateId = ref('')
const tagField = ref<HTMLInputElement | null>(null)
const commandArea = ref<HTMLTextAreaElement | null>(null)
const MAX_EXPECTED_IMAGES = 5
const MAX_IMAGE_EDGE = 960
const IMAGE_QUALITY = 0.62
const MAX_PAYLOAD_CHARS = 4_500_000
const copiedStepId = ref('')
const groupExpectedOpen = ref<Record<string, boolean>>({})
const flowExpectedOpen = ref<Record<number, boolean>>({})
let stepCopyTimer: ReturnType<typeof setTimeout> | undefined

const singles = computed(() => props.catalog.filter(item =>
  (item.kind === 'single' || item.kind === 'template') && item.command
))

const selectedSteps = computed(() => {
  const map = new Map(singles.value.map(item => [item.id, item]))
  return steps.value.map(step => {
    const item = map.get(step.id)
    return {
      id: step.id,
      title: step.title ?? item?.title ?? '',
      command: step.command ?? item?.command ?? '',
      stepNote: step.note || '',
      expected: step.expected || { text: '', images: [] as string[] }
    }
  })
})

const resolvedCategory = computed(() => (customCategory.value.trim() || category.value).trim())
const formTitle = computed(() => {
  if (editingId.value) return '编辑命令'
  if (props.draft) return '导入命令'
  return '新建命令'
})
const detailCrumb = computed(() => {
  if (kind.value === 'group') return '命令组详情'
  if (kind.value === 'workflow') return '操作流程详情'
  return '命令详情'
})
const templates = computed(() => seedCommands.filter(item => item.kind === 'single' || item.kind === 'template'))

const commandLines = computed(() => {
  const text = command.value || ''
  const lines = text.split('\n')
  return lines.length ? lines : ['']
})
const previewPanel = ref<HTMLElement | null>(null)
const dragKind = ref<'group' | 'flow' | null>(null)
const dragFrom = ref<number | null>(null)
const dragGhost = ref<HTMLElement | null>(null)
let flowKeySeq = 0
const flowKeys = ref<string[]>([])

function nextFlowKey() {
  return `flow-${++flowKeySeq}`
}

function syncFlowKeys(length: number) {
  const next = flowKeys.value.slice(0, length)
  while (next.length < length) next.push(nextFlowKey())
  flowKeys.value = next
}

const previewCommand = computed(() => {
  if (kind.value === 'single' || kind.value === 'template') return command.value.trim()
  if (kind.value === 'group') {
    return selectedSteps.value.map(s => s.command).filter(Boolean).join('\n')
  }
  return workflowSteps.value
    .filter(s => s.title.trim())
    .map((s, i) => `${i + 1}. ${s.title}${s.command ? `\n   ${s.command}` : ''}`)
    .join('\n')
})

const previewLine = computed(() => {
  const text = command.value.trim()
  if (!text) return '…'
  const line = text.split('\n')[0] || '…'
  return line.startsWith('$') ? line : `$ ${line}`
})

const previewFlowSteps = computed(() =>
  workflowSteps.value
    .map(step => ({
      title: step.title.trim(),
      command: step.command?.trim() || ''
    }))
    .filter(step => step.title)
    .slice(0, 6)
)

const previewGroupSteps = computed(() => selectedSteps.value.slice(0, 5))

const heroLead = computed(() =>
  editingId.value
    ? '补充命令信息，便于快速查找与复用。'
    : '添加一条常用命令，便于快速查找与复用。'
)

function kindIcon(k: CommandKind) {
  if (k === 'group') return Layers
  if (k === 'workflow') return Workflow
  return Terminal
}

function fillDemoCreate() {
  kind.value = 'single'
  title.value = DEMO_CREATE.title
  category.value = DEMO_CREATE.category
  customCategory.value = ''
  risk.value = DEMO_CREATE.risk
  tagList.value = [...DEMO_CREATE.tags]
  tagInput.value = ''
  command.value = DEMO_CREATE.command
  steps.value = []
  workflowSteps.value = []
  flowKeys.value = []
  duration.value = ''
  description.value = DEMO_CREATE.description
  expected.value = DEMO_CREATE.expected
  expectedImages.value = []
  expectedOpen.value = false
  groupExpectedOpen.value = {}
  flowExpectedOpen.value = {}
  notes.value = DEMO_CREATE.notes
  isPrivate.value = false
  feedback.value = ''
  editingId.value = null
  templateId.value = ''
}

function resetForm() {
  fillDemoCreate()
}

function fillFromRecord(item: CommandRecord, asEdit: boolean) {
  kind.value = item.kind === 'template' ? 'single' : item.kind
  title.value = item.title
  if ((COMMAND_CATEGORIES as readonly string[]).includes(item.category)) {
    category.value = item.category
    customCategory.value = ''
  } else {
    category.value = 'Linux 基础'
    customCategory.value = item.category
  }
  risk.value = item.risk
  tagList.value = [...item.tags]
  tagInput.value = ''
  command.value = item.command || ''
  const singleMap = new Map(
    props.catalog
      .filter(entry => (entry.kind === 'single' || entry.kind === 'template') && entry.command)
      .map(entry => [entry.id, entry])
  )
  steps.value = getGroupSteps(item).map(step => {
    const source = singleMap.get(step.id)
    return {
      ...step,
      title: step.title || source?.title || '',
      command: step.command || source?.command || ''
    }
  })
  workflowSteps.value = getWorkflowSteps(item).map(step => ({ ...step }))
  syncFlowKeys(workflowSteps.value.length)
  duration.value = item.duration || ''
  description.value = item.description || ''
  expected.value = item.expected || ''
  expectedImages.value = [...(item.expectedImages || [])]
  expectedOpen.value = Boolean(item.expected || item.expectedImages?.length)
  groupExpectedOpen.value = {}
  flowExpectedOpen.value = {}
  notes.value = item.notes || ''
  isPrivate.value = item.private === true
  editingId.value = asEdit ? item.id : null
  feedback.value = asEdit ? '' : '已从 JSON 预填，确认后保存即可发布。'
  templateId.value = ''
}

watch(
  () => [props.editing?.id ?? null, props.draft?.id ?? null] as const,
  () => {
    refresh()
    if (props.editing) {
      fillFromRecord(props.editing, true)
      return
    }
    if (props.draft) {
      fillFromRecord(props.draft, false)
      return
    }
    resetForm()
  },
  { immediate: true }
)

function addTag() {
  const value = tagInput.value.trim()
  if (!value) return
  if (!tagList.value.includes(value)) tagList.value = [...tagList.value, value]
  tagInput.value = ''
}

function removeTag(tag: string) {
  tagList.value = tagList.value.filter(item => item !== tag)
}

function onTagKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    addTag()
  } else if (event.key === 'Backspace' && !tagInput.value && tagList.value.length) {
    tagList.value = tagList.value.slice(0, -1)
  }
}

function applyTemplate(id: string) {
  templateId.value = id
  const item = templates.value.find(entry => entry.id === id)
  if (!item) return
  if (!editingId.value) {
    title.value = item.title
    kind.value = item.kind === 'workflow' || item.kind === 'group' ? item.kind : 'single'
  }
  if ((COMMAND_CATEGORIES as readonly string[]).includes(item.category)) {
    category.value = item.category
    customCategory.value = ''
  }
  risk.value = item.risk
  tagList.value = [...item.tags]
  command.value = item.command || ''
  description.value = item.description || ''
  expected.value = item.expected || ''
  expectedImages.value = [...(item.expectedImages || [])]
  expectedOpen.value = false
  notes.value = item.notes || ''
}

async function copyCommand() {
  const text = (kind.value === 'single' || kind.value === 'template'
    ? command.value
    : previewCommand.value).trim()
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    copiedPreview.value = true
    setTimeout(() => { copiedPreview.value = false }, 1600)
  } catch {
    // ignore
  }
}

function scrollToPreview() {
  previewPanel.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

async function saveDraft() {
  const prevPrivate = isPrivate.value
  isPrivate.value = true
  try {
    await publish()
  } finally {
    if (!feedback.value.includes('已')) isPrivate.value = prevPrivate
  }
}

let groupStepSeq = 0

function nextGroupStepId() {
  return `group-step-${Date.now().toString(36)}-${++groupStepSeq}`
}

function addCommandToGroup(id: string) {
  if (!id || steps.value.some(step => step.id === id)) return
  const source = singles.value.find(item => item.id === id)
  steps.value = [...steps.value, {
    id,
    note: '',
    title: source?.title || '',
    command: source?.command || ''
  }]
}

function addBlankCommandToGroup() {
  steps.value = [...steps.value, {
    id: nextGroupStepId(),
    note: '',
    title: '',
    command: ''
  }]
  requestAnimationFrame(() => {
    const rows = document.querySelectorAll('.cmd-group-list .cmd-step-row')
    const last = rows[rows.length - 1] as HTMLElement | undefined
    last?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    last?.querySelector<HTMLInputElement>('input')?.focus()
  })
}

function removeCommandFromGroup(id: string) {
  steps.value = steps.value.filter(step => step.id !== id)
}

function updateGroupStep(id: string, patch: Partial<CommandGroupStep>) {
  steps.value = steps.value.map(step => (step.id === id ? { ...step, ...patch } : step))
}

function cleanExpected(raw?: StepExpectedOutput | null): StepExpectedOutput | undefined {
  if (!raw) return undefined
  const text = raw.text?.trim() || ''
  const images = (raw.images || []).map(item => item.trim()).filter(Boolean).slice(0, MAX_EXPECTED_IMAGES)
  if (!text && !images.length) return undefined
  return {
    ...(text ? { text } : {}),
    ...(images.length ? { images } : {})
  }
}

function ensureGroupExpected(id: string): StepExpectedOutput {
  const step = steps.value.find(item => item.id === id)
  if (step?.expected) return step.expected
  const blank = { text: '', images: [] as string[] }
  updateGroupStep(id, { expected: blank })
  return blank
}

function updateGroupExpected(id: string, patch: Partial<StepExpectedOutput>) {
  const current = ensureGroupExpected(id)
  updateGroupStep(id, {
    expected: {
      text: patch.text !== undefined ? patch.text : current.text || '',
      images: patch.images !== undefined ? patch.images : [...(current.images || [])]
    }
  })
}

function clearGroupExpected(id: string) {
  updateGroupStep(id, { expected: { text: '', images: [] } })
}

function hasExpectedContent(raw?: StepExpectedOutput | null) {
  return Boolean(raw?.text?.trim() || raw?.images?.length)
}

function isGroupExpectedOpen(id: string) {
  return groupExpectedOpen.value[id] === true
}

function openGroupExpected(id: string) {
  ensureGroupExpected(id)
  groupExpectedOpen.value = { ...groupExpectedOpen.value, [id]: true }
}

function collapseGroupExpected(id: string) {
  groupExpectedOpen.value = { ...groupExpectedOpen.value, [id]: false }
}

function expectedSummary(raw?: StepExpectedOutput | null) {
  const text = Boolean(raw?.text?.trim())
  const count = raw?.images?.length || 0
  if (!text && !count) return '+ 添加预期输出'
  const parts = ['已添加预期输出']
  if (text) parts.push('文字')
  if (count) parts.push(`${count} 张图`)
  return `${parts[0]} · ${parts.slice(1).join(' · ')}`
}

function ensureFlowExpected(index: number): StepExpectedOutput {
  const step = workflowSteps.value[index]
  if (step?.expected) return step.expected
  const blank = { text: '', images: [] as string[] }
  updateWorkflowStep(index, { expected: blank })
  return blank
}

function updateFlowExpected(index: number, patch: Partial<StepExpectedOutput>) {
  const current = ensureFlowExpected(index)
  updateWorkflowStep(index, {
    expected: {
      text: patch.text !== undefined ? patch.text : current.text || '',
      images: patch.images !== undefined ? patch.images : [...(current.images || [])]
    }
  })
}

function clearFlowExpected(index: number) {
  updateWorkflowStep(index, { expected: { text: '', images: [] } })
}

function isFlowExpectedOpen(index: number) {
  return flowExpectedOpen.value[index] === true
}

function openFlowExpected(index: number) {
  ensureFlowExpected(index)
  flowExpectedOpen.value = { ...flowExpectedOpen.value, [index]: true }
}

function collapseFlowExpected(index: number) {
  flowExpectedOpen.value = { ...flowExpectedOpen.value, [index]: false }
}

function clearCommandExpected() {
  expected.value = ''
  expectedImages.value = []
}

function openCommandExpected() {
  expectedOpen.value = true
}

function collapseCommandExpected() {
  expectedOpen.value = false
}

function commandExpectedSummary() {
  const text = Boolean(expected.value.trim())
  const count = expectedImages.value.length
  if (!text && !count) return '+ 添加预期输出'
  const parts = ['已添加预期输出']
  if (text) parts.push('文字')
  if (count) parts.push(`${count} 张图`)
  return `${parts[0]} · ${parts.slice(1).join(' · ')}`
}

async function copyStepCommand(id: string, text: string) {
  const value = text.trim()
  if (!value) return
  try {
    await navigator.clipboard.writeText(value)
    copiedStepId.value = id
    clearTimeout(stepCopyTimer)
    stepCopyTimer = setTimeout(() => {
      copiedStepId.value = ''
    }, 1400)
  } catch {
    feedback.value = '无法访问剪贴板，请手动复制。'
  }
}

async function compressImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('仅支持图片文件')
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      throw new Error('无法处理图片')
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    return canvas.toDataURL('image/jpeg', IMAGE_QUALITY)
  } catch {
    // Fallback for rare formats / environments without canvas encode.
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('读取图片失败'))
      reader.readAsDataURL(file)
    })
  }
}

async function readImageFiles(files: FileList | null): Promise<string[]> {
  if (!files?.length) return []
  const list = Array.from(files).slice(0, MAX_EXPECTED_IMAGES)
  return Promise.all(list.map(file => compressImageFile(file)))
}

function estimatePayloadSize(extra: Record<string, unknown>, body: string) {
  return JSON.stringify({ extra, body }).length
}

async function onGroupExpectedImages(id: string, event: Event) {
  const input = event.target as HTMLInputElement
  try {
    const images = await readImageFiles(input.files)
    const current = ensureGroupExpected(id)
    const merged = [...(current.images || []), ...images].slice(0, MAX_EXPECTED_IMAGES)
    updateGroupExpected(id, { images: merged })
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '图片添加失败'
  } finally {
    input.value = ''
  }
}

async function onFlowExpectedImages(index: number, event: Event) {
  const input = event.target as HTMLInputElement
  try {
    const images = await readImageFiles(input.files)
    const current = ensureFlowExpected(index)
    const merged = [...(current.images || []), ...images].slice(0, MAX_EXPECTED_IMAGES)
    updateFlowExpected(index, { images: merged })
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '图片添加失败'
  } finally {
    input.value = ''
  }
}

async function onCommandExpectedImages(event: Event) {
  const input = event.target as HTMLInputElement
  try {
    const images = await readImageFiles(input.files)
    expectedImages.value = [...expectedImages.value, ...images].slice(0, MAX_EXPECTED_IMAGES)
    expectedOpen.value = true
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '图片添加失败'
  } finally {
    input.value = ''
  }
}

function removeCommandExpectedImage(index: number) {
  expectedImages.value = expectedImages.value.filter((_, i) => i !== index)
}

function removeGroupExpectedImage(id: string, index: number) {
  const step = steps.value.find(item => item.id === id)
  if (!step?.expected?.images) return
  updateGroupExpected(id, {
    images: step.expected.images.filter((_, i) => i !== index)
  })
}

function removeFlowExpectedImage(stepIndex: number, imageIndex: number) {
  const step = workflowSteps.value[stepIndex]
  if (!step?.expected?.images) return
  updateFlowExpected(stepIndex, {
    images: step.expected.images.filter((_, i) => i !== imageIndex)
  })
}

function addWorkflowStep() {
  workflowSteps.value = [...workflowSteps.value, { title: '', note: '' }]
  flowKeys.value = [...flowKeys.value, nextFlowKey()]
}

function removeWorkflowStep(index: number) {
  workflowSteps.value = workflowSteps.value.filter((_, i) => i !== index)
  flowKeys.value = flowKeys.value.filter((_, i) => i !== index)
}

function updateWorkflowStep(index: number, patch: Partial<WorkflowStep>) {
  workflowSteps.value = workflowSteps.value.map((step, i) => (i === index ? { ...step, ...patch } : step))
}

function reorderList<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list
  const copy = [...list]
  const [item] = copy.splice(from, 1)
  if (!item) return list
  copy.splice(to, 0, item)
  return copy
}

function removeDragGhost() {
  dragGhost.value?.remove()
  dragGhost.value = null
}

function onStepDragStart(kindKey: 'group' | 'flow', index: number, event: DragEvent) {
  const handle = event.currentTarget as HTMLElement | null
  const row = handle?.closest('.cmd-step-row') as HTMLElement | null
  dragKind.value = kindKey
  dragFrom.value = index
  event.dataTransfer?.setData('text/plain', String(index))
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'

  removeDragGhost()
  if (row && event.dataTransfer) {
    const ghost = row.cloneNode(true) as HTMLElement
    ghost.classList.add('is-drag-ghost')
    ghost.style.width = `${row.offsetWidth}px`
    ghost.style.position = 'fixed'
    ghost.style.top = '-1000px'
    ghost.style.left = '-1000px'
    ghost.style.pointerEvents = 'none'
    ghost.style.zIndex = '9999'
    document.body.appendChild(ghost)
    dragGhost.value = ghost
    const rect = row.getBoundingClientRect()
    const offsetX = Math.min(Math.max(event.clientX - rect.left, 16), rect.width - 16)
    const offsetY = Math.min(Math.max(event.clientY - rect.top, 16), rect.height - 16)
    event.dataTransfer.setDragImage(ghost, offsetX, offsetY)
  }
}

function onStepDragOver(kindKey: 'group' | 'flow', index: number, event: DragEvent) {
  if (dragKind.value !== kindKey || dragFrom.value == null) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  const from = dragFrom.value
  if (from === index) return

  if (kindKey === 'group') {
    steps.value = reorderList(steps.value, from, index)
  } else {
    workflowSteps.value = reorderList(workflowSteps.value, from, index)
    flowKeys.value = reorderList(flowKeys.value, from, index)
  }
  dragFrom.value = index
}

function onStepDrop(kindKey: 'group' | 'flow', _index: number, event: DragEvent) {
  event.preventDefault()
  if (dragKind.value !== kindKey) return
  clearStepDrag()
}

function clearStepDrag() {
  dragKind.value = null
  dragFrom.value = null
  removeDragGhost()
}

function onCommandInput(event: Event) {
  command.value = (event.target as HTMLTextAreaElement).value
}

async function publish() {
  const base = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  if (!base) {
    feedback.value = '尚未配置 API。'
    return
  }
  if (!readOwnerSession()) {
    feedback.value = '请先解锁为管理员。'
    unlockOpen.value = true
    return
  }
  if (!title.value.trim()) {
    feedback.value = '请填写命令名称。'
    return
  }
  if (!resolvedCategory.value) {
    feedback.value = '请填写分类。'
    return
  }
  if ((kind.value === 'single' || kind.value === 'template') && !command.value.trim()) {
    feedback.value = '请填写命令内容。'
    return
  }
  const cleanSteps = steps.value
    .map(step => ({
      id: step.id,
      note: step.note?.trim() || undefined,
      title: step.title?.trim() || undefined,
      command: step.command?.trim() || undefined,
      expected: cleanExpected(step.expected)
    }))
    .filter(step => Boolean(step.title || step.command))
  if (kind.value === 'group' && !cleanSteps.length) {
    feedback.value = '请至少添加一条命令到命令组。'
    return
  }
  const cleanFlow = workflowSteps.value
    .map(step => ({
      title: step.title.trim(),
      note: step.note?.trim() || undefined,
      command: step.command?.trim() || undefined,
      expected: cleanExpected(step.expected)
    }))
    .filter(step => step.title)
  if (kind.value === 'workflow' && !cleanFlow.length) {
    feedback.value = '请至少添加一个流程步骤。'
    return
  }

  busy.value = true
  feedback.value = ''
  try {
    const slug = slugifyCommandTitle(title.value, editingId.value || undefined)
    const tags = [...tagList.value]
    const commandExpectedText = expected.value.trim()
    const commandExpectedImages = expectedImages.value
      .map(item => item.trim())
      .filter(Boolean)
      .slice(0, MAX_EXPECTED_IMAGES)
    const bodyPrefix = kind.value === 'single' || kind.value === 'template'
      ? `\`\`\`bash\n${command.value.trim()}\n\`\`\`\n\n`
      : kind.value === 'group'
        ? `命令组：${title.value.trim()}\n\n`
        : `操作流程：${title.value.trim()}\n\n`
    const body = `${bodyPrefix}${notes.value.trim()}`
    const extra = {
      kind: kind.value,
      command: kind.value === 'single' || kind.value === 'template' ? command.value.trim() : undefined,
      commandIds: kind.value === 'group' ? cleanSteps.map(step => step.id) : undefined,
      steps: kind.value === 'group' ? cleanSteps : undefined,
      workflowSteps: kind.value === 'workflow' ? cleanFlow : undefined,
      duration: kind.value === 'workflow' ? duration.value.trim() : undefined,
      risk: risk.value,
      expected: commandExpectedText,
      expectedImages: commandExpectedImages.length ? commandExpectedImages : undefined,
      notes: notes.value.trim(),
      tags,
      category: resolvedCategory.value,
      description: description.value.trim(),
      updatedAt: new Date().toISOString()
    }
    const payloadChars = estimatePayloadSize(extra, body)
    if (payloadChars > MAX_PAYLOAD_CHARS) {
      feedback.value = '请求体过大，请减少截图数量或改用更小的图片后再试。'
      return
    }
    await apiFetch(base, '/api/posts', {
      method: 'POST',
      owner: true,
      body: JSON.stringify({
        collection: 'commands',
        slug,
        title: title.value.trim(),
        description: description.value.trim() || title.value.trim(),
        category: resolvedCategory.value,
        tags,
        date: new Date().toISOString().slice(0, 10),
        featured: false,
        private: isPrivate.value,
        body,
        extra
      })
    })
    feedback.value = editingId.value ? '已保存。' : '已发布。'
    emit('published')
  } catch (error) {
    const message = error instanceof Error ? error.message : '保存失败'
    feedback.value = /too large|payload|SQLITE_TOOBIG|max.*size|413/i.test(message)
      ? '截图总体积过大，无法保存。请减少图片数量后再试。'
      : message
    refresh()
  } finally {
    busy.value = false
  }
}

async function removeCommand() {
  if (!editingId.value || props.editing?.source !== 'remote') return
  const base = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
  if (!base) {
    feedback.value = '尚未配置 API。'
    return
  }
  if (!readOwnerSession()) {
    feedback.value = '请先解锁为管理员。'
    unlockOpen.value = true
    return
  }
  const label = title.value.trim() || editingId.value
  const ok = window.confirm(`确定删除「${label}」？此操作不可撤销。`)
  if (!ok) return
  busy.value = true
  feedback.value = ''
  try {
    const query = isPrivate.value ? '?private=1' : ''
    await apiFetch(
      base,
      `/api/posts/commands/${encodeURIComponent(editingId.value)}${query}`,
      { method: 'DELETE', owner: true }
    )
    emit('deleted')
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '删除失败'
    refresh()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="cmd-editor" :aria-label="formTitle">
    <div class="cmd-editor-body">
      <div class="cmd-editor-main">
        <nav class="cmd-breadcrumb" aria-label="面包屑">
          <button type="button" class="cmd-back" aria-label="返回" @click="emit('back')">
            <ArrowLeft :size="16" :stroke-width="2" />
          </button>
          <button type="button" class="cmd-linkish" @click="emit('cancel')">命令手册</button>
          <template v-if="editingId">
            <span class="cmd-bc-sep" aria-hidden="true">/</span>
            <button type="button" class="cmd-linkish" @click="emit('openDetail')">{{ detailCrumb }}</button>
          </template>
          <span class="cmd-bc-sep" aria-hidden="true">/</span>
          <span class="cmd-bc-current">{{ formTitle }}</span>
        </nav>

        <header class="cmd-editor-hero">
          <div class="cmd-editor-hero-copy">
            <h1>{{ formTitle }}</h1>
            <p>{{ heroLead }}</p>
          </div>
          <div class="cmd-editor-toolbar">
            <button
              v-if="editingId && editing?.source === 'remote'"
              type="button"
              class="cmd-form-secondary is-danger"
              :disabled="busy"
              @click="removeCommand"
            >
              <Trash2 :size="14" />
              删除
            </button>
            <button type="button" class="cmd-form-secondary" :disabled="busy" @click="saveDraft">
              <FileText :size="14" />
              保存草稿
            </button>
            <button type="button" class="cmd-form-secondary" @click="scrollToPreview">
              <Eye :size="14" />
              预览
            </button>
            <button type="button" class="cmd-form-primary" :disabled="busy" @click="publish">
              <Save :size="14" />
              {{ busy ? '保存中…' : '保存' }}
            </button>
          </div>
        </header>

        <section class="cmd-editor-card">
          <h2 class="cmd-editor-card-title">
            <FileText :size="16" />
            基本信息
          </h2>

          <label class="cmd-field">
            <span class="is-required">命令名称</span>
            <input v-model="title" maxlength="120" placeholder="例如：查看 GPU 拓扑结构">
          </label>

          <div class="cmd-field">
            <span>命令类型</span>
            <div class="cmd-form-kinds" role="tablist" aria-label="内容类型">
              <button
                v-for="key in CREATE_KINDS"
                :key="key"
                type="button"
                role="tab"
                :aria-selected="kind === key"
                :disabled="Boolean(editingId) && kind !== key"
                @click="kind = key"
              >
                <component :is="kindIcon(key)" :size="15" :stroke-width="2" />
                {{ KIND_LABELS[key] }}
              </button>
            </div>
          </div>

          <div class="cmd-field-row">
            <label class="cmd-field">
              <span class="is-required">所属分类</span>
              <select v-model="category" @change="customCategory = ''">
                <option v-for="item in COMMAND_CATEGORIES" :key="item" :value="item">{{ item }}</option>
              </select>
            </label>
            <label class="cmd-field">
              <span class="is-required">风险等级</span>
              <div class="cmd-risk-select" :data-risk="risk">
                <span class="cmd-risk-dot" aria-hidden="true" />
                <select v-model="risk">
                  <option v-for="(label, key) in RISK_LABELS" :key="key" :value="key">{{ label }}</option>
                </select>
              </div>
            </label>
          </div>

          <div class="cmd-field">
            <span>标签</span>
            <div class="cmd-tag-input" @click="tagField?.focus()">
              <span v-for="tag in tagList" :key="tag" class="cmd-tag-chip">
                {{ tag }}
                <button type="button" aria-label="移除标签" @click.stop="removeTag(tag)">
                  <X :size="12" />
                </button>
              </span>
              <input
                ref="tagField"
                v-model="tagInput"
                type="text"
                placeholder="输入标签，按回车添加"
                @keydown="onTagKeydown"
              >
            </div>
          </div>
        </section>

        <section class="cmd-editor-card">
          <div class="cmd-editor-card-head">
            <h2 class="cmd-editor-card-title">
              <Terminal :size="16" />
              命令内容
            </h2>
            <div v-if="kind === 'single'" class="cmd-code-tools">
              <span class="cmd-code-lang">Bash</span>
              <button
                type="button"
                class="cmd-wb-icon-btn"
                :aria-label="copiedPreview ? '已复制' : '复制'"
                @click="copyCommand"
              >
                <Copy :size="14" />
              </button>
            </div>
          </div>

          <div v-if="kind === 'single'" class="cmd-code-panel">
            <div class="cmd-code-shell">
              <div class="cmd-code-gutter" aria-hidden="true">
                <span v-for="(_, index) in commandLines" :key="index">{{ index + 1 }}</span>
              </div>
              <textarea
                ref="commandArea"
                :value="command"
                rows="3"
                spellcheck="false"
                class="cmd-code-area"
                placeholder="nvidia-smi topo -m"
                @input="onCommandInput"
              />
            </div>
            <p class="cmd-form-hint">填写可直接在终端执行的命令；多行命令按执行顺序换行即可。</p>
          </div>

          <div v-else-if="kind === 'group'" class="cmd-field">
            <ul
              v-if="selectedSteps.length"
              class="cmd-group-list"
              :class="{ 'is-sorting': dragKind === 'group' }"
              @dragover.prevent
            >
              <li
                v-for="(item, index) in selectedSteps"
                :key="item.id"
                class="cmd-step-row"
                :class="{ 'is-dragging': dragKind === 'group' && dragFrom === index }"
                @dragover="onStepDragOver('group', index, $event)"
                @drop="onStepDrop('group', index, $event)"
                @dragend="clearStepDrag"
              >
                <div class="cmd-step-rail">
                  <span
                    class="cmd-step-handle"
                    role="button"
                    tabindex="0"
                    draggable="true"
                    aria-label="拖动排序"
                    @dragstart="onStepDragStart('group', index, $event)"
                  >
                    <GripVertical :size="15" />
                  </span>
                  <span class="cmd-step-index" aria-hidden="true">{{ index + 1 }}</span>
                </div>
                <div class="cmd-group-main">
                  <div class="cmd-step-top">
                    <label class="cmd-step-field is-title">
                      <span class="is-required">标题</span>
                      <input
                        :value="item.title"
                        type="text"
                        placeholder="步骤标题"
                        @input="updateGroupStep(item.id, { title: ($event.target as HTMLInputElement).value })"
                      >
                    </label>
                    <button type="button" class="cmd-step-remove" aria-label="移除" @click="removeCommandFromGroup(item.id)">
                      <X :size="14" />
                    </button>
                  </div>
                  <label class="cmd-step-field is-note">
                    <span>说明</span>
                    <input
                      :value="item.stepNote"
                      type="text"
                      placeholder="这一步在检查什么？（可选）"
                      @input="updateGroupStep(item.id, { note: ($event.target as HTMLInputElement).value })"
                    >
                  </label>
                  <label class="cmd-step-field is-command">
                    <span class="is-required">命令</span>
                    <div class="cmd-step-code">
                      <textarea
                        :value="item.command"
                        rows="1"
                        class="is-code"
                        placeholder="例如：lspci -nn"
                        @input="updateGroupStep(item.id, { command: ($event.target as HTMLTextAreaElement).value })"
                      />
                      <button
                        type="button"
                        class="cmd-step-copy"
                        :aria-label="copiedStepId === item.id ? '已复制' : '复制命令'"
                        @click="copyStepCommand(item.id, item.command)"
                      >
                        <Copy :size="14" />
                      </button>
                    </div>
                  </label>
                  <button
                    v-if="!isGroupExpectedOpen(item.id)"
                    type="button"
                    class="cmd-expected-collapsed"
                    @click="openGroupExpected(item.id)"
                  >
                    {{ expectedSummary(item.expected) }}
                  </button>
                  <section v-else class="cmd-expected-box" aria-label="预期输出">
                    <header class="cmd-expected-box-head">
                      <div>
                        <strong>预期输出（示例）</strong>
                      </div>
                      <div class="cmd-expected-box-actions">
                        <label class="cmd-expected-action">
                          <ImagePlus :size="14" />
                          添加图片
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            hidden
                            :disabled="(item.expected.images?.length || 0) >= MAX_EXPECTED_IMAGES"
                            @change="onGroupExpectedImages(item.id, $event)"
                          >
                        </label>
                        <button type="button" class="cmd-expected-action is-ghost" @click="clearGroupExpected(item.id)">
                          清空
                        </button>
                        <button type="button" class="cmd-expected-action is-ghost" @click="collapseGroupExpected(item.id)">
                          收起
                        </button>
                      </div>
                    </header>
                    <textarea
                      :value="item.expected.text || ''"
                      rows="3"
                      class="cmd-expected-text"
                      placeholder="请输入预期输出的文本描述或示例，如命令的关键输出结果、正常返回内容等..."
                      @input="updateGroupExpected(item.id, { text: ($event.target as HTMLTextAreaElement).value })"
                    />
                    <div class="cmd-expected-shots">
                      <div class="cmd-expected-shots-head">
                        截图示例（{{ item.expected.images?.length || 0 }}/{{ MAX_EXPECTED_IMAGES }}）
                      </div>
                      <div class="cmd-expected-shots-row">
                        <figure
                          v-for="(src, imgIndex) in item.expected.images || []"
                          :key="`${item.id}-thumb-${imgIndex}`"
                          class="cmd-expected-shot"
                        >
                          <img :src="src" alt="预期输出预览">
                          <button type="button" aria-label="移除图片" @click="removeGroupExpectedImage(item.id, imgIndex)">
                            <X :size="12" />
                          </button>
                        </figure>
                        <label
                          v-if="(item.expected.images?.length || 0) < MAX_EXPECTED_IMAGES"
                          class="cmd-expected-shot-add"
                        >
                          <ImagePlus :size="18" />
                          <span>添加截图</span>
                          <input type="file" accept="image/*" multiple hidden @change="onGroupExpectedImages(item.id, $event)">
                        </label>
                      </div>
                    </div>
                  </section>
                </div>
              </li>
            </ul>
            <div class="cmd-group-actions-row">
              <button type="button" class="cmd-group-add" @click="addBlankCommandToGroup">
                <Plus :size="15" />
                添加命令
              </button>
              <div class="cmd-group-pick">
                <select @change="addCommandToGroup(($event.target as HTMLSelectElement).value); ($event.target as HTMLSelectElement).value = ''">
                  <option value="">添加已有命令…</option>
                  <option
                    v-for="item in singles.filter(entry => !steps.some(step => step.id === entry.id))"
                    :key="item.id"
                    :value="item.id"
                  >{{ item.title }}</option>
                </select>
              </div>
            </div>
            <p v-if="!selectedSteps.length" class="cmd-form-hint">可添加新命令，或从已有命令中挑选后排序编辑。</p>
          </div>

          <div v-else class="cmd-field">
            <label class="cmd-field" style="margin-bottom: 8px">
              <span>预计耗时</span>
              <input v-model="duration" maxlength="40" placeholder="例如：15-30 分钟">
            </label>
            <ul
              v-if="workflowSteps.length"
              class="cmd-flow-steps"
              :class="{ 'is-sorting': dragKind === 'flow' }"
              @dragover.prevent
            >
              <li
                v-for="(step, index) in workflowSteps"
                :key="flowKeys[index] || index"
                class="cmd-step-row"
                :class="{ 'is-dragging': dragKind === 'flow' && dragFrom === index }"
                @dragover="onStepDragOver('flow', index, $event)"
                @drop="onStepDrop('flow', index, $event)"
                @dragend="clearStepDrag"
              >
                <div class="cmd-step-rail">
                  <span
                    class="cmd-step-handle"
                    role="button"
                    tabindex="0"
                    draggable="true"
                    aria-label="拖动排序"
                    @dragstart="onStepDragStart('flow', index, $event)"
                  >
                    <GripVertical :size="15" />
                  </span>
                  <span class="cmd-step-index" aria-hidden="true">{{ index + 1 }}</span>
                </div>
                <div class="cmd-group-main">
                  <div class="cmd-step-top">
                    <label class="cmd-step-field is-title">
                      <span class="is-required">标题</span>
                      <input
                        :value="step.title"
                        type="text"
                        placeholder="步骤名称，如：环境检查"
                        @input="updateWorkflowStep(index, { title: ($event.target as HTMLInputElement).value })"
                      >
                    </label>
                    <button type="button" class="cmd-step-remove" aria-label="移除" @click="removeWorkflowStep(index)">
                      <X :size="14" />
                    </button>
                  </div>
                  <label class="cmd-step-field is-note">
                    <span>说明</span>
                    <input
                      :value="step.note || ''"
                      type="text"
                      placeholder="步骤说明（可选）"
                      @input="updateWorkflowStep(index, { note: ($event.target as HTMLInputElement).value })"
                    >
                  </label>
                  <label class="cmd-step-field is-command">
                    <span>命令</span>
                    <div class="cmd-step-code">
                      <textarea
                        :value="step.command || ''"
                        rows="1"
                        class="is-code"
                        placeholder="可选命令"
                        @input="updateWorkflowStep(index, { command: ($event.target as HTMLTextAreaElement).value })"
                      />
                      <button
                        type="button"
                        class="cmd-step-copy"
                        :aria-label="copiedStepId === `flow-${index}` ? '已复制' : '复制命令'"
                        @click="copyStepCommand(`flow-${index}`, step.command || '')"
                      >
                        <Copy :size="14" />
                      </button>
                    </div>
                  </label>
                  <button
                    v-if="!isFlowExpectedOpen(index)"
                    type="button"
                    class="cmd-expected-collapsed"
                    @click="openFlowExpected(index)"
                  >
                    {{ expectedSummary(step.expected) }}
                  </button>
                  <section v-else class="cmd-expected-box" aria-label="预期输出">
                    <header class="cmd-expected-box-head">
                      <div>
                        <strong>预期输出（示例）</strong>
                      </div>
                      <div class="cmd-expected-box-actions">
                        <label class="cmd-expected-action">
                          <ImagePlus :size="14" />
                          添加图片
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            hidden
                            :disabled="(step.expected?.images?.length || 0) >= MAX_EXPECTED_IMAGES"
                            @change="onFlowExpectedImages(index, $event)"
                          >
                        </label>
                        <button type="button" class="cmd-expected-action is-ghost" @click="clearFlowExpected(index)">
                          清空
                        </button>
                        <button type="button" class="cmd-expected-action is-ghost" @click="collapseFlowExpected(index)">
                          收起
                        </button>
                      </div>
                    </header>
                    <textarea
                      :value="step.expected?.text || ''"
                      rows="3"
                      class="cmd-expected-text"
                      placeholder="请输入预期输出的文本描述或示例，如命令的关键输出结果、正常返回内容等..."
                      @input="updateFlowExpected(index, { text: ($event.target as HTMLTextAreaElement).value })"
                    />
                    <div class="cmd-expected-shots">
                      <div class="cmd-expected-shots-head">
                        截图示例（{{ step.expected?.images?.length || 0 }}/{{ MAX_EXPECTED_IMAGES }}）
                      </div>
                      <div class="cmd-expected-shots-row">
                        <figure
                          v-for="(src, imgIndex) in step.expected?.images || []"
                          :key="`${flowKeys[index]}-thumb-${imgIndex}`"
                          class="cmd-expected-shot"
                        >
                          <img :src="src" alt="预期输出预览">
                          <button type="button" aria-label="移除图片" @click="removeFlowExpectedImage(index, imgIndex)">
                            <X :size="12" />
                          </button>
                        </figure>
                        <label
                          v-if="(step.expected?.images?.length || 0) < MAX_EXPECTED_IMAGES"
                          class="cmd-expected-shot-add"
                        >
                          <ImagePlus :size="18" />
                          <span>添加截图</span>
                          <input type="file" accept="image/*" multiple hidden @change="onFlowExpectedImages(index, $event)">
                        </label>
                      </div>
                    </div>
                  </section>
                </div>
              </li>
            </ul>
            <button type="button" class="cmd-group-add" @click="addWorkflowStep">
              <Plus :size="15" />
              添加步骤
            </button>
            <p v-if="!workflowSteps.length" class="cmd-form-hint">按执行顺序添加流程步骤。</p>
          </div>
        </section>

        <section class="cmd-editor-card">
          <h2 class="cmd-editor-card-title">
            <List :size="16" />
            详细说明
          </h2>
          <label class="cmd-field">
            <span class="is-required">用途说明</span>
            <textarea v-model="description" rows="3" placeholder="这个命令用于什么场景？核心价值是什么？" />
          </label>
          <template v-if="kind === 'single'">
            <button
              v-if="!expectedOpen"
              type="button"
              class="cmd-expected-collapsed"
              @click="openCommandExpected"
            >
              {{ commandExpectedSummary() }}
            </button>
            <section v-else class="cmd-expected-box" aria-label="预期输出">
              <header class="cmd-expected-box-head">
                <div>
                      <strong>预期输出（示例）</strong>
                </div>
                <div class="cmd-expected-box-actions">
                  <label class="cmd-expected-action">
                    <ImagePlus :size="14" />
                    添加图片
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      hidden
                      :disabled="expectedImages.length >= MAX_EXPECTED_IMAGES"
                      @change="onCommandExpectedImages"
                    >
                  </label>
                  <button type="button" class="cmd-expected-action is-ghost" @click="clearCommandExpected">
                    清空
                  </button>
                  <button type="button" class="cmd-expected-action is-ghost" @click="collapseCommandExpected">
                    收起
                  </button>
                </div>
              </header>
              <textarea
                v-model="expected"
                rows="3"
                class="cmd-expected-text"
                placeholder="请输入预期输出的文本描述或示例，如命令的关键输出结果、正常返回内容等..."
              />
              <div class="cmd-expected-shots">
                <div class="cmd-expected-shots-head">
                  截图示例（{{ expectedImages.length }}/{{ MAX_EXPECTED_IMAGES }}）
                </div>
                <div class="cmd-expected-shots-row">
                  <figure
                    v-for="(src, imgIndex) in expectedImages"
                    :key="`cmd-exp-${imgIndex}`"
                    class="cmd-expected-shot"
                  >
                    <img :src="src" alt="预期输出预览">
                    <button type="button" aria-label="移除图片" @click="removeCommandExpectedImage(imgIndex)">
                      <X :size="12" />
                    </button>
                  </figure>
                  <label
                    v-if="expectedImages.length < MAX_EXPECTED_IMAGES"
                    class="cmd-expected-shot-add"
                  >
                    <ImagePlus :size="18" />
                    <span>添加截图</span>
                    <input type="file" accept="image/*" multiple hidden @change="onCommandExpectedImages">
                  </label>
                </div>
              </div>
            </section>
          </template>
          <label class="cmd-field">
            <span>注意事项</span>
            <textarea v-model="notes" rows="3" placeholder="有哪些限制条件或环境要求？" />
          </label>

          <label class="cmd-check">
            <input v-model="isPrivate" type="checkbox">
            不公开（仅管理员可见）
          </label>
          <p v-if="feedback" class="cmd-form-feedback" role="status">{{ feedback }}</p>
        </section>
      </div>

      <aside class="cmd-editor-side">
        <section class="cmd-editor-side-card">
          <h3 class="cmd-editor-card-title">
            <Layers :size="15" />
            快捷模板
          </h3>
          <select :value="templateId" @change="applyTemplate(($event.target as HTMLSelectElement).value)">
            <option value="">选择已有模板快速填充</option>
            <option v-for="item in templates" :key="item.id" :value="item.id">{{ item.title }}</option>
          </select>
        </section>

        <section ref="previewPanel" class="cmd-editor-side-card cmd-editor-preview">
          <h3 class="cmd-editor-card-title">
            <Eye :size="15" />
            命令预览
          </h3>
          <div class="cmd-editor-preview-body">
            <strong>{{ title.trim() || '未命名命令' }}</strong>
            <div class="cmd-editor-preview-meta">
              <span>{{ resolvedCategory || '未选分类' }}</span>
              <span class="cmd-wb-risk" :class="`is-${risk}`">{{ RISK_LABELS[risk] }}</span>
            </div>
            <div v-if="tagList.length" class="cmd-editor-preview-tags">
              <span v-for="tag in tagList" :key="tag" class="cmd-chip">{{ tag }}</span>
            </div>

            <div v-if="kind === 'single'" class="cmd-editor-preview-code">
              <code>{{ previewLine }}</code>
              <button type="button" class="cmd-wb-icon-btn" aria-label="复制预览" @click="copyCommand">
                <Copy :size="14" />
              </button>
            </div>

            <ol v-else-if="kind === 'group'" class="cmd-preview-steps">
              <li v-for="(step, index) in previewGroupSteps" :key="step.id">
                <em>{{ index + 1 }}</em>
                <code>{{ step.command || step.title }}</code>
              </li>
              <li v-if="!previewGroupSteps.length" class="is-empty">
                <span>添加命令后在此预览</span>
              </li>
            </ol>

            <ol v-else class="cmd-preview-steps is-flow">
              <li v-for="(step, index) in previewFlowSteps" :key="`${index}-${step.title}`">
                <em>{{ index + 1 }}</em>
                <span>{{ step.title }}</span>
              </li>
              <li v-if="!previewFlowSteps.length" class="is-empty">
                <span>添加步骤后在此预览</span>
              </li>
            </ol>
          </div>
        </section>

        <section class="cmd-editor-side-card is-tip">
          <h3 class="cmd-editor-card-title">
            <Info :size="15" />
            发布说明
          </h3>
          <ul class="cmd-editor-tips">
            <li>保存后可在命令手册中直接查看与检索。</li>
            <li>支持一键复制、收藏，并可关联到故障案例。</li>
            <li>建议补全用途与预期输出，便于团队复用。</li>
          </ul>
        </section>
      </aside>
    </div>

    <UnlockModal v-model:open="unlockOpen" @unlocked="refresh" @locked="refresh" />
  </div>
</template>
