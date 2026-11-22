<script setup lang="ts">
import { useData } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import WorkbenchHome from './components/WorkbenchHome.vue'
const { frontmatter } = useData()
</script>

<template>
  <DefaultTheme.Layout>
    <template #page-top><WorkbenchHome v-if="frontmatter.workbenchHome" /></template>
    <template #doc-before><p class="private-document-label">个人资料 · 仅本机使用</p></template>
  </DefaultTheme.Layout>
</template>
