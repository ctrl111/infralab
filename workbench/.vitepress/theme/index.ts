import type { Theme } from 'vitepress'
import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import PrivateCollection from './components/PrivateCollection.vue'
import NoteComposer from './components/NoteComposer.vue'
import OnlinePrivate from './components/OnlinePrivate.vue'
import PostReader from './components/PostReader.vue'
import './tokens.css'
import './style.css'
import '../../../docs/.vitepress/theme/editor.css'
import '../../../docs/.vitepress/theme/post-reader.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('PrivateCollection', PrivateCollection)
    app.component('NoteComposer', NoteComposer)
    app.component('OnlinePrivate', OnlinePrivate)
    app.component('PostReader', PostReader)
  }
} satisfies Theme
