import { defineConfigWithTheme } from 'vitepress'
import type { InfraLabThemeConfig } from '../../docs/.vitepress/config.mts'

export default defineConfigWithTheme<InfraLabThemeConfig>({
  srcDir: 'content',
  lang: 'zh-CN',
  title: '私人工作台 · InfraLab',
  description: '仅供本机使用的个人资料与写作空间。',
  appearance: true,
  cleanUrls: true,
  head: [
    ['link', { rel: 'preconnect', href: 'https://fonts.bunny.net' }],
    ['link', { rel: 'stylesheet', href: 'https://fonts.bunny.net/css?family=ibm-plex-mono:400,500|ibm-plex-sans:400,500,600|noto-sans-sc:400,500,600|noto-serif-sc:600|source-serif-4:600,650' }],
    ['meta', { name: 'robots', content: 'noindex, nofollow, noarchive' }],
    ['meta', { name: 'infralab-audience', content: 'INFRALAB_PRIVATE_CONTENT' }],
    ['script', {}, "try { if (!localStorage.getItem('vitepress-theme-appearance')) localStorage.setItem('vitepress-theme-appearance', 'light') } catch {}"]
  ],
  vite: {
    server: { host: '127.0.0.1', port: 5174, strictPort: true },
    preview: { host: '127.0.0.1', port: 4174, strictPort: true }
  },
  themeConfig: {
    // Local default; production build can override with INFRALAB_API.
    siteApi: process.env.INFRALAB_API || 'http://127.0.0.1:8787',
    workbenchApi: process.env.INFRALAB_API || 'http://127.0.0.1:8787',
    nav: [
      { text: '工作台', link: '/' },
      { text: '记录工具', link: '/compose' },
      { text: '使用说明', link: '/guide' }
    ],
    sidebar: [
      { text: '私人空间', items: [
        { text: '工作台', link: '/' },
        { text: '私密笔记', link: '/notes/' },
        { text: '文章草稿', link: '/drafts/' },
        { text: '故障复盘', link: '/incidents/' },
        { text: '资产记录', link: '/assets/' }
      ] },
      { text: '工具与说明', items: [
        { text: '生成 Markdown', link: '/compose' },
        { text: '线上私人记录', link: '/online' },
        { text: '阅读线上记录', link: '/read' },
        { text: '保存与备份', link: '/guide' }
      ] }
    ],
    search: { provider: 'local', options: { locales: { root: { translations: {
      button: { buttonText: '搜索私有资料', buttonAriaLabel: '搜索私有资料' },
      modal: { noResultsText: '没有找到相关记录', resetButtonTitle: '清空搜索', footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } }
    } } } } },
    outline: { label: '本页目录', level: [2, 3] },
    docFooter: { prev: '上一篇', next: '下一篇' },
    sidebarMenuLabel: '私人目录',
    skipToContentLabel: '跳到正文',
    returnToTopLabel: '回到顶部',
    darkModeSwitchLabel: '切换外观',
    darkModeSwitchTitle: '切换到深色模式',
    lightModeSwitchTitle: '切换到浅色模式'
  }
})
