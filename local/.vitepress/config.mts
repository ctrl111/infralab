import { defineConfigWithTheme } from 'vitepress'
import publicConfig, { type InfraLabThemeConfig } from '../../docs/.vitepress/config.mts'

export default defineConfigWithTheme<InfraLabThemeConfig>({
  ...publicConfig,
  srcDir: 'content',
  title: 'InfraLab',
  description: '技术博客、知识库与命令手册的本机统一空间。',
  head: [...(publicConfig.head ?? []),
    ['meta', { name: 'robots', content: 'noindex, nofollow, noarchive' }]
  ],
  vite: {
    ...publicConfig.vite,
    server: { host: '127.0.0.1', port: 5173, strictPort: true, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**'] } },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true }
  },
  themeConfig: {
    ...publicConfig.themeConfig,
    // Explicit peer nav — no private workbench entry.
    nav: [
      { text: '首页', link: '/' },
      { text: '知识库', link: '/knowledge/', activeMatch: '/knowledge/' },
      { text: '故障案例', link: '/cases/', activeMatch: '/cases/' },
      { text: '命令手册', link: '/commands/', activeMatch: '/commands/' },
      { text: '关于', link: '/about' }
    ],
    sidebar: publicConfig.themeConfig!.sidebar,
    search: { provider: 'local', options: { locales: { root: { translations: {
      button: { buttonText: '搜索…', buttonAriaLabel: '搜索文档（Ctrl + K）' },
      modal: { noResultsText: '没有找到相关文档', resetButtonTitle: '清空搜索', footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } }
    } } } } },
    footer: { message: '本机统一空间', copyright: 'InfraLab · Local Edition' }
  }
})
