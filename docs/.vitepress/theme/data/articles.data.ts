import { createContentLoader } from 'vitepress'
import { buildCatalog, type Article } from './catalog'
export type { Article } from './catalog'

declare const data: Article[]
export { data }

export default createContentLoader('knowledge/**/*.md', { transform: buildCatalog })
