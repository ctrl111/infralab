<script setup lang="ts">
import { Bookmark } from '@lucide/vue'
import type { Article } from '../data/articles.data'
defineProps<{ article: Article }>()
</script>

<template>
  <a :href="article.url" class="article-card">
    <div class="article-meta"><span>{{ article.category }} · 入门笔记</span><Bookmark :size="16" :stroke-width="1.5" aria-hidden="true" /></div>
    <h3>{{ article.title }}</h3>
    <p>{{ article.description }}</p>
    <time :datetime="article.date">{{ article.date.replaceAll('-', '.') }}</time>
  </a>
</template>
