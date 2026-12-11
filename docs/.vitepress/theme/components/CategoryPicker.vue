<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { CATALOG_CATEGORIES } from '../data/catalog-categories'
import { categoryIcon } from '../data/category-icons'

const model = defineModel<string>({ default: '' })

const props = defineProps<{
  options?: readonly string[]
  ariaLabel?: string
}>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)

const list = computed(() => {
  const base = props.options?.length ? [...props.options] : [...CATALOG_CATEGORIES]
  if (model.value && !base.includes(model.value)) base.unshift(model.value)
  return base
})

const CurrentIcon = computed(() => categoryIcon(model.value || '其他'))

function pick(value: string) {
  model.value = value
  open.value = false
}

function onDocClick(event: MouseEvent) {
  if (!open.value || !root.value) return
  if (!root.value.contains(event.target as Node)) open.value = false
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocClick)
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div ref="root" class="cat-picker" :class="{ open }">
    <button
      type="button"
      class="cat-picker-trigger"
      :aria-expanded="open"
      :aria-label="ariaLabel || '分类'"
      @click="open = !open"
    >
      <span class="cat-picker-icon" aria-hidden="true">
        <component :is="CurrentIcon" :size="15" :stroke-width="1.85" />
      </span>
      <span class="cat-picker-label">{{ model || '选择分类' }}</span>
      <ChevronDown class="cat-picker-caret" :size="14" :stroke-width="2" aria-hidden="true" />
    </button>
    <ul v-if="open" class="cat-picker-menu" role="listbox">
      <li v-for="item in list" :key="item" role="option" :aria-selected="model === item">
        <button type="button" :class="{ active: model === item }" @click="pick(item)">
          <span class="cat-picker-icon" aria-hidden="true">
            <component :is="categoryIcon(item)" :size="15" :stroke-width="1.85" />
          </span>
          <span>{{ item }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>
