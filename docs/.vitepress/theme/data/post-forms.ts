export type CaseSections = {
  symptom: string
  envDevice: string
  envOs: string
  envDriver: string
  envChange: string
  triage: string
  rootCause: string
  solution: string
  lessons: string
}

export type CatalogKind = 'knowledge' | 'cases' | 'commands'

export function emptyCaseSections(): CaseSections {
  return {
    symptom: '',
    envDevice: '',
    envOs: '',
    envDriver: '',
    envChange: '',
    triage: '',
    rootCause: '待验证。',
    solution: '',
    lessons: ''
  }
}

export function composeCaseBody(sections: CaseSections): string {
  return [
    '## 现象',
    '',
    sections.symptom.trim(),
    '',
    '## 环境',
    '',
    '| 项目 | 内容 |',
    '| --- | --- |',
    `| 设备与型号 | ${sections.envDevice.trim()} |`,
    `| 操作系统与内核 | ${sections.envOs.trim()} |`,
    `| 驱动与固件 | ${sections.envDriver.trim()} |`,
    `| 近期变更 | ${sections.envChange.trim()} |`,
    '',
    '## 排查',
    '',
    sections.triage.trim(),
    '',
    '## 根因',
    '',
    sections.rootCause.trim() || '待验证。',
    '',
    '## 解决方案',
    '',
    sections.solution.trim(),
    '',
    '## 经验总结',
    '',
    sections.lessons.trim(),
    ''
  ].join('\n')
}

export function catalogFilename(title: string, date: string): string {
  const safe = title.trim().replace(/[<>:"/\\|?*\u0000-\u001f#%&\.]+/g, '-').replace(/-+/g, '-')
  const slug = Array.from(safe).slice(0, 70).join('').replace(/[. ]+$/g, '').replace(/^-+|-+$/g, '') || 'untitled'
  return `${date}-${slug}.md`
}

/** Build downloadable private Markdown without embedding the isolation sentinel literally. */
export function privateCatalogMarkdown(
  kind: CatalogKind,
  meta: {
    title: string
    description: string
    category: string
    tags: string[]
    date: string
    body: string
    extra?: Record<string, unknown>
  }
): string {
  const marker = ['INFRALAB', 'PRIVATE', 'CONTENT'].join('_')
  const heading = (meta.title.trim() || '未命名记录').replace(/[\r\n]+/g, ' ')
  const tags = meta.tags.filter(Boolean)
  const lines = [
    '---',
    `title: ${JSON.stringify(heading)}`,
    `description: ${JSON.stringify(meta.description.trim())}`,
    `date: ${meta.date}`,
    `category: ${JSON.stringify(meta.category.trim() || '')}`,
    `tags: ${JSON.stringify(tags)}`,
    `collection: ${kind}`,
    'entry: true',
    'private: true',
    `privateMarker: ${marker}`,
    '---',
    '',
    `# ${heading}`,
    ''
  ]
  if (meta.description.trim()) lines.push(meta.description.trim(), '')
  if (kind === 'commands' && meta.extra?.command) {
    lines.push('```bash', String(meta.extra.command), '```', '')
    if (meta.extra.requirement) lines.push(String(meta.extra.requirement), '')
  }
  lines.push(meta.body.trim(), '')
  return lines.join('\n')
}
