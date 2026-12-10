<script setup lang="ts">
import { computed } from 'vue'
import { Copy, EyeOff, LockKeyhole, MoreHorizontal, Star } from '@lucide/vue'
import {
  KIND_LABELS,
  RISK_LABELS,
  formatUpdatedAt,
  getUseCount,
  getWorkflowSteps,
  notesToList,
  resolveGroupCommands,
  type CommandPrefs,
  type CommandRecord
} from '../data/command-manual'

const props = defineProps<{
  item: CommandRecord | null
  catalog: CommandRecord[]
  prefs: CommandPrefs
  copiedId: string
  canManage?: boolean
  unlocked?: boolean
}>()

const emit = defineEmits<{
  favorite: [item: CommandRecord]
  copy: [item: CommandRecord]
  openDetail: [item: CommandRecord]
  edit: [item: CommandRecord]
  unlock: []
}>()

const locked = computed(() => Boolean(props.item?.private && !props.unlocked))

const noteItems = computed(() =>
  locked.value ? [] : notesToList(props.item?.notes)
)

const groupSteps = computed(() => {
  if (locked.value || props.item?.kind !== 'group') return []
  return resolveGroupCommands(props.item, props.catalog)
})

const flowSteps = computed(() => {
  if (locked.value || props.item?.kind !== 'workflow') return []
  return getWorkflowSteps(props.item)
})
</script>

<template>
  <aside class="cmd-preview" aria-label="命令预览">
    <div class="cmd-preview-scroll">
      <div v-if="!item" class="cmd-preview-empty">
        <p>选择左侧命令查看详情</p>
        <span>点击卡片即可在此预览命令内容、用途与注意事项。</span>
      </div>

      <template v-else>
        <header class="cmd-preview-head">
          <div class="cmd-preview-title-row">
            <h2>{{ item.title }}</h2>
            <div class="cmd-preview-actions">
              <button
                type="button"
                class="cmd-wb-icon-btn"
                :class="{ on: prefs.favorites.includes(item.id) }"
                :aria-label="prefs.favorites.includes(item.id) ? '取消收藏' : '收藏'"
                @click="emit('favorite', item)"
              >
                <Star
                  :size="15"
                  :stroke-width="1.9"
                  :fill="prefs.favorites.includes(item.id) ? 'currentColor' : 'none'"
                />
              </button>
              <button
                v-if="canManage"
                type="button"
                class="cmd-wb-icon-btn"
                aria-label="编辑"
                @click="emit('edit', item)"
              >
                <MoreHorizontal :size="15" />
              </button>
            </div>
          </div>

          <div class="cmd-preview-meta">
            <span class="cmd-kind-pill" :data-kind="item.kind">{{ KIND_LABELS[item.kind] }}</span>
            <span class="cmd-chip">{{ item.category }}</span>
            <span v-for="tag in item.tags.slice(0, 3)" :key="tag" class="cmd-chip">{{ tag }}</span>
          </div>
          <div class="cmd-preview-sub">
            <span
              v-if="item.private"
              class="cmd-wb-private"
              title="不公开"
              aria-label="不公开"
            >
              <EyeOff :size="12" :stroke-width="2" aria-hidden="true" />
            </span>
            <span class="cmd-wb-risk" :class="`is-${item.risk}`">{{ RISK_LABELS[item.risk] }}</span>
            <span>更新于 {{ formatUpdatedAt(item) }}</span>
            <span>浏览 {{ getUseCount(item, prefs) }}</span>
          </div>
        </header>

        <div v-if="locked" class="cmd-preview-locked">
          <span class="cmd-preview-locked-icon" aria-hidden="true">
            <LockKeyhole :size="20" :stroke-width="1.85" />
          </span>
          <p>这是不公开内容</p>
          <span>解锁管理员后可预览命令、用途与完整详情。</span>
          <button type="button" class="cmd-preview-unlock" @click="emit('unlock')">
            解锁查看
          </button>
        </div>

        <template v-else>
          <section v-if="item.kind === 'single' || item.kind === 'template'" class="cmd-preview-block">
            <div class="cmd-preview-block-head">
              <h3>命令内容</h3>
              <button type="button" class="cmd-wb-copy-btn" @click="emit('copy', item)">
                <Copy :size="13" />
                {{ copiedId === item.id ? '已复制' : '复制' }}
              </button>
            </div>
            <pre class="cmd-code-dark"><code>{{ item.command }}</code></pre>
            <p v-if="item.kind === 'template' && item.params" class="cmd-preview-params">{{ item.params }}</p>
          </section>

          <section v-else-if="item.kind === 'group'" class="cmd-preview-block">
            <div class="cmd-preview-block-head">
              <h3>命令内容</h3>
              <button type="button" class="cmd-wb-copy-btn" @click="emit('copy', item)">
                <Copy :size="13" />
                {{ copiedId === item.id ? '已复制' : '复制全部' }}
              </button>
            </div>
            <ol class="cmd-preview-steps">
              <li v-for="(step, index) in groupSteps.slice(0, 5)" :key="step.id">
                <em>{{ index + 1 }}</em>
                <code>{{ step.command }}</code>
              </li>
            </ol>
          </section>

          <section v-else class="cmd-preview-block">
            <h3>流程步骤</h3>
            <ol class="cmd-preview-steps is-flow">
              <li v-for="(step, index) in flowSteps.slice(0, 6)" :key="`${item.id}-${index}`">
                <em>{{ index + 1 }}</em>
                <span>{{ step.title }}</span>
              </li>
            </ol>
          </section>

          <section v-if="item.description" class="cmd-preview-block">
            <h3>用途说明</h3>
            <p>{{ item.description }}</p>
          </section>

          <section v-if="item.expected" class="cmd-preview-block">
            <h3>预期输出（示例）</h3>
            <pre class="cmd-code-soft"><code>{{ item.expected }}</code></pre>
          </section>

          <section v-if="noteItems.length" class="cmd-preview-block">
            <h3>注意事项</h3>
            <ul class="cmd-note-list">
              <li v-for="(note, index) in noteItems" :key="index">{{ note }}</li>
            </ul>
          </section>
        </template>
      </template>
    </div>

    <div class="cmd-preview-foot">
      <button
        v-if="item && locked"
        type="button"
        class="cmd-preview-open"
        @click="emit('unlock')"
      >
        解锁后查看完整详情
      </button>
      <button
        v-else-if="item"
        type="button"
        class="cmd-preview-open"
        @click="emit('openDetail', item)"
      >
        查看完整详情
      </button>
    </div>
  </aside>
</template>
