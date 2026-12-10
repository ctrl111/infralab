<script setup lang="ts">
import type { Component } from 'vue'
import { FileQuestion, Inbox, SearchX, ShieldOff } from '@lucide/vue'

const props = withDefaults(defineProps<{
  kind?: 'empty' | 'filtered' | 'error' | 'forbidden'
  title: string
  description?: string
  icon?: Component
  primaryLabel?: string
  secondaryLabel?: string
}>(), {
  kind: 'empty',
  description: '',
  primaryLabel: undefined,
  secondaryLabel: undefined
})

const emit = defineEmits<{
  primary: []
  secondary: []
}>()

const fallbackIcon = {
  empty: Inbox,
  filtered: SearchX,
  error: FileQuestion,
  forbidden: ShieldOff
}[props.kind]
</script>

<template>
  <div class="lab-empty" :data-kind="kind" role="status">
    <div class="lab-empty-icon" aria-hidden="true">
      <component :is="icon || fallbackIcon" :size="28" :stroke-width="1.5" />
    </div>
    <h3>{{ title }}</h3>
    <p v-if="description">{{ description }}</p>
    <div v-if="primaryLabel || secondaryLabel" class="lab-empty-actions">
      <button v-if="primaryLabel" type="button" class="lab-empty-primary" @click="emit('primary')">
        {{ primaryLabel }}
      </button>
      <button v-if="secondaryLabel" type="button" class="lab-empty-secondary" @click="emit('secondary')">
        {{ secondaryLabel }}
      </button>
    </div>
    <slot />
  </div>
</template>
