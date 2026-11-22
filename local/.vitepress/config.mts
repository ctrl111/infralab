import { defineConfigWithTheme, type DefaultTheme } from 'vitepress'
import publicConfig from '../../docs/.vitepress/config.mts'
import privateConfig from '../../workbench/.vitepress/config.mts'

const workspaceSidebar = privateConfig.themeConfig!.sidebar as { text: string; items: { text: string; link: string }[] }[]

export default defineConfigWithTheme<DefaultTheme.Config & { workspaceBase?: string }>({
  ...publicConfig,
  srcDir: 'content',
  title: 'InfraLab',
  description: '技术博客、知识库与私人工作台的本机统一空间。',
  head: [...(publicConfig.head ?? []),
    ['meta', { name: 'robots', content: 'noindex, nofollow, noarchive' }],
    ['meta', { name: 'infralab-audience', content: 'INFRALAB_PRIVATE_CONTENT' }]
  ],
  vite: {
    ...publicConfig.vite,
    server: { host: '127.0.0.1', port: 5173, strictPort: true, fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**'] } },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true }
  },
  markdown: {
    ...publicConfig.markdown,
    config(md) {
      const render = md.renderer.rules.link_open
      md.renderer.rules.link_open = (tokens, index, options, env, self) => {
        const href = tokens[index].attrGet('href')
        if (env.relativePath?.replaceAll('\\', '/').startsWith('workspace/') && href?.startsWith('/') && !href.startsWith('//') && !href.startsWith('/workspace/')) {
          tokens[index].attrSet('href', `/workspace${href}`)
        }
        return render ? render(tokens, index, options, env, self) : self.renderToken(tokens, index, options)
      }
    }
  },
  themeConfig: {
    ...publicConfig.themeConfig,
    workspaceBase: '/workspace',
    nav: [
      ...(publicConfig.themeConfig!.nav ?? []),
      { text: '私人工作台', link: '/workspace/', activeMatch: '/workspace/' }
    ],
    sidebar: {
      '/workspace/': workspaceSidebar.map(group => ({ ...group, items: group.items.map(item => ({ ...item, link: `/workspace${item.link}` })) })),
      '/': publicConfig.themeConfig!.sidebar as []
    },
    search: { provider: 'local', options: { locales: { root: { translations: {
      button: { buttonText: '搜索全部内容', buttonAriaLabel: '搜索博客与私人资料' },
      modal: { noResultsText: '没有找到相关内容', resetButtonTitle: '清空搜索', footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } }
    } } } } },
    footer: { message: '本机统一空间 · 博客与私人资料', copyright: 'InfraLab · Local Edition' }
  }
})
