import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import PostReader from '../../../docs/.vitepress/theme/components/PostReader.vue'
import '../../../docs/.vitepress/theme/tokens.css'
import '../../../docs/.vitepress/theme/styles.css'
import '../../../docs/.vitepress/theme/home.css'
import '../../../docs/.vitepress/theme/about.css'
import '../../../docs/.vitepress/theme/catalog.css'
import '../../../docs/.vitepress/theme/comment.css'
import '../../../docs/.vitepress/theme/editor.css'
import '../../../docs/.vitepress/theme/command-manual.css'
import '../../../docs/.vitepress/theme/post-reader.css'
import '../../../docs/.vitepress/theme/search.css'
/* Must load last: defeats VitePress indigo brand assignment */
import '../../../docs/.vitepress/theme/brand.css'
import '../../../docs/.vitepress/theme/nav.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('PostReader', PostReader)
  }
} satisfies Theme
