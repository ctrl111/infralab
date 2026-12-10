<script setup lang="ts">
import { ref } from 'vue'
import { LockKeyhole, ShieldCheck } from '@lucide/vue'
import { useAdminSession } from '../composables/useAdminSession'
import UnlockModal from './UnlockModal.vue'

const { unlocked, remainingLabel } = useAdminSession()
const open = ref(false)

defineExpose({ openModal: () => { open.value = true } })
</script>

<template>
  <div class="admin-chip" :data-unlocked="unlocked ? 'true' : 'false'">
    <button
      type="button"
      class="admin-chip-btn"
      :title="unlocked ? `管理员 · 剩余 ${remainingLabel}` : '解锁管理员'"
      :aria-label="unlocked ? `管理员，剩余 ${remainingLabel}` : '解锁管理员'"
      @click="open = true"
    >
      <ShieldCheck v-if="unlocked" :size="15" :stroke-width="1.9" />
      <LockKeyhole v-else :size="15" :stroke-width="1.9" />
      <span v-if="unlocked" class="admin-chip-label">已解锁</span>
    </button>
    <UnlockModal v-model:open="open" />
  </div>
</template>
