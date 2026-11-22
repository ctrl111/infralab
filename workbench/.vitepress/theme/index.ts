import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import PrivateCollection from './components/PrivateCollection.vue'
import NoteComposer from './components/NoteComposer.vue'
import './tokens.css'
import './style.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('PrivateCollection', PrivateCollection)
    app.component('NoteComposer', NoteComposer)
  }
} satisfies Theme
