<script setup lang="ts">
import {
  ArrowRight,
  Cpu,
  FileText,
  Layers,
  Microchip,
  Network,
  Server,
  Terminal,
  TriangleAlert
} from '@lucide/vue'
import { data as articles } from '../data/articles.data'

const fields = [
  {
    title: 'GPU 计算',
    tags: ['CUDA', 'NVLink', '驱动', '监控与巡检'],
    href: '/knowledge/?category=GPU',
    icon: Cpu
  },
  {
    title: 'DPU 架构',
    tags: ['BlueField', 'DOCA', '卸载与加速'],
    href: '/knowledge/?category=DPU',
    icon: Layers
  },
  {
    title: '高速网络',
    tags: ['RDMA', 'RoCE', 'InfiniBand', '调优'],
    href: '/knowledge/?category=%E7%BD%91%E7%BB%9C',
    icon: Network
  },
  {
    title: 'Linux 系统',
    tags: ['Kernel', 'Shell', '系统调优', '故障排查'],
    href: '/knowledge/?category=Linux',
    icon: Terminal
  },
  {
    title: '服务器硬件',
    tags: ['PCIe', '存储', '拓扑', '维护'],
    href: '/knowledge/?category=%E6%9C%8D%E5%8A%A1%E5%99%A8',
    icon: Server
  },
  {
    title: 'BIOS / BMC',
    tags: ['固件', '带外管理', '启动与诊断'],
    href: '/knowledge/?category=BMC',
    icon: Microchip
  }
] as const

const recent = articles.slice(0, 3)

function categoryLabel(category: string) {
  const key = category.trim().toLowerCase()
  if (key.includes('gpu') || key.includes('cuda')) return 'GPU'
  if (key.includes('dpu') || key.includes('bluefield')) return 'DPU'
  if (key.includes('网络') || key.includes('rdma') || key.includes('network')) return '网络'
  if (key.includes('linux')) return 'Linux'
  return category || '笔记'
}
</script>

<template>
  <main class="lab-home">
    <section class="home-hero" aria-labelledby="hero-title">
      <div class="home-hero-grid" aria-hidden="true" />
      <div class="home-hero-inner">
        <div class="home-hero-copy">
          <p class="home-kicker">Infrastructure Engineering</p>
          <h1 id="hero-title">理解基础设施。<br>记录工程实践。</h1>
          <p class="home-lead">
            一个 GPU 运维工程师的技术知识库，系统整理计算、网络、Linux 与硬件等基础设施知识，以及每一次故障排查和处理的经验。
          </p>
          <div class="home-actions">
            <a class="home-btn primary" href="/knowledge/">
              探索知识库
              <ArrowRight :size="16" :stroke-width="2.25" />
            </a>
            <a class="home-btn" href="/about">关于我</a>
          </div>
        </div>

        <aside class="home-terminal" aria-label="终端示意">
          <div class="home-terminal-chrome">
            <span class="dots" aria-hidden="true">
              <span class="dot red" /><span class="dot yellow" /><span class="dot green" />
            </span>
            <em>infralab@host:~</em>
          </div>
          <pre class="home-terminal-body"><code><span class="prompt">$</span> nvidia-smi -L
GPU 0: NVIDIA H200 (<span class="accent">UUID: GPU-a1b2…</span>)
GPU 1: NVIDIA H200 (<span class="accent">UUID: GPU-c3d4…</span>)

<span class="prompt">$</span> ibstat
CA 'mlx5_0'
      State: Active
      Physical state: LinkUp
      Rate: 400

<span class="prompt">$</span> echo <span class="accent">"Keep learning."</span>
Keep learning.</code></pre>
        </aside>
      </div>
    </section>

    <section class="home-fields" aria-labelledby="fields-title">
      <div class="home-section-head">
        <h2 id="fields-title">探索技术领域</h2>
        <a href="/knowledge/">全部分类 <ArrowRight :size="14" :stroke-width="2" /></a>
      </div>
      <div class="home-field-grid">
        <a v-for="field in fields" :key="field.href" :href="field.href" class="home-field">
          <span class="home-field-icon" aria-hidden="true">
            <component :is="field.icon" :size="18" :stroke-width="1.75" />
          </span>
          <div class="home-field-body">
            <strong class="home-field-title">{{ field.title }}</strong>
            <div class="home-field-tags">
              <span v-for="tag in field.tags" :key="tag">{{ tag }}</span>
            </div>
            <span class="home-field-link">浏览笔记 →</span>
          </div>
        </a>
      </div>
    </section>

    <section class="home-split" aria-label="更新与案例">
      <div class="home-split-col">
        <div class="home-section-head">
          <h2>最近更新</h2>
          <a href="/knowledge/">查看更多 <ArrowRight :size="14" :stroke-width="2" /></a>
        </div>
        <div v-if="recent.length" class="home-recent-list">
          <a v-for="article in recent" :key="article.url" :href="article.url" class="home-recent-row">
            <span class="home-recent-icon" aria-hidden="true">
              <FileText :size="15" :stroke-width="1.75" />
            </span>
            <strong>{{ article.title }}</strong>
            <span class="home-chip">{{ categoryLabel(article.category) }}</span>
            <time :datetime="article.date">{{ article.date }}</time>
          </a>
        </div>
        <p v-else class="home-empty-hint">暂无公开更新。</p>
      </div>

      <div class="home-split-col">
        <div class="home-section-head">
          <h2>故障案例</h2>
          <a href="/cases/">查看全部 <ArrowRight :size="14" :stroke-width="2" /></a>
        </div>
        <a class="home-case-card" href="/cases/">
          <span class="home-case-icon" aria-hidden="true">
            <TriangleAlert :size="18" :stroke-width="1.75" />
          </span>
          <div class="home-case-copy">
            <p>
              <strong>记录问题，沉淀经验。</strong>
              从现象、日志到根因与验证，把每一次排查与修复过程整理为可复用的工程笔记。
            </p>
          </div>
          <div class="home-case-art" aria-hidden="true">
            <span class="sheet sheet-a" />
            <span class="sheet sheet-b">
              <i /><i /><i />
            </span>
          </div>
        </a>
      </div>
    </section>
  </main>
</template>
