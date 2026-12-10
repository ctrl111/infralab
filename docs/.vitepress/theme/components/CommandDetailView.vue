<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Layers,
  List,
  EyeOff,
  MoreHorizontal,
  Star,
  Terminal,
  Trash2,
  Workflow,
  FileCode2,
  AlertTriangle
} from '@lucide/vue'
import {
  KIND_LABELS,
  RISK_LABELS,
  formatUpdatedAt,
  getWorkflowSteps,
  notesToList,
  relatedCommands,
  resolveGroupCommands,
  type CommandKind,
  type CommandPrefs,
  type CommandRecord,
  type StepExpectedOutput
} from '../data/command-manual'
import ExpectedImageGallery from './ExpectedImageGallery.vue'

const props = defineProps<{
  item: CommandRecord
  catalog: CommandRecord[]
  prefs: CommandPrefs
  copiedId: string
  canManage?: boolean
}>()

const emit = defineEmits<{
  back: []
  favorite: [item: CommandRecord]
  copy: [item: CommandRecord]
  copyStep: [id: string, text: string]
  edit: [item: CommandRecord]
  export: [item: CommandRecord]
  delete: [item: CommandRecord]
  openItem: [item: CommandRecord]
}>()

const relatedTab = ref<'single' | 'workflow' | 'group'>('single')
const outputOpen = ref<Record<string, boolean>>({})

watch(
  () => props.item.id,
  () => {
    relatedTab.value = 'single'
    outputOpen.value = {}
  }
)

const isBundle = computed(() => props.item.kind === 'group' || props.item.kind === 'workflow')

const groupSteps = computed(() =>
  props.item.kind === 'group' ? resolveGroupCommands(props.item, props.catalog) : []
)

const flowSteps = computed(() =>
  props.item.kind === 'workflow' ? getWorkflowSteps(props.item) : []
)

const stepCount = computed(() =>
  props.item.kind === 'group' ? groupSteps.value.length : flowSteps.value.length
)

const noteItems = computed(() => notesToList(props.item.notes))

const relatedSingles = computed(() => relatedCommands(props.item, props.catalog, undefined, 6))
const relatedGroups = computed(() => relatedCommands(props.item, props.catalog, 'group', 6))
const relatedFlows = computed(() => relatedCommands(props.item, props.catalog, 'workflow', 6))

const relatedActive = computed(() => {
  if (relatedTab.value === 'group') return relatedGroups.value
  if (relatedTab.value === 'workflow') return relatedFlows.value
  return relatedSingles.value
})

const breadcrumbTail = computed(() => {
  if (props.item.kind === 'group') return '命令组详情'
  if (props.item.kind === 'workflow') return '操作流程详情'
  return '命令详情'
})

const copyLabel = computed(() => {
  if (props.copiedId === props.item.id) return '已复制'
  if (props.item.kind === 'group') return '复制整组'
  if (props.item.kind === 'workflow') return '复制步骤'
  return '复制命令'
})

const listHeading = computed(() => {
  if (props.item.kind === 'group') return `命令列表 (${groupSteps.value.length})`
  if (props.item.kind === 'workflow') return `步骤列表 (${flowSteps.value.length})`
  return '命令内容'
})

const outputKeys = computed(() => {
  if (props.item.kind === 'group') {
    return groupSteps.value
      .map((step, index) => ({ key: `g-${step.id}-${index}`, has: hasExpected(step.stepExpected, step.expected, step.expectedImages) }))
      .filter(entry => entry.has)
      .map(entry => entry.key)
  }
  return flowSteps.value
    .map((step, index) => ({ key: `f-${index}`, has: hasExpected(step.expected) }))
    .filter(entry => entry.has)
    .map(entry => entry.key)
})

const allOutputsOpen = computed(() =>
  outputKeys.value.length > 0 && outputKeys.value.every(key => outputOpen.value[key])
)

function kindIcon(kind: CommandKind) {
  if (kind === 'group') return Layers
  if (kind === 'workflow') return Workflow
  if (kind === 'template') return FileCode2
  return Terminal
}

function plainCommand(command: string) {
  return command.trim().replace(/^\$\s*/, '')
}

function stepIndexLabel(index: number) {
  return String(index + 1).padStart(2, '0')
}

