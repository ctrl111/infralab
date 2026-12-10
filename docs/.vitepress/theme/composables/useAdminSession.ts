import { onMounted, onUnmounted, ref } from 'vue'
import { clearOwnerSession, readOwnerSession, sessionRemainingMs } from '../data/site-api'

const unlocked = ref(false)
const remainingLabel = ref('')
let timer: ReturnType<typeof setInterval> | undefined
let listeners = 0

function formatRemaining(ms: number): string {
  if (ms <= 0) return '已过期'
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  if (h > 0) return `约 ${h} 小时 ${m} 分钟`
  return `约 ${m} 分钟`
}

export function refreshAdminSession(): boolean {
  const session = readOwnerSession()
  unlocked.value = Boolean(session)
  remainingLabel.value = session ? formatRemaining(sessionRemainingMs()) : ''
  return unlocked.value
}

export function lockAdminSession(): void {
  clearOwnerSession()
  refreshAdminSession()
}

export function useAdminSession() {
  onMounted(() => {
    refreshAdminSession()
    listeners += 1
    if (!timer) timer = setInterval(refreshAdminSession, 30_000)
  })
  onUnmounted(() => {
    listeners = Math.max(0, listeners - 1)
    if (!listeners && timer) {
      clearInterval(timer)
      timer = undefined
    }
  })
  return { unlocked, remainingLabel, refresh: refreshAdminSession, lock: lockAdminSession }
}
