export interface Article {
  title: string
  description: string
  url: string
  date: string
  category: string
  tags: string[]
  featured: boolean
}

export function buildCatalog(pages: { url: string; frontmatter: Record<string, unknown> }[]): Article[] {
  return pages.filter(({ url }) => !/\/(?:index(?:\.html)?|template(?:\.html)?)?$/.test(url)).map(({ url, frontmatter }) => {
    const { title, description, category, date, tags = [] } = frontmatter
    if ([title, description, category].some(value => typeof value !== 'string' || !value.trim())) {
      throw new Error(`文章缺少 title、description 或 category：${url}`)
    }
    const day = date instanceof Date ? date.toISOString().slice(0, 10) : date
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)
      || Number.isNaN(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day) {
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
