<script setup lang="ts">
import DefaultTheme from 'vitepress/theme'
import { useData } from 'vitepress'
import AboutPage from './components/AboutPage.vue'
import HomePage from './components/HomePage.vue'
const { frontmatter } = useData()
</script>

<template>
  <DefaultTheme.Layout>
    <template #page-top>
      <HomePage v-if="frontmatter.infraHome" />
      <AboutPage v-else-if="frontmatter.infraAbout" />
    </template>
  </DefaultTheme.Layout>
</template>
