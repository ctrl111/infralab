<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { useData } from 'vitepress'
import type { DefaultTheme } from 'vitepress/theme'
import { LockKeyhole, Moon, ShieldCheck, Sun } from '@lucide/vue'
import { useAdminSession } from '../composables/useAdminSession'
import UnlockModal from './UnlockModal.vue'

const { isDark, theme } = useData()
const { unlocked, remainingLabel } = useAdminSession()
const unlockOpen = ref(false)

const toggleAppearance = inject('toggle-appearance', () => {
  isDark.value = !isDark.value
})

const github = computed(() => {
  const links = (theme.value.socialLinks ?? []) as DefaultTheme.SocialLink[]
  const hit = links.find((item: DefaultTheme.SocialLink) => item.icon === 'github')
  return typeof hit?.link === 'string' ? hit.link : ''
})
</script>

<template>
  <div class="nav-tools-wrap">
    <div class="nav-tools" role="group" aria-label="快捷工具">
      <button
        type="button"
        class="nav-tool"
        :title="isDark ? '切换到浅色模式' : '切换到深色模式'"
        :aria-label="isDark ? '切换到浅色模式' : '切换到深色模式'"
        @click="toggleAppearance()"
      >
        <Moon v-if="isDark" :size="15" :stroke-width="1.85" />
        <Sun v-else :size="15" :stroke-width="1.85" />
      </button>

      <a
        v-if="github"
        class="nav-tool"
        :href="github"
        target="_blank"
        rel="noopener noreferrer"
        title="GitHub"
        aria-label="GitHub"
      >
        <svg class="nav-tool-github" viewBox="0 0 16 16" aria-hidden="true">
          <path
            fill="currentColor"
            d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8"
          />
        </svg>
      </a>

      <button
        type="button"
        class="nav-tool"
        :class="{ 'is-unlocked': unlocked }"
        :title="unlocked ? `管理员 · 剩余 ${remainingLabel}` : '解锁管理员'"
        :aria-label="unlocked ? `管理员，剩余 ${remainingLabel}` : '解锁管理员'"
        @click="unlockOpen = true"
      >
        <ShieldCheck v-if="unlocked" :size="15" :stroke-width="1.85" />
        <LockKeyhole v-else :size="15" :stroke-width="1.85" />
      </button>
    </div>

    <UnlockModal v-model:open="unlockOpen" />
  </div>
</template>
