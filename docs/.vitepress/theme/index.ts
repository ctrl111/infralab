import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import './styles.css'
import './home.css'
import './about.css'
import './catalog.css'
import './comment.css'
import './editor.css'
import './post-reader.css'

export default { extends: DefaultTheme, Layout } satisfies Theme
