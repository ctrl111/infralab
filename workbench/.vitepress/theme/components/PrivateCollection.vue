<script setup lang="ts">
import { computed, ref } from 'vue'
import { data as entries } from '../data/entries.data'
import type { CollectionKey } from '../data/collections'
import { filterPrivateEntries } from '../data/records'
import { useWorkbenchLink } from '../composables/useWorkbenchLink'
const workbenchLink = useWorkbenchLink()
const props = defineProps<{ collection?: CollectionKey; limit?: number }>()
const query = ref('')
const sort = ref('newest')
const selected = computed(() => entries.filter(entry => !props.collection || entry.collection === props.collection))
const records = computed(() => {
  const filtered = filterPrivateEntries(selected.value, query.value, sort.value)
  return props.limit ? filtered.slice(0, props.limit) : filtered
})
function reset() { query.value = ''; sort.value = 'newest' }
</script>

<template>
  <section v-if="selected.length" aria-label="记录列表">
    <div v-if="!limit" class="private-filters">
      <label>查找记录<input v-model="query" type="search" placeholder="输入标题关键词或日期" autocomplete="off"></label>
      <label>排序<select v-model="sort"><option value="newest">最新优先</option><option value="oldest">最早优先</option></select></label>
      <p>搜索词只保留在当前页面；搜索正文请使用导航栏搜索。</p>
      <div class="private-filter-status"><span role="status">找到 {{ records.length }} / {{ selected.length }} 条记录</span><button v-if="query || sort !== 'newest'" type="button" @click="reset">重置筛选</button></div>
    </div>
    <div v-if="records.length" class="private-records">
    <a v-for="entry in records" :key="entry.url" :href="entry.url"><span>{{ entry.title }}</span><time :datetime="entry.date">{{ entry.date }}</time></a>
    </div>
    <div v-else class="private-empty"><p>没有匹配的记录，试试其他关键词或日期。</p><button class="private-confirm" type="button" @click="reset">显示全部记录</button></div>
  </section>
  <div v-else class="private-empty"><p>这里还没有记录。</p><p>从一份 Markdown 开始，慢慢整理自己的资料。</p><a :href="workbenchLink(collection ? `/compose?collection=${collection}` : '/compose')">创建第一份记录</a></div>
</template>
