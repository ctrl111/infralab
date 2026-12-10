export interface Article {
  title: string
  description: string
  url: string
  date: string
  category: string
  tags: string[]
  featured: boolean
  private?: boolean
}

/** Normalize frontmatter / API dates for `<input type="date">` (YYYY-MM-DD). */
export function normalizeDateInput(value: unknown, fallback = ''): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear()
    const m = String(value.getMonth() + 1).padStart(2, '0')
    const d = String(value.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return normalizeDateInput(new Date(value), fallback)
  }
  if (typeof value !== 'string') return fallback
  const raw = value.trim()
  if (!raw) return fallback
  const day = raw.slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day
  const parsed = new Date(raw)
  if (!Number.isNaN(parsed.getTime())) return normalizeDateInput(parsed, fallback)
  return fallback
}

export function buildCatalog(pages: { url: string; frontmatter: Record<string, unknown> }[]): Article[] {
  return pages.filter(({ url }) => !/\/(?:index(?:\.html)?|template(?:\.html)?|write(?:\.html)?)?$/.test(url)).map(({ url, frontmatter }) => {
    const { title, description, category, date, tags = [] } = frontmatter
    if ([title, description, category].some(value => typeof value !== 'string' || !value.trim())) {
      throw new Error(`文章缺少 title、description 或 category：${url}`)
    }
    const day = normalizeDateInput(date)
    if (!day || Number.isNaN(Date.parse(day))) {
      throw new Error(`文章日期无效，请使用 YYYY-MM-DD：${url}`)
    }
    if (!Array.isArray(tags) || tags.some(tag => typeof tag !== 'string' || !tag.trim())) {
      throw new Error(`文章 tags 必须为非空字符串数组：${url}`)
    }
    return {
      title: (title as string).trim(), description: (description as string).trim(),
      category: (category as string).trim(), date: day, url,
      tags: [...new Set((tags as string[]).map(tag => tag.trim()))],
      featured: frontmatter.featured === true
    }
  }).sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url))
}

export function matchesQuery(query: string, fields: string[]): boolean {
  const text = fields.join(' ').normalize('NFKC').toLocaleLowerCase()
  return query.normalize('NFKC').toLocaleLowerCase().trim().split(/\s+/).every(term => text.includes(term))
}

export function filterArticles(articles: Article[], query: string, category: string, tag: string, sort: string): Article[] {
  return articles.filter(article => (!category || article.category === category)
    && (!tag || article.tags.includes(tag))
    && matchesQuery(query, [article.title, article.description, article.category, ...article.tags]))
    .sort((a, b) => (sort === 'oldest' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)) || a.url.localeCompare(b.url))
}
