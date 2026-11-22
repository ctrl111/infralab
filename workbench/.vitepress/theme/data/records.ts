import type { CollectionKey, PrivateEntry } from './collections'

const sections: Record<CollectionKey, string> = {
  notes: '## 背景\n\n## 笔记\n\n## 待验证的问题\n\n## 参考资料',
  drafts: '## 想解决的问题\n\n## 环境与前提\n\n## 正文\n\n## 验证结果\n\n## 发布前检查\n\n- [ ] 核对技术细节\n- [ ] 脱敏设备、日志和业务信息\n- [ ] 检查引用与图片\n- [ ] 补充公开文章元数据',
  incidents: '## 现象\n\n## 环境\n\n## 排查\n\n## 根因\n\n待验证。\n\n## 解决方案\n\n## 经验总结',
  assets: '## 设备信息\n\n| 项目 | 记录 |\n| --- | --- |\n| 设备别名 | |\n| 型号与序列号 | |\n| 所在位置 | |\n| 操作系统 | |\n| 驱动与固件 | |\n\n## 维护记录\n\n## 参考资料\n\n不在此记录密码、私钥或访问令牌。'
}

export function normalizeRecordDate(value: unknown): string | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null
    value = value.toISOString().slice(0, 10)
  }
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const time = Date.parse(value)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value ? value : null
}

export function recordMarkdown(kind: CollectionKey, title: string, body: string, date: string): string {
  const heading = (title.trim() || '未命名记录').replace(/[\r\n]+/g, ' ')
  return [
    '---', `title: ${JSON.stringify(heading)}`, `date: ${date}`, `collection: ${kind}`,
    'entry: true', 'private: true', 'privateMarker: INFRALAB_PRIVATE_CONTENT', '---', '',
    `# ${heading}`, '', body.trim(), '', sections[kind], ''
  ].join('\n')
}

export function recordFilename(title: string, date: string): string {
  const safe = title.trim().replace(/[<>:"/\\|?*\u0000-\u001f#%]/g, '-')
  const slug = Array.from(safe).slice(0, 70).join('').replace(/[. ]+$/g, '') || 'untitled'
  return `${date}-${slug}.md`
}

export function filterPrivateEntries(entries: PrivateEntry[], query: string, sort: string): PrivateEntry[] {
  const terms = query.normalize('NFKC').toLowerCase().trim().split(/\s+/)
  return entries.filter(entry => {
    const text = `${entry.title} ${entry.date}`.normalize('NFKC').toLowerCase()
    return terms.every(term => text.includes(term))
  }).sort((a, b) => (sort === 'oldest' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)) || a.url.localeCompare(b.url))
}
