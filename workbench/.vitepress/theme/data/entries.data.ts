import { createContentLoader } from 'vitepress'
import { isCollection, type PrivateEntry } from './collections'
import { normalizeRecordDate } from './records'

declare const data: PrivateEntry[]
export { data }

export default createContentLoader(['notes/**/*.md', 'drafts/**/*.md', 'incidents/**/*.md', 'assets/**/*.md', 'workspace/notes/**/*.md', 'workspace/drafts/**/*.md', 'workspace/incidents/**/*.md', 'workspace/assets/**/*.md'], {
  transform(pages): PrivateEntry[] {
    return pages.filter(({ frontmatter }) => frontmatter.entry === true).map(({ url, frontmatter }) => {
      if (typeof frontmatter.title !== 'string' || !frontmatter.title.trim() || !isCollection(frontmatter.collection)) {
        throw new Error(`私有记录缺少有效 title/collection：${url}`)
      }
      const date = normalizeRecordDate(frontmatter.date)
      if (!date) throw new Error(`私有记录日期无效，请使用 YYYY-MM-DD：${url}`)
      return { title: frontmatter.title.trim(), url, date, collection: frontmatter.collection }
    }).sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url))
  }
})
