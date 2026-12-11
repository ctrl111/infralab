<script setup lang="ts">
import { FolderGit2, NotebookPen, Terminal, Workflow } from '@lucide/vue'

const pillars = [
  {
    title: '知识笔记',
    icon: NotebookPen,
    text: '把 GPU、DPU、RDMA 与 Linux 排查拆成可复用入口。'
  },
  {
    title: '故障复盘',
    icon: Workflow,
    text: '记录现象、边界条件和验证步骤，脱敏后公开。'
  },
  {
    title: '命令手册',
    icon: Terminal,
    text: '高频巡检与诊断命令集中放置，支持检索和复制。'
  }
] as const
</script>

<template>
  <main class="about-page">
    <section class="about-hero" aria-labelledby="about-title">
      <p class="about-brand">InfraLab</p>
      <h1 id="about-title">写给下一次排查的自己</h1>
      <p class="about-lead">
        我是一名专注 GPU 服务器与高速互联的运维工程师。这里整理现场里反复出现的问题：设备识别、链路分层，以及把日志串成时间线。
      </p>
      <a
        class="about-github"
        href="https://github.com/ctrl111"
        target="_blank"
        rel="noreferrer"
      >
        <FolderGit2 :size="15" :stroke-width="1.75" aria-hidden="true" />
        GitHub · ctrl111
      </a>
    </section>

    <section class="about-list" aria-label="这里放什么">
      <article v-for="item in pillars" :key="item.title">
        <component :is="item.icon" :size="17" :stroke-width="1.65" aria-hidden="true" />
        <h2>{{ item.title }}</h2>
        <p>{{ item.text }}</p>
      </article>
    </section>

    <section class="about-note" aria-labelledby="about-stack">
      <h2 id="about-stack">怎么做成的</h2>
      <p>
        基于 Vue 3、TypeScript 与 VitePress，内容写在 Markdown 中，本地搜索，构建为静态页面。公开与不公开条目同列表展示，解锁管理员后可阅读与发布。
      </p>
      <p class="about-links">
        <a href="/knowledge/">浏览知识库</a>
        <a href="/cases/">故障案例</a>
        <a href="https://github.com/ctrl111/infralab" target="_blank" rel="noreferrer">本站源码</a>
      </p>
    </section>
  </main>
</template>
