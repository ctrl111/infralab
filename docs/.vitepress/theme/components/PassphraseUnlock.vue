<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  clearOwnerSession,
  readOwnerSession,
  sessionRemainingMs,
  unlockWithPassphrase
} from '../data/site-api'

const props = defineProps<{ apiBase: string; compact?: boolean }>()
const emit = defineEmits<{ unlocked: []; locked: [] }>()

const passphrase = ref('')
const unlocked = ref(false)
const feedback = ref('')
const busy = ref(false)
const remainingLabel = ref('')
let timer: ReturnType<typeof setInterval> | undefined

const ready = computed(() => Boolean(props.apiBase))

function formatRemaining(ms: number): string {
  if (ms <= 0) return '已过期'
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  if (h > 0) return `约 ${h} 小时 ${m} 分钟`
  return `约 ${m} 分钟`
}

function refresh() {
  const session = readOwnerSession()
  unlocked.value = Boolean(session)
  remainingLabel.value = session ? formatRemaining(sessionRemainingMs()) : ''
  if (!session) emit('locked')
  else emit('unlocked')
}

async function unlock() {
  if (!props.apiBase) {
    feedback.value = '尚未配置 API 地址。'
    return
  }
  busy.value = true
  feedback.value = ''
  try {
    await unlockWithPassphrase(props.apiBase, passphrase.value)
    passphrase.value = ''
    feedback.value = '已解锁。会话有时效，到期后需重新输入口令。'
    refresh()
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '解锁失败'
    refresh()
  } finally {
    busy.value = false
  }
}

function lock() {
  clearOwnerSession()
  feedback.value = '已锁定。'
  refresh()
}

onMounted(() => {
  refresh()
  timer = setInterval(refresh, 30_000)
})

onUnmounted(() => clearInterval(timer))
</script>

<template>
  <div class="passphrase-box" :class="{ compact }">
    <p v-if="!ready" class="passphrase-hint">请先配置 <code>siteApi</code>。</p>
    <template v-else-if="unlocked">
      <p class="passphrase-status">已解锁 · 剩余 {{ remainingLabel }}</p>
      <button type="button" class="passphrase-secondary" @click="lock">锁定</button>
    </template>
    <form v-else class="passphrase-form" @submit.prevent="unlock">
      <label :for="compact ? 'pass-compact' : 'pass-full'">口令</label>
      <div class="passphrase-row">
        <input
          :id="compact ? 'pass-compact' : 'pass-full'"
          v-model="passphrase"
          type="password"
          autocomplete="off"
          placeholder="输入口令解锁编辑/私人内容"
        >
        <button type="submit" :disabled="busy || !passphrase.trim()">{{ busy ? '验证中…' : '解锁' }}</button>
      </div>
      <p class="passphrase-hint">口令只保存在本浏览器，有过期时间；站点与 API 可跨域。</p>
    </form>
    <p v-if="feedback" class="passphrase-feedback" role="status">{{ feedback }}</p>
  </div>
</template>
