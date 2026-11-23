<script setup lang="ts">
import { computed } from 'vue'
import { useData, useRoute } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import AboutPage from '../../../docs/.vitepress/theme/components/AboutPage.vue'
import HomePage from '../../../docs/.vitepress/theme/components/HomePage.vue'
import CommentSection from '../../../docs/.vitepress/theme/components/CommentSection.vue'
import WorkbenchHome from '../../../workbench/.vitepress/theme/components/WorkbenchHome.vue'

const { frontmatter, page } = useData()
const route = useRoute()
const isWorkspace = computed(() => route.path.startsWith('/workspace/'))

const showComments = computed(() => {
  if (isWorkspace.value) return false
  if (frontmatter.value.infraHome || frontmatter.value.infraAbout || frontmatter.value.layout === 'page') return false
  const path = page.value.relativePath?.replaceAll('\\', '/') ?? ''
  if (path === 'read.md' || path.startsWith('workspace/')) return false
  return path.endsWith('.md')
})
</script>

<template>
  <DefaultTheme.Layout>
    <template #page-top>
      <HomePage v-if="frontmatter.infraHome" />
      <AboutPage v-else-if="frontmatter.infraAbout" />
      <WorkbenchHome v-else-if="frontmatter.workbenchHome" />
    </template>
    <template #nav-bar-content-before><span class="local-edition">本机版</span></template>
    <template #doc-before><p v-if="isWorkspace" class="private-document-label">私人资料 · 口令解锁后可看线上记录</p></template>
    <template #doc-after>
      <CommentSection v-if="showComments" />
    </template>
  </DefaultTheme.Layout>
</template>

<style scoped>
.local-edition { align-self: center; white-space: nowrap; font-size: 14px; color: var(--vp-c-brand-1); margin-right: 16px; }
@media (max-width: 960px) { .local-edition { display: none; } }
</style>
