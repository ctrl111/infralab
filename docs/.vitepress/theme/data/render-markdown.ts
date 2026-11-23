function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function inline(value: string): string {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" rel="noopener noreferrer" target="_blank">$1</a>')
}

/** Minimal Markdown renderer for site-published posts. */
export function renderMarkdown(source: string): string {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const html: string[] = []
  let inCode = false
  let code: string[] = []
  let inUl = false
  let inTable = false

  const closeLists = () => {
    if (inUl) { html.push('</ul>'); inUl = false }
    if (inTable) { html.push('</tbody></table>'); inTable = false }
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

    if (/^### /.test(line)) { closeLists(); html.push(`<h3>${inline(line.slice(4))}</h3>`); continue }
    if (/^## /.test(line)) { closeLists(); html.push(`<h2>${inline(line.slice(3))}</h2>`); continue }
    if (/^# /.test(line)) { closeLists(); html.push(`<h1>${inline(line.slice(2))}</h1>`); continue }
    if (/^[-*] /.test(line)) {
      if (!inUl) { closeLists(); html.push('<ul>'); inUl = true }
      html.push(`<li>${inline(line.slice(2))}</li>`)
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
