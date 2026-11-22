<script setup lang="ts">
defineProps<{ eyebrow: string; title: string; href?: string; linkText?: string }>()
</script>

<template>
  <div class="section-heading flex items-end justify-between gap-4">
    <div><p class="eyebrow">{{ eyebrow }}</p><h2>{{ title }}</h2></div>
    <a v-if="href" class="quiet-link" :href="href">{{ linkText }}</a>
  </div>
</template>
