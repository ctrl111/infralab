<script setup lang="ts">
import { LockKeyhole, FilePenLine, NotebookPen, Wrench, Server, Download } from '@lucide/vue'
import { collections } from '../data/collections'
import { data as entries } from '../data/entries.data'
import PrivateCollection from './PrivateCollection.vue'
import OnlinePrivate from './OnlinePrivate.vue'
import { useWorkbenchLink } from '../composables/useWorkbenchLink'
const workbenchLink = useWorkbenchLink()
const icons = { notes: NotebookPen, drafts: FilePenLine, incidents: Wrench, assets: Server }
</script>

<template>
  <main class="workbench-home">
    <header class="workbench-intro"><span class="local-badge"><LockKeyhole :size="14" />本机私人空间</span><h1>留一点空间，<br>给还没公开的想法。</h1><p>写笔记、打磨文章，也整理自己的设备与故障记录。<br>这些资料与公开博客分开保存。</p><a class="private-button" :href="workbenchLink('/compose')"><FilePenLine :size="17" />新建一份记录</a></header>
    <div class="workspace-grid"><a v-for="collection in collections" :key="collection.key" :href="workbenchLink(`/${collection.key}/`)" class="workspace-card"><div><component :is="icons[collection.key]" :size="22" :stroke-width="1.5" /><span>{{ entries.filter(entry => entry.collection === collection.key).length }} 份记录</span></div><h2>{{ collection.title }}</h2><p>{{ collection.description }}</p></a></div>
    <section class="workbench-recent"><h2>最近整理的</h2><PrivateCollection :limit="6" /></section>
    <OnlinePrivate />
    <aside class="backup-note"><Download :size="19" /><div><h2>资料留在自己的文件夹里。</h2><p>也可解锁口令后「保存到线上」。记得单独备份私人资料。</p><a :href="workbenchLink('/guide')">查看保存与备份说明</a></div></aside>
  </main>
</template>
