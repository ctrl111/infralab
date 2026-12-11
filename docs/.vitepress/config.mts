import { defineConfigWithTheme, type DefaultTheme } from 'vitepress'
import tailwindcss from '@tailwindcss/vite'
import { CATALOG_CATEGORIES } from './theme/data/catalog-categories'

export type InfraLabThemeConfig = DefaultTheme.Config & {
  siteApi?: string
  commentApi?: string
  workbenchApi?: string
  workspaceBase?: string
}

const knowledgeCategoryItems = CATALOG_CATEGORIES.map(category => ({
  text: category,
  link: `/knowledge/?category=${encodeURIComponent(category)}`
}))

export default defineConfigWithTheme<InfraLabThemeConfig>({
  lang: 'zh-CN',
  title: 'InfraLab',
  description: 'GPU 服务器、高速网络与 Linux 运维的个人技术笔记。从基础设施到问题根因，记录可复用的工程实践。',
  cleanUrls: true,
  appearance: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.bunny.net' }],
    ['link', { rel: 'stylesheet', href: 'https://fonts.bunny.net/css?family=inter:400,500,600,700|jetbrains-mono:400,500|noto-sans-sc:400,500,600' }],
    ['meta', { name: 'theme-color', content: '#F8FAFC' }],
    // Migrate the original dark prototype once, then retain user choices.
    // Run before VitePress's native appearance script to prevent a dark flash.
    ['script', { id: 'infralab-appearance' }, "try { if (!localStorage.getItem('infralab-light-edition')) { localStorage.setItem('vitepress-theme-appearance', 'light'); localStorage.setItem('infralab-light-edition', '1') } } catch {}"]
  ],
  vite: {
    plugins: [tailwindcss()],
    server: {
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/workbench/**', '**/local/**'] }
    }
  },
  markdown: { lineNumbers: true },
  themeConfig: {
    // Local default; production build can override with INFRALAB_API.
    siteApi: process.env.INFRALAB_API || 'http://127.0.0.1:8787',
    logo: '/favicon.svg',
    siteTitle: 'InfraLab',
    nav: [
      { text: '首页', link: '/' },
      { text: '知识库', link: '/knowledge/', activeMatch: '/knowledge/' },
      { text: '故障案例', link: '/cases/', activeMatch: '/cases/' },
      { text: '命令手册', link: '/commands/', activeMatch: '/commands/' },
      { text: '关于', link: '/about' }
    ],
    sidebar: [
      {
        text: '知识库',
        collapsed: false,
        items: [
          { text: '全部文章', link: '/knowledge/' },
          ...knowledgeCategoryItems
        ]
      },
      {
        text: '故障案例',
        collapsed: false,
        items: [
          { text: '全部案例', link: '/cases/' },
          { text: '记录模板', link: '/cases/template' }
        ]
      },
      {
        text: '命令手册',
        collapsed: false,
        items: [
          { text: '全部命令', link: '/commands/' }
        ]
      }
    ],
    search: { provider: 'local', options: { locales: { root: { translations: {
      button: { buttonText: '搜索…', buttonAriaLabel: '搜索文档（Ctrl + K）' },
      modal: { noResultsText: '没有找到相关文档', resetButtonTitle: '清空搜索', footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } }
    } } } } },
    outline: { label: '本页目录', level: [2, 3] },
    docFooter: { prev: '上一篇', next: '下一篇' },
    returnToTopLabel: '回到顶部',
    skipToContentLabel: '跳到正文',
    sidebarMenuLabel: '分类导航',
    darkModeSwitchLabel: '切换外观',
    darkModeSwitchTitle: '切换到深色模式',
    lightModeSwitchTitle: '切换到浅色模式',
    socialLinks: [{ icon: 'github', link: 'https://github.com/ctrl111/infralab' }],
    footer: { message: '记录基础设施，沉淀工程实践。', copyright: 'InfraLab · Built with Vue & VitePress' }
  }
})
