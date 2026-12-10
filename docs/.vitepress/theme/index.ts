import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import './tokens.css'
import './styles.css'
import './home.css'
import './about.css'
import './catalog.css'
import './comment.css'
import './editor.css'
import './command-manual.css'
import './post-reader.css'
import './search.css'
/* Must load last: defeats VitePress indigo brand assignment */
import './brand.css'
/* Absolute last: lock identical nav chrome on every route */
import './nav.css'

export default { extends: DefaultTheme, Layout } satisfies Theme
