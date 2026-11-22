import assert from 'node:assert/strict'
import { access, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import MiniSearch from 'minisearch'

const root = fileURLToPath(new URL('../docs/.vitepress/dist/', import.meta.url))
const files = (await readdir(root, { recursive: true })).map(file => file.replaceAll('\\', '/'))
const pages = files.filter(file => file.endsWith('.html'))
assert.ok(pages.includes('index.html') && pages.includes('404.html'), '缺少首页或 404 页面，请先构建')
const htmlPages = new Map(await Promise.all(pages.map(async file => [file, await readFile(path.join(root, file), 'utf8')])))
const decodeAttribute = value => value.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'")
let links = 0
let anchors = 0

for (const [file, html] of htmlPages) {
  for (const [, raw] of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const href = decodeAttribute(raw)
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) continue
    const url = new URL(href, `https://infralab.invalid/${file}`)
    const pathname = decodeURIComponent(url.pathname)
    let relative = pathname.replace(/^\/+/, '')
    if (pathname.endsWith('/')) relative += 'index.html'
    else if (!path.posix.extname(relative)) relative += '.html'
    const target = path.resolve(root, relative)
    const withinRoot = path.relative(root, target)
    assert.ok(!withinRoot.startsWith('..') && !path.isAbsolute(withinRoot), `链接超出产物目录：${file} -> ${raw}`)
    await access(target).catch(() => { throw new Error(`链接或资源不存在：${file} -> ${raw}`) })
    links++
    if (url.hash && htmlPages.has(relative)) {
      const anchor = decodeURIComponent(url.hash.slice(1))
      const ids = [...htmlPages.get(relative).matchAll(/\bid="([^"]+)"/g)].map(match => decodeAttribute(match[1]))
      assert.ok(ids.includes(anchor), `页内锚点不存在：${file} -> ${raw}`)
      anchors++
    }
  }
}

const searchFiles = files.filter(file => file.includes('@localSearchIndexroot') && file.endsWith('.js'))
assert.equal(searchFiles.length, 1, '必须生成且仅生成一个中文本地搜索索引')
const indexData = (await import(pathToFileURL(path.join(root, searchFiles[0])).href)).default
const search = MiniSearch.loadJSON(indexData, {
  fields: ['title', 'titles', 'text'], storeFields: ['title', 'titles'],
  searchOptions: { fuzzy: 0.2, prefix: true }
})
const searchResults = Object.fromEntries(['GPU', 'BlueField', '巡检', '故障', '日志'].map(query => {
  const count = search.search(query).length
  assert.ok(count > 0, `本地搜索没有找到预期内容：${query}`)
  return [query, count]
}))
console.log(JSON.stringify({ pages: pages.length, linksAndAssets: links, anchors, searchDocuments: search.documentCount, searchResults }, null, 2))
