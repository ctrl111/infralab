<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from '@lucide/vue'
import { normalizeApiBase, unlockWithPassphrase } from '../data/site-api'
import { refreshAdminSession, useAdminSession } from '../composables/useAdminSession'
import { useData } from 'vitepress'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ unlocked: []; locked: [] }>()

const { theme } = useData()
const { unlocked, remainingLabel, lock } = useAdminSession()
const apiBase = ref('')
const passphrase = ref('')
const busy = ref(false)
const feedback = ref('')
const showPass = ref(true)
const inputEl = ref<HTMLInputElement | null>(null)

function syncBase() {
  apiBase.value = normalizeApiBase((theme.value as { siteApi?: string }).siteApi)
}

async function unlock() {
  if (!apiBase.value) {
    feedback.value = '尚未配置 API。'
    return
  }
  busy.value = true
  feedback.value = ''
  try {
    await unlockWithPassphrase(apiBase.value, passphrase.value)
    passphrase.value = ''
    refreshAdminSession()
    feedback.value = '已切换为管理员。'
    emit('unlocked')
    open.value = false
  } catch (error) {
    feedback.value = error instanceof Error ? error.message : '解锁失败'
  } finally {
    busy.value = false
  }
}

function lockNow() {
  lock()
  feedback.value = '已退出管理员。'
  emit('locked')
}

function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false
}

watch(open, async value => {
  if (value) {
    syncBase()
    feedback.value = ''
    showPass.value = true
    refreshAdminSession()
    await nextTick()
    inputEl.value?.focus()
  }
})

onMounted(() => {
  syncBase()
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="unlock-modal" role="dialog" aria-modal="true" aria-labelledby="unlock-title">
      <button class="unlock-backdrop" type="button" aria-label="关闭" @click="open = false" />
      <div class="unlock-panel">
        <div class="unlock-icon" aria-hidden="true">
          <ShieldCheck v-if="unlocked" :size="22" :stroke-width="1.75" />
          <LockKeyhole v-else :size="22" :stroke-width="1.75" />
        </div>
        <h2 id="unlock-title">{{ unlocked ? '管理员状态' : '管理员解锁' }}</h2>
        <p class="unlock-lead">
          {{ unlocked ? '当前已解锁，可阅读不公开内容并发布。' : '输入口令后可阅读不公开文章，并发布内容。' }}
        </p>

        <template v-if="unlocked">
          <p class="unlock-status">剩余有效时间 {{ remainingLabel }}</p>
          <div class="unlock-actions">
            <button type="button" class="unlock-primary" @click="open = false">继续</button>
            <button type="button" class="unlock-secondary" @click="lockNow">重新锁定</button>
          </div>
        </template>

        <form v-else class="unlock-form" @submit.prevent="unlock">
          <label for="admin-pass">口令</label>
          <div class="unlock-input-wrap">
            <input
              id="admin-pass"
              ref="inputEl"
              v-model="passphrase"
              :type="showPass ? 'text' : 'password'"
              autocomplete="current-password"
              placeholder="输入管理口令"
            >
            <button
              type="button"
              class="unlock-eye"
              :aria-label="showPass ? '隐藏口令' : '显示口令'"
              :title="showPass ? '隐藏口令' : '显示口令'"
              @click="showPass = !showPass"
            >
              <EyeOff v-if="showPass" :size="16" />
              <Eye v-else :size="16" />
            </button>
          </div>
          <div class="unlock-actions">
            <button type="button" class="unlock-secondary" @click="open = false">取消</button>
            <button type="submit" class="unlock-primary" :disabled="busy || !passphrase.trim()">
              {{ busy ? '验证中…' : '解锁' }}
            </button>
          </div>
        </form>

        <p v-if="feedback" class="unlock-feedback" :data-tone="feedback.includes('失败') || feedback.includes('尚未') ? 'error' : 'ok'" role="status">
          {{ feedback }}
        </p>
      </div>
    </div>
  </Teleport>
</template>
