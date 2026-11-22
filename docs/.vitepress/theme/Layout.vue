<script setup lang="ts">
import DefaultTheme from 'vitepress/theme'
import { useData } from 'vitepress'
import HomePage from './components/HomePage.vue'
const { frontmatter } = useData()
</script>

<template>
  <DefaultTheme.Layout>
    <template #page-top><HomePage v-if="frontmatter.infraHome" /></template>
  </DefaultTheme.Layout>
</template>