function hasExpected(
  primary?: StepExpectedOutput,
  fallbackText?: string,
  fallbackImages?: string[]
) {
  return Boolean(
    primary?.text?.trim()
    || primary?.images?.length
    || fallbackText?.trim()
    || fallbackImages?.length
  )
}

function isOutputOpen(key: string) {
  return Boolean(outputOpen.value[key])
}

function toggleOutput(key: string) {
  outputOpen.value = { ...outputOpen.value, [key]: !outputOpen.value[key] }
}

function toggleAllOutputs() {
  const next = !allOutputsOpen.value
  const map: Record<string, boolean> = { ...outputOpen.value }
  for (const key of outputKeys.value) map[key] = next
  outputOpen.value = map
}

function copyStepCommand(stepId: string, command: string) {
  emit('copyStep', stepId, command)
}

function stepCopied(stepId: string) {
  return props.copiedId === stepId
}
</script>

<template>
  <div class="cmd-detail" :data-kind="item.kind">
    <div class="cmd-detail-main">
      <nav class="cmd-breadcrumb" aria-label="面包屑">
        <button type="button" class="cmd-back" @click="emit('back')" aria-label="返回">
          <ArrowLeft :size="16" :stroke-width="2" />
        </button>
        <button type="button" class="cmd-linkish" @click="emit('back')">命令手册</button>
        <span aria-hidden="true">/</span>
        <span>{{ breadcrumbTail }}</span>
      </nav>

      <header class="cmd-detail-hero">
        <div class="cmd-detail-hero-row">
          <div class="cmd-detail-hero-copy">
            <div class="cmd-detail-title-row">
              <h1>{{ item.title }}</h1>
              <span class="cmd-kind-pill" :data-kind="item.kind">{{ KIND_LABELS[item.kind] }}</span>
            </div>
            <div class="cmd-detail-meta">
              <span>{{ item.category }}</span>
              <span
                v-if="item.private"
                class="cmd-wb-private"
                title="不公开"
                aria-label="不公开"
              >
                <EyeOff :size="12" :stroke-width="2" aria-hidden="true" />
              </span>
              <span v-if="isBundle" class="cmd-detail-meta-sep" aria-hidden="true">·</span>
              <span v-if="isBundle">
                {{ stepCount }} {{ item.kind === 'group' ? '条命令' : '个步骤' }}
              </span>
              <template v-if="!isBundle">
                <span class="cmd-detail-meta-sep" aria-hidden="true">·</span>
                <span class="cmd-wb-risk" :class="`is-${item.risk}`">{{ RISK_LABELS[item.risk] }}</span>
              </template>
            </div>
            <p v-if="item.description" class="cmd-detail-desc">{{ item.description }}</p>
            <div v-if="item.tags.length" class="cmd-detail-tags">
              <span v-for="tag in item.tags" :key="tag" class="cmd-chip">{{ tag }}</span>
            </div>
          </div>

          <div class="cmd-detail-actions">
            <button
              type="button"
              class="cmd-wb-icon-btn"
              :class="{ on: prefs.favorites.includes(item.id) }"
              :aria-label="prefs.favorites.includes(item.id) ? '取消收藏' : '收藏'"
              @click="emit('favorite', item)"
            >
              <Star
                :size="16"
                :stroke-width="1.9"
                :fill="prefs.favorites.includes(item.id) ? 'currentColor' : 'none'"
              />
            </button>
            <button type="button" class="cmd-detail-copy-btn" @click="emit('copy', item)">
              <Copy :size="14" :stroke-width="2" />
              {{ copyLabel }}
            </button>
            <button
              type="button"
              class="cmd-detail-copy-btn is-ghost"
              aria-label="导出 JSON"
              @click="emit('export', item)"
            >
              <Download :size="14" :stroke-width="2" />
              导出
            </button>
            <button
              v-if="canManage && item.source === 'remote'"
              type="button"
              class="cmd-detail-copy-btn is-ghost is-danger"
              aria-label="删除"
              @click="emit('delete', item)"
            >
              <Trash2 :size="14" :stroke-width="2" />
              删除
            </button>
            <button
              v-if="canManage"
              type="button"
              class="cmd-wb-icon-btn"
              aria-label="编辑"
              @click="emit('edit', item)"
            >
              <MoreHorizontal :size="16" />
            </button>
          </div>
        </div>
      </header>

      <!-- Single / template -->
      <template v-if="!isBundle">
        <section class="cmd-detail-block">
          <div class="cmd-detail-block-head">
            <List :size="15" :stroke-width="2" aria-hidden="true" />
            <h2>{{ listHeading }}</h2>
          </div>
          <article class="cmd-step-card is-solo">
            <div v-if="item.command" class="cmd-group-cmd">
              <code>{{ plainCommand(item.command) }}</code>
              <button type="button" class="cmd-cmd-copy" @click="emit('copy', item)">
                <Copy :size="13" />
                {{ copiedId === item.id ? '已复制' : '复制' }}
              </button>
            </div>
            <div
              v-if="item.expected || item.expectedImages?.length"
              class="cmd-step-output"
              :class="{ open: isOutputOpen('solo') }"
            >
              <button type="button" class="cmd-step-output-toggle" @click="toggleOutput('solo')">
                <span>
                  <Terminal :size="13" />
                  输出示例
                </span>
                <ChevronDown :size="14" />
              </button>
              <div v-if="isOutputOpen('solo')" class="cmd-step-output-body">
                <pre v-if="item.expected" class="cmd-output-pre">{{ item.expected }}</pre>
                <ExpectedImageGallery
                  v-if="item.expectedImages?.length"
                  :images="item.expectedImages"
                  alt="预期输出示例"
                />
              </div>
            </div>
          </article>
        </section>
      </template>

      <!-- Group / workflow -->
      <template v-else>
        <section class="cmd-detail-block">
          <div class="cmd-detail-block-head">
            <div class="cmd-detail-block-title">
              <List :size="15" :stroke-width="2" aria-hidden="true" />
              <h2>{{ listHeading }}</h2>
            </div>
            <button
              v-if="outputKeys.length"
              type="button"
              class="cmd-detail-expand-all"
              @click="toggleAllOutputs"
            >
              {{ allOutputsOpen ? '全部收起' : '全部展开' }}
            </button>
          </div>

          <div class="cmd-group-steps">
            <article
              v-for="(step, index) in groupSteps"
              :key="step.id"
              class="cmd-step-card"
            >
              <span class="cmd-group-num" aria-hidden="true">{{ stepIndexLabel(index) }}</span>
              <div class="cmd-step-card-body">
                <header class="cmd-step-card-head">
                  <h3>{{ step.title }}</h3>
                  <span v-if="step.category" class="cmd-step-cat">{{ step.category }}</span>
                </header>

                <p v-if="step.stepNote || step.description" class="cmd-step-desc">
                  {{ step.stepNote || step.description }}
                </p>

                <div v-if="step.command" class="cmd-group-cmd">
                  <code>{{ plainCommand(step.command) }}</code>
                  <button
                    type="button"
                    class="cmd-cmd-copy"
                    @click="copyStepCommand(step.id, step.command || '')"
                  >
                    <Copy :size="13" />
                    {{ stepCopied(step.id) ? '已复制' : '复制' }}
                  </button>
                </div>

                <div
                  v-if="hasExpected(step.stepExpected, step.expected, step.expectedImages)"
                  class="cmd-step-output"
                  :class="{ open: isOutputOpen(`g-${step.id}-${index}`) }"
                >
                  <button
                    type="button"
                    class="cmd-step-output-toggle"
                    @click="toggleOutput(`g-${step.id}-${index}`)"
                  >
                    <span>
                      <Terminal :size="13" />
                      输出示例
                    </span>
                    <ChevronDown :size="14" />
                  </button>
                  <div v-if="isOutputOpen(`g-${step.id}-${index}`)" class="cmd-step-output-body">
                    <pre
                      v-if="step.stepExpected?.text || step.expected"
                      class="cmd-output-pre"
                    >{{ step.stepExpected?.text || step.expected }}</pre>
                    <ExpectedImageGallery
                      v-if="(step.stepExpected?.images || step.expectedImages)?.length"
                      :images="step.stepExpected?.images || step.expectedImages || []"
                      alt="预期输出示例"
                    />
                  </div>
                </div>
              </div>
            </article>

            <article
              v-for="(step, index) in flowSteps"
              :key="`${item.id}-f-${index}`"
              class="cmd-step-card"
            >
              <span class="cmd-group-num" aria-hidden="true">{{ stepIndexLabel(index) }}</span>
              <div class="cmd-step-card-body">
                <header class="cmd-step-card-head">
                  <h3>{{ step.title }}</h3>
                  <span v-if="item.category" class="cmd-step-cat">{{ item.category }}</span>
                </header>

                <p v-if="step.note" class="cmd-step-desc">{{ step.note }}</p>

                <div v-if="step.command" class="cmd-group-cmd">
                  <code>{{ plainCommand(step.command) }}</code>
                  <button
                    type="button"
                    class="cmd-cmd-copy"
                    @click="copyStepCommand(`${item.id}-${index}`, step.command || '')"
                  >
                    <Copy :size="13" />
                    {{ stepCopied(`${item.id}-${index}`) ? '已复制' : '复制' }}
                  </button>
                </div>

                <div
                  v-if="hasExpected(step.expected)"
                  class="cmd-step-output"
                  :class="{ open: isOutputOpen(`f-${index}`) }"
                >
                  <button
                    type="button"
                    class="cmd-step-output-toggle"
                    @click="toggleOutput(`f-${index}`)"
                  >
                    <span>
                      <Terminal :size="13" />
                      输出示例
                    </span>
                    <ChevronDown :size="14" />
                  </button>
                  <div v-if="isOutputOpen(`f-${index}`)" class="cmd-step-output-body">
                    <pre v-if="step.expected?.text" class="cmd-output-pre">{{ step.expected.text }}</pre>
                    <ExpectedImageGallery
                      v-if="step.expected?.images?.length"
                      :images="step.expected.images"
                      alt="预期输出示例"
                    />
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        <section v-if="noteItems.length" class="cmd-detail-callout" aria-label="注意事项">
          <div class="cmd-detail-callout-head">
            <AlertTriangle :size="15" :stroke-width="2" aria-hidden="true" />
            <h2>注意事项</h2>
          </div>
          <ul class="cmd-note-list">
            <li v-for="(note, index) in noteItems" :key="index">{{ note }}</li>
          </ul>
        </section>
      </template>
    </div>

    <aside class="cmd-detail-side">
      <section class="cmd-side-card">
        <h3>{{ isBundle ? '组信息' : '基本信息' }}</h3>
        <dl class="cmd-kv">
          <div>
            <dt>类型</dt>
            <dd>{{ KIND_LABELS[item.kind] }}</dd>
          </div>
          <div>
            <dt>分类</dt>
            <dd>{{ item.category }}</dd>
          </div>
          <div>
            <dt>风险等级</dt>
            <dd><span class="cmd-wb-risk" :class="`is-${item.risk}`">{{ RISK_LABELS[item.risk] }}</span></dd>
          </div>
          <div v-if="isBundle">
            <dt>命令总数</dt>
            <dd>{{ stepCount }}</dd>
          </div>
          <div>
            <dt>创建时间</dt>
            <dd>{{ formatUpdatedAt({ ...item, updatedAt: item.createdAt }) }}</dd>
          </div>
          <div>
            <dt>更新时间</dt>
            <dd>{{ formatUpdatedAt(item) }}</dd>
          </div>
        </dl>
      </section>

      <section v-if="item.tags.length" class="cmd-side-card">
        <h3>标签</h3>
        <div class="cmd-side-tags">
          <span v-for="tag in item.tags" :key="tag" class="cmd-side-tag">{{ tag }}</span>
        </div>
      </section>

      <section class="cmd-side-card">
        <h3>关联内容</h3>
        <div class="cmd-detail-tabs is-compact" role="tablist">
          <button type="button" role="tab" :aria-selected="relatedTab === 'single'" @click="relatedTab = 'single'">相关命令</button>
          <button type="button" role="tab" :aria-selected="relatedTab === 'workflow'" @click="relatedTab = 'workflow'">操作流程</button>
          <button type="button" role="tab" :aria-selected="relatedTab === 'group'" @click="relatedTab = 'group'">命令组</button>
        </div>
        <div class="cmd-related-list">
          <button
            v-for="entry in relatedActive"
            :key="entry.id"
            type="button"
            class="cmd-related-item"
            @click="emit('openItem', entry)"
          >
            <span class="cmd-detail-icon is-sm" :data-kind="entry.kind">
              <component :is="kindIcon(entry.kind)" :size="14" />
            </span>
            <span class="cmd-related-copy">
              <strong>{{ entry.title }}</strong>
            </span>
            <ChevronRight :size="15" />
          </button>
          <p v-if="!relatedActive.length" class="cmd-empty-hint">暂无关联条目。</p>
        </div>
      </section>
    </aside>
  </div>
</template>
