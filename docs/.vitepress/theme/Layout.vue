<script setup lang="ts">
import { computed } from 'vue'
import DefaultTheme from 'vitepress/theme'
import { useData } from 'vitepress'
import AboutPage from './components/AboutPage.vue'
import HomePage from './components/HomePage.vue'
import CommentSection from './components/CommentSection.vue'

const { frontmatter, page } = useData()

const showComments = computed(() => {
  if (frontmatter.value.infraHome || frontmatter.value.infraAbout || frontmatter.value.layout === 'page') return false
  const path = page.value.relativePath?.replaceAll('\\', '/') ?? ''
  if (path === 'read.md') return false
  return path.endsWith('.md')
})
</script>

<template>
  <DefaultTheme.Layout>
    <template #page-top>
      <HomePage v-if="frontmatter.infraHome" />
      <AboutPage v-else-if="frontmatter.infraAbout" />
    </template>
    <template #doc-after>
      <CommentSection v-if="showComments" />
    </template>
  </DefaultTheme.Layout>
</template>
