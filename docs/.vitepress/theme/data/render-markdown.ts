function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function isSafeImageUrl(url: string): boolean {
  return /^(https?:\/\/|\/)[^\s]*$/i.test(url)
}

function formatText(value: string): string {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" rel="noopener noreferrer" target="_blank">$1</a>')
}

function inline(value: string): string {
  const parts: string[] = []
  const pattern = /!\[([^\]]*)\]\((https?:[^)\s]+|\/[^)\s]*)\)/g
  let last = 0
  for (const match of value.matchAll(pattern)) {
    const index = match.index ?? 0
    parts.push(formatText(value.slice(last, index)))
    const alt = match[1]
    const url = match[2]
    if (isSafeImageUrl(url)) {
      parts.push(`<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}" loading="lazy">`)
    } else {
      parts.push(formatText(match[0]))
    }
    last = index + match[0].length
  }
  parts.push(formatText(value.slice(last)))
  return parts.join('')
}

function plainText(value: string): string {
  return value
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .trim()
}

export function slugifyHeading(text: string): string {
  const base = plainText(text)
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fff\- ]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64)
  return base || 'section'
}

export interface OutlineItem {
  id: string
  text: string
  level: 2 | 3
}

/** Collect h2/h3 anchors from markdown source for the reading outline. */
export function extractOutline(source: string): OutlineItem[] {
  const used = new Map<string, number>()
  const items: OutlineItem[] = []
  let inCode = false
  for (const line of source.replace(/\r\n/g, '\n').split('\n')) {
    if (line.startsWith('```')) {
      inCode = !inCode
      continue
    }
    if (inCode) continue
    const match = /^(#{2,3})\s+(.+)$/.exec(line)
    if (!match) continue
    const level = match[1].length as 2 | 3
    const text = plainText(match[2])
    if (!text) continue
    let id = slugifyHeading(text)
    const count = (used.get(id) || 0) + 1
    used.set(id, count)
    if (count > 1) id = `${id}-${count}`
    items.push({ id, text, level })
  }
  return items
}

function headingHtml(level: 1 | 2 | 3, text: string, id?: string): string {
  const attrs = id ? ` id="${escapeHtml(id)}"` : ''
  return `<h${level}${attrs}>${inline(text)}</h${level}>`
}

/** Minimal Markdown renderer for site-published posts. */
export function renderMarkdown(source: string): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const html: string[] = []
  let inCode = false
  let code: string[] = []
  let inUl = false
  let inOl = false
  let inQuote = false
  let inTable = false
  const used = new Map<string, number>()

  const closeLists = () => {
    if (inUl) { html.push('</ul>'); inUl = false }
    if (inOl) { html.push('</ol>'); inOl = false }
    if (inQuote) { html.push('</blockquote>'); inQuote = false }
    if (inTable) { html.push('</tbody></table>'); inTable = false }
  }

  const nextId = (text: string) => {
    let id = slugifyHeading(text)
    const count = (used.get(id) || 0) + 1
    used.set(id, count)
    if (count > 1) id = `${id}-${count}`
    return id
  }

  for (const line of lines) {
    if (line.startsWith('```')) {
      if (inCode) {
        html.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
        code = []
        inCode = false
      } else {
        closeLists()
        inCode = true
      }
      continue
    }
    if (inCode) { code.push(line); continue }

    if (/^\|.+\|$/.test(line)) {
      if (/^\|?\s*-/.test(line.replace(/\|/g, '|'))) continue
      const cells = line.split('|').slice(1, -1).map(cell => cell.trim())
      if (!inTable) {
        closeLists()
        html.push('<table><thead><tr>' + cells.map(cell => `<th>${inline(cell)}</th>`).join('') + '</tr></thead><tbody>')
        inTable = true
      } else {
        html.push('<tr>' + cells.map(cell => `<td>${inline(cell)}</td>`).join('') + '</tr>')
      }
      continue
    }

    if (/^(\*{3,}|-{3,}|_{3,})\s*$/.test(line)) {
      closeLists()
      html.push('<hr>')
      continue
    }

    if (/^> /.test(line)) {
      if (!inQuote) {
        closeLists()
        html.push('<blockquote>')
        inQuote = true
      }
      html.push(`<p>${inline(line.slice(2))}</p>`)
      continue
    }

    if (/^### /.test(line)) {
      closeLists()
      const text = line.slice(4)
      html.push(headingHtml(3, text, nextId(text)))
      continue
    }
    if (/^## /.test(line)) {
      closeLists()
      const text = line.slice(3)
      html.push(headingHtml(2, text, nextId(text)))
      continue
    }
    if (/^# /.test(line)) {
      closeLists()
      html.push(headingHtml(1, line.slice(2)))
      continue
    }
    if (/^[-*] /.test(line)) {
      if (!inUl) { closeLists(); html.push('<ul>'); inUl = true }
      html.push(`<li>${inline(line.slice(2))}</li>`)
      continue
    }
    if (/^\d+\. /.test(line)) {
      const text = line.replace(/^\d+\.\s+/, '')
      if (!inOl) { closeLists(); html.push('<ol>'); inOl = true }
      html.push(`<li>${inline(text)}</li>`)
      continue
    }
    if (!line.trim()) { closeLists(); continue }
    closeLists()
    html.push(`<p>${inline(line)}</p>`)
  }
  if (inCode) html.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
  closeLists()
  return html.join('\n')
}
