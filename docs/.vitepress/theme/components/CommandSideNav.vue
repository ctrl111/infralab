<script setup lang="ts">
import {
  Clock,
  Cpu,
  Flame,
  HardDrive,
  LayoutGrid,
  MemoryStick,
  Network,
  Server,
  Star,
  Terminal,
  Gauge,
  Cable,
  CircuitBoard
} from '@lucide/vue'
import {
  COMMAND_CATEGORIES,
  type CommandStats,
  type QuickFilter
} from '../data/command-manual'

const props = defineProps<{
  quick: QuickFilter
  category: string
  stats: CommandStats
}>()

const emit = defineEmits<{
  'update:quick': [value: QuickFilter]
  'update:category': [value: string]
  navigateHome: []
}>()

const categoryIcons: Record<string, typeof Terminal> = {
  'GPU / NVIDIA': CircuitBoard,
  'DPU / BlueField': Server,
  'IB / RDMA': Cable,
  'BMC / IPMI': Terminal,
  'CPU / 内存': MemoryStick,
  'PCIe / NVLink': Cpu,
  '网络管理': Network,
  'Linux 基础': Terminal,
  '性能测试': Gauge,
  '固件与驱动': HardDrive,
  '磁盘与存储': HardDrive
}

function setQuick(next: QuickFilter) {
  emit('update:quick', next)
  emit('update:category', '')
  emit('navigateHome')
}

function setCategory(cat: string) {
  emit('update:category', cat)
  emit('update:quick', 'all')
  emit('navigateHome')
}

function setAll() {
  emit('update:quick', 'all')
  emit('update:category', '')
  emit('navigateHome')
}
</script>

<template>
  <aside class="cmd-nav" aria-label="命令手册导航">
    <div class="cmd-nav-section">
      <p class="cmd-nav-heading">快捷访问</p>
      <button
        type="button"
        class="cmd-nav-item"
        :class="{ active: props.quick === 'favorites' }"
        @click="setQuick('favorites')"
      >
        <Star :size="15" :stroke-width="1.9" aria-hidden="true" />
        <span>我的收藏</span>
        <em>{{ stats.favorites }}</em>
      </button>
      <button
        type="button"
        class="cmd-nav-item"
        :class="{ active: props.quick === 'recent' }"
        @click="setQuick('recent')"
      >
        <Clock :size="15" :stroke-width="1.9" aria-hidden="true" />
        <span>最近使用</span>
        <em>{{ stats.recent }}</em>
      </button>
      <button
        type="button"
        class="cmd-nav-item"
        :class="{ active: props.quick === 'frequent' }"
        @click="setQuick('frequent')"
      >
        <Flame :size="15" :stroke-width="1.9" aria-hidden="true" />
        <span>高频命令</span>
        <em>{{ stats.frequent }}</em>
      </button>
    </div>

    <div class="cmd-nav-section">
      <p class="cmd-nav-heading">命令分类</p>
      <button
        type="button"
        class="cmd-nav-item"
        :class="{ active: props.quick === 'all' && !props.category }"
        @click="setAll"
      >
        <LayoutGrid :size="15" :stroke-width="1.9" aria-hidden="true" />
        <span>全部命令</span>
        <em>{{ stats.total }}</em>
      </button>
      <button
        v-for="cat in COMMAND_CATEGORIES"
        :key="cat"
        type="button"
        class="cmd-nav-item"
        :class="{ active: props.category === cat && props.quick === 'all' }"
        @click="setCategory(cat)"
      >
        <component
          :is="categoryIcons[cat] || Terminal"
          :size="15"
          :stroke-width="1.9"
          aria-hidden="true"
        />
        <span>{{ cat }}</span>
        <em>{{ stats.byCategory[cat] || 0 }}</em>
      </button>
    </div>
  </aside>
</template>
