<script setup lang="ts">
import { FolderGit2, NotebookPen, Terminal, Workflow } from '@lucide/vue'
</script>

<template>
  <main class="about-page">
    <section class="about-hero" aria-labelledby="about-title">
      <p class="about-kicker"><span class="intro-mark" aria-hidden="true">iL.</span>关于这个站点</p>
      <h1 id="about-title">写给下一次排查的自己。</h1>
      <p class="about-lead">
        我是一名关注 GPU 服务器与高速互联的运维工程师。InfraLab 用来整理现场里反复出现的问题：设备怎么识别、链路怎么分层、日志怎么串成时间线。
      </p>
      <a class="about-github" href="https://github.com/ctrl111" target="_blank" rel="noreferrer">
        <FolderGit2 :size="18" :stroke-width="1.6" aria-hidden="true" />
        <span>GitHub · ctrl111</span>
      </a>
    </section>

    <section class="about-grid" aria-label="这个博客在做什么">
      <article>
        <NotebookPen :size="20" :stroke-width="1.5" aria-hidden="true" />
        <h2>知识笔记</h2>
        <p>把 GPU、DPU、RDMA 与 Linux 排查拆成可复用的入口，而不是零散命令收藏。</p>
      </article>
      <article>
        <Workflow :size="20" :stroke-width="1.5" aria-hidden="true" />
        <h2>故障复盘</h2>
        <p>记录现象、边界条件和验证步骤。脱敏后再公开，方便以后对照。</p>
      </article>
      <article>
        <Terminal :size="20" :stroke-width="1.5" aria-hidden="true" />
        <h2>命令手册</h2>
        <p>高频巡检与诊断命令集中放置，支持检索和一键复制。</p>
      </article>
    </section>

    <section class="about-note" aria-labelledby="about-stack">
      <h2 id="about-stack">怎么做的</h2>
      <p>
        站点基于 Vue 3、TypeScript 与 VitePress，内容直接写在 Markdown 中，使用本地搜索，构建为静态页面。公开博客与本机私人工作台分开维护，避免把草稿和资产记录带上线。
      </p>
      <p class="about-links">
        <a href="/knowledge/">浏览知识库</a>
        <a href="/cases/">故障案例</a>
        <a href="https://github.com/ctrl111/infralab" target="_blank" rel="noreferrer">本站源码</a>
      </p>
    </section>
  </main>
</template>
