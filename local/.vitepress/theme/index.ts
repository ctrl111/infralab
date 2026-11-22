import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import PrivateCollection from '../../../workbench/.vitepress/theme/components/PrivateCollection.vue'
import NoteComposer from '../../../workbench/.vitepress/theme/components/NoteComposer.vue'
import '../../../docs/.vitepress/theme/styles.css'
import '../../../docs/.vitepress/theme/home.css'
import '../../../docs/.vitepress/theme/about.css'
import '../../../docs/.vitepress/theme/catalog.css'
import '../../../workbench/.vitepress/theme/style.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('PrivateCollection', PrivateCollection)
    app.component('NoteComposer', NoteComposer)
  }
} satisfies Theme
