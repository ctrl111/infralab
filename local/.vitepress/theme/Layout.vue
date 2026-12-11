<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useData } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import AboutPage from '../../../docs/.vitepress/theme/components/AboutPage.vue'
import HomePage from '../../../docs/.vitepress/theme/components/HomePage.vue'
import ArticleEditBar from '../../../docs/.vitepress/theme/components/ArticleEditBar.vue'
import CommentSection from '../../../docs/.vitepress/theme/components/CommentSection.vue'
import NavTools from '../../../docs/.vitepress/theme/components/NavTools.vue'
import { useSidebarExactActive } from '../../../docs/.vitepress/theme/composables/useSidebarExactActive'

const { frontmatter, page } = useData()
useSidebarExactActive()

const relativePath = computed(() => page.value.relativePath?.replaceAll('\\', '/') ?? '')

const isCollectionPage = computed(() => {
  if (frontmatter.value.collection === true) return true
  return /^(knowledge|cases|commands)\/index\.md$/.test(relativePath.value)
})

const isLandingPage = computed(() =>
  !!(frontmatter.value.infraHome || frontmatter.value.infraAbout || frontmatter.value.layout === 'page')
)

const isReadPage = computed(() => relativePath.value === 'read.md')

const showComments = computed(() => {
  if (frontmatter.value.comments === false) return false
  if (isLandingPage.value || isCollectionPage.value) return false
  const path = relativePath.value
  if (!path.endsWith('.md')) return false
  if (path === 'read.md' || path === 'index.md' || path === 'about.md') return false
  if (path.endsWith('/template.md') || path.endsWith('/write.md')) return false
  return /^(knowledge|cases|commands)\//.test(path) && !path.endsWith('/index.md')
})

const isArticleChrome = computed(() => showComments.value || isReadPage.value)

function syncPageKind() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (frontmatter.value.infraHome) root.dataset.labPage = 'home'
  else if (frontmatter.value.infraAbout) root.dataset.labPage = 'about'
  else if (isCollectionPage.value) root.dataset.labPage = 'collection'
  else if (isArticleChrome.value) root.dataset.labPage = 'article'
  else root.dataset.labPage = 'page'
}

watch([frontmatter, relativePath], syncPageKind, { immediate: true })
onMounted(syncPageKind)
onUnmounted(() => {
  if (typeof document !== 'undefined') delete document.documentElement.dataset.labPage
})
</script>

<template>
  <DefaultTheme.Layout>
    <template #nav-bar-content-after>
      <NavTools />
    </template>
    <template #page-top>
      <HomePage v-if="frontmatter.infraHome" />
      <AboutPage v-else-if="frontmatter.infraAbout" />
    </template>
    <template #doc-before>
      <ArticleEditBar v-if="showComments" />
    </template>
    <template #doc-after>
      <CommentSection v-if="showComments" />
    </template>
  </DefaultTheme.Layout>
</template>
