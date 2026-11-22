<script setup lang="ts">
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { filterArticles, type Article } from '../data/catalog'
import { useCatalogFilters } from '../composables/useCatalogFilters'

const props = defineProps<{ articles: Article[]; kind: 'knowledge' | 'cases' }>()
const { q: query, category, tag, sort, reset } = useCatalogFilters()
const categories = computed(() => [...new Set(props.articles.map(article => article.category))].sort())
const tags = computed(() => [...new Set(props.articles.flatMap(article => article.tags))].sort())
const results = computed(() => filterArticles(props.articles, query.value, category.value, tag.value, sort.value))
const active = computed(() => !!(query.value || category.value || tag.value || sort.value !== 'newest'))
</script>

<template>
  <section class="catalog" :aria-label="kind === 'cases' ? '案例筛选' : '文章筛选'">
    <template v-if="articles.length">
      <div class="catalog-tools">
        <label class="catalog-search">关键词
          <input v-model="query" type="search" placeholder="搜索标题、简介或标签" autocomplete="off">
        </label>
        <label>分类<select v-model="category"><option value="">全部分类</option><option v-if="category && !categories.includes(category)" :value="category">{{ category }}（未收录）</option><option v-for="item in categories" :key="item">{{ item }}</option></select></label>
        <label v-if="tags.length || tag">标签<select v-model="tag"><option value="">全部标签</option><option v-if="tag && !tags.includes(tag)" :value="tag">{{ tag }}（未收录）</option><option v-for="item in tags" :key="item">{{ item }}</option></select></label>
        <label>排序<select v-model="sort"><option value="newest">最新优先</option><option value="oldest">最早优先</option></select></label>
      </div>
      <p class="catalog-hint">筛选条件保存在网址中，可收藏或分享当前页面。</p>
      <div class="catalog-summary"><span role="status">找到 {{ results.length }} / {{ articles.length }} 篇</span><button v-if="active" type="button" @click="reset">重置筛选</button></div>
      <div v-if="results.length" class="catalog-results">
        <article v-for="article in results" :key="article.url" class="catalog-card">
          <div class="catalog-meta"><span>{{ article.category }}</span><time :datetime="article.date">{{ article.date }}</time></div>
          <h3><a :href="withBase(article.url)">{{ article.title }}</a></h3>
          <p>{{ article.description }}</p>
          <div v-if="article.tags.length" class="catalog-tags" aria-label="文章标签"><button v-for="item in article.tags" :key="item" type="button" :aria-pressed="tag === item" @click="tag = tag === item ? '' : item">{{ item }}</button></div>
        </article>
      </div>
      <div v-else class="catalog-empty"><p>没有匹配的内容，试试减少关键词或清除筛选。</p><button type="button" @click="reset">显示全部内容</button></div>
    </template>
    <div v-else class="catalog-empty"><p>{{ kind === 'cases' ? '还没有公开的故障案例。完成验证与脱敏后，记录会显示在这里。' : '还没有收录文章。' }}</p><a v-if="kind === 'cases'" :href="withBase('/cases/template')">从故障记录模板开始</a></div>
  </section>
</template>
