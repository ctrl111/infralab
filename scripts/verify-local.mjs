import assert from 'node:assert/strict'
import { access, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import MiniSearch from 'minisearch'

const root = fileURLToPath(new URL('../local/.vitepress/dist/', import.meta.url))
const files = (await readdir(root, { recursive: true })).map(file => file.replaceAll('\\', '/'))
const pages = files.filter(file => file.endsWith('.html'))
const html = new Map(await Promise.all(pages.map(async file => [file, await readFile(path.join(root, file), 'utf8')])))
for (const required of ['index.html', 'knowledge/index.html', 'workspace/index.html', 'workspace/compose.html', 'workspace/guide.html', 'workspace/notes/index.html']) assert.ok(html.has(required), `缺少统一站点页面：${required}`)
let links = 0
for (const [file, content] of html) {
  assert.ok(content.includes('INFRALAB_PRIVATE_CONTENT'), `本机页面缺少私有产物标记：${file}`)
  assert.ok(content.includes('noindex'), `本机页面缺少 noindex：${file}`)
  for (const [, raw] of content.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(raw)) continue
    const url = new URL(raw.replaceAll('&amp;', '&'), `https://infralab.invalid/${file}`)
    let relative = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    if (relative.endsWith('/') || !relative) relative += 'index.html'
    else if (!path.posix.extname(relative)) relative += '.html'
    const target = path.resolve(root, relative)
    const check = path.relative(root, target)
    assert.ok(!check.startsWith('..') && !path.isAbsolute(check), `越界链接：${file} -> ${raw}`)
    await access(target).catch(() => { throw new Error(`统一站点链接不存在：${file} -> ${raw}`) })
    if (url.hash && html.has(relative)) {
      const ids = [...html.get(relative).matchAll(/\bid="([^"]+)"/g)].map(match => match[1])
      assert.ok(ids.includes(decodeURIComponent(url.hash.slice(1))), `锚点不存在：${file} -> ${raw}`)
    }
    links++
  }
}
assert.ok(html.get('index.html').includes('href="/workspace/"'), '博客缺少私人工作台导航')
assert.ok(html.get('workspace/index.html').includes('href="/workspace/compose"'), '工作台的新建记录入口错误')
assert.ok(html.get('workspace/guide.html').includes('href="/workspace/compose"'), '私人 Markdown 链接未重写')
const indexFile = files.find(file => file.includes('@localSearchIndexroot') && file.endsWith('.js'))
assert.ok(indexFile, '缺少统一搜索索引')
const data = (await import(pathToFileURL(path.join(root, indexFile)).href)).default
const search = MiniSearch.loadJSON(data, { fields: ['title', 'titles', 'text'], storeFields: ['title', 'titles'], searchOptions: { fuzzy: 0.2, prefix: true } })
assert.ok(search.search('GPU').some(result => result.id.startsWith('/knowledge/')), '统一搜索缺少博客内容')
assert.ok(search.search('Markdown').some(result => result.id.startsWith('/workspace/')), '统一搜索缺少私人工作台内容')
console.log(JSON.stringify({ pages: pages.length, checkedLinks: links, searchDocuments: search.documentCount, unifiedSearch: true }, null, 2))
