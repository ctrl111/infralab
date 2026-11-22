<script setup lang="ts">
import { BookOpen, Cpu, Network, Terminal, Workflow, NotebookPen } from '@lucide/vue'
import { data as articles } from '../data/articles.data'
import CommandPreview from './CommandPreview.vue'
import SectionHeading from './SectionHeading.vue'

const categories = [
  { title: 'GPU 服务器', detail: '计算与设备', icon: Cpu, href: '/knowledge/?category=GPU' },
  { title: 'BlueField DPU', detail: '数据与卸载', icon: Workflow, href: '/knowledge/?category=DPU' },
  { title: '高速网络', detail: 'RDMA · RoCE · IB', icon: Network, href: '/knowledge/?category=%E7%BD%91%E7%BB%9C' },
  { title: 'Linux 与硬件', detail: '系统与诊断', icon: Terminal, href: '/knowledge/?category=Linux' }
] as const
const featured = articles.filter(article => article.featured).slice(0, 2)
const recent = articles.filter(article => !featured.some(item => item.url === article.url)).slice(0, 5)
</script>

<template>
  <main class="lab-home">
    <section class="blog-intro" aria-labelledby="hero-title">
      <div class="intro-copy">
        <p class="intro-greeting"><span class="intro-mark" aria-hidden="true">iL.</span>你好，这里是 InfraLab</p>
        <h1 id="hero-title">记录技术，<br>也记录<span>思考。</span></h1>
        <p class="intro-description">一个 GPU 运维工程师的个人笔记。<br>写计算、网络与 Linux，也写那些从问题中学到的东西。</p>
        <div class="intro-actions">
          <a class="intro-link" href="/knowledge/">进入知识库</a>
          <a class="intro-link quiet" href="/about">关于我</a>
        </div>
      </div>
      <div class="intro-margin" aria-hidden="true">
        <div class="notebook-illustration"><NotebookPen :size="66" :stroke-width=".8" /><span>FIELD NOTES</span><i /><small>Compute. Connect. Understand.</small></div>
        <p>技术的细节，<br>值得留下一页。</p>
      </div>
    </section>

    <div class="blog-body">
      <div class="blog-feed">
        <section v-if="featured.length" aria-label="精选笔记" class="featured-section">
          <SectionHeading eyebrow="EDITOR'S PICKS" title="先读这两篇" />
          <div class="featured-list">
            <article v-for="article in featured" :key="article.url" class="featured-row">
              <div class="post-meta"><span class="pick-label">精选</span><span class="meta-separator">/</span><span>{{ article.category }}</span><span class="meta-separator">/</span><time :datetime="article.date">{{ article.date.replaceAll('-', '.') }}</time></div>
              <h3><a :href="article.url">{{ article.title }}</a></h3>
              <p>{{ article.description }}</p>
            </article>
          </div>
        </section>

        <section class="recent-section" aria-label="最近更新">
          <SectionHeading eyebrow="RECENT WRITING" title="最近写下的" href="/knowledge/" link-text="全部笔记" />
          <div class="post-list">
            <article v-for="article in recent" :key="article.url" class="post-row">
              <div class="post-meta"><time :datetime="article.date">{{ article.date.replaceAll('-', '.') }}</time><span class="meta-separator">/</span><span>{{ article.category }}</span></div>
              <h3><a :href="article.url">{{ article.title }}</a></h3>
              <p>{{ article.description }}</p>
              <a class="post-read" :href="article.url" :aria-label="`阅读：${article.title}`">继续阅读</a>
            </article>
          </div>
        </section>
      </div>

      <aside class="blog-sidebar" aria-label="关于博客与阅读导航">
        <section class="author-note">
          <span class="author-monogram" aria-hidden="true">iL.</span>
          <h2>保持好奇，持续记录。</h2>
          <p>这里是我的技术自留地。把零散的知识整理好，把排查的过程记下来，也为下一次遇见问题留一点线索。</p>
          <a class="quiet-link" href="/about">认识 InfraLab</a>
        </section>
        <section class="topic-section" aria-labelledby="topic-title">
          <h2 id="topic-title">笔记分类</h2>
          <nav aria-label="技术分类"><a v-for="category in categories" :key="category.href" :href="category.href" class="topic-link"><component :is="category.icon" :size="18" :stroke-width="1.5" aria-hidden="true" /><span>{{ category.title }}<small>{{ category.detail }}</small></span></a></nav>
        </section>
        <CommandPreview />
        <section class="sidebar-note"><BookOpen :size="18" :stroke-width="1.5" aria-hidden="true" /><p>把经历过的问题，<br>写成可以复用的经验。</p><a class="quiet-link" href="/cases/">浏览故障记录</a></section>
      </aside>
    </div>

    <section class="closing-note"><NotebookPen :size="22" :stroke-width="1.5" aria-hidden="true" /><p>不急着给出所有答案，先把每一次理解记录下来。</p><a href="/cases/template">故障记录模板</a></section>
  </main>
</template>
