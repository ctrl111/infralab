<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { Check, Copy, Terminal } from '@lucide/vue'

const command = 'nvidia-smi -L'
const copied = ref(false)
const feedback = ref('')
let resetTimer: ReturnType<typeof setTimeout> | undefined

async function copyCommand() {
  clearTimeout(resetTimer)
  try {
    await navigator.clipboard.writeText(command)
    copied.value = true
    feedback.value = '命令已复制'
  } catch {
    copied.value = false
    feedback.value = '无法访问剪贴板，请选中命令手动复制'
  }
  resetTimer = setTimeout(() => { copied.value = false; feedback.value = '' }, 3500)
}
onUnmounted(() => clearTimeout(resetTimer))
</script>

<template>
  <section class="command-preview">
    <h2 class="flex items-center gap-2 terminal-label"><Terminal :size="17" aria-hidden="true" /><span>随手查一条命令</span></h2>
    <p>查看 GPU 设备与 UUID。</p>
    <div class="command-line"><span aria-hidden="true">$</span><code>{{ command }}</code><button type="button" :aria-label="copied ? '已复制命令' : '复制 GPU 巡检命令'" @click="copyCommand"><Check v-if="copied" :size="17" /><Copy v-else :size="17" /></button></div>
    <span class="copy-feedback" role="status" aria-live="polite">{{ feedback }}</span>
    <a class="quiet-link" href="/commands/">打开命令手册</a>
  </section>
</template>
