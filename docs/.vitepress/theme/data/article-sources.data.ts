import { createContentLoader } from 'vitepress'

export interface ArticleSource {
  collection: 'knowledge' | 'cases'
  slug: string
  title: string
  description: string
  date: string
  category: string
  tags: string[]
  featured: boolean
  body: string
  url: string
}

declare const data: Record<string, ArticleSource>
export { data }

function stripFrontmatter(src: string): string {
  const text = src.replace(/^\uFEFF/, '')
  if (!text.startsWith('---')) return text.trim()
  const match = text.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)
  if (!match) return text.trim()
  return text.slice(match[0].length).trim()
}

function stripLeadingTitle(body: string, title: string): string {
  const escaped = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return body.replace(new RegExp(`^#\\s+${escaped}\\s*\\r?\\n+`), '').trim()
}

function pathKey(url: string): string | null {
  const clean = url.replace(/\.html$/i, '').replace(/\/+/g, '/').replace(/^\//, '').replace(/\/$/, '')
  const match = clean.match(/^(knowledge|cases)\/([^/]+)$/)
  if (!match || match[2] === 'index' || match[2] === 'template' || match[2] === 'write') return null
  return `${match[1]}/${match[2]}`
}

export default createContentLoader(['knowledge/**/*.md', 'cases/**/*.md'], {
  includeSrc: true,
  transform(pages) {
    const map: Record<string, ArticleSource> = {}
    for (const page of pages) {
      const key = pathKey(page.url)
      if (!key) continue
      const [collection, slug] = key.split('/') as ['knowledge' | 'cases', string]
      const fm = page.frontmatter || {}
      const title = typeof fm.title === 'string' ? fm.title.trim() : slug
      const description = typeof fm.description === 'string' ? fm.description.trim() : ''
      const category = typeof fm.category === 'string' ? fm.category.trim() : '其他'
      const date = (() => {
        if (fm.date instanceof Date && !Number.isNaN(fm.date.getTime())) {
          const y = fm.date.getFullYear()
          const m = String(fm.date.getMonth() + 1).padStart(2, '0')
          const d = String(fm.date.getDate()).padStart(2, '0')
          return `${y}-${m}-${d}`
        }
        if (typeof fm.date === 'string') {
          const day = fm.date.trim().slice(0, 10)
          return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : ''
        }
        return ''
      })()
      const tags = Array.isArray(fm.tags)
        ? [...new Set(fm.tags.map(tag => String(tag).trim()).filter(Boolean))]
        : []
      const body = stripLeadingTitle(stripFrontmatter(page.src || ''), title)
      map[key] = {
        collection,
        slug,
        title,
        description,
        date,
        category,
        tags,
        featured: fm.featured === true,
        body,
        url: page.url
      }
    }
    return map
  }
})
