import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import './styles.css'
import './home.css'
import './about.css'
import './catalog.css'

export default { extends: DefaultTheme, Layout } satisfies Theme
