import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import { createRenderer, createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'

async function moduleUrl(file, replacements = {}) {
  const source = await readFile(new URL(file, import.meta.url), 'utf8')
  let { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } })
  for (const [from, to] of Object.entries(replacements)) outputText = outputText.replaceAll(`from '${from}'`, `from '${to}'`)
  return `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
}
const stateUrl = await moduleUrl('../docs/.vitepress/theme/data/filter-state.ts')
const { readFilters, writeFilters } = await import(stateUrl)
const composableUrl = await moduleUrl('../docs/.vitepress/theme/composables/useCatalogFilters.ts', {
  vue: import.meta.resolve('vue'), '../data/filter-state': stateUrl
})
const { useCatalogFilters } = await import(composableUrl)

test('筛选网址往返保留中文、特殊字符、无关参数和锚点', () => {
  const filters = { q: 'GPU & 日志 #1', category: '网络', tag: 'RoCE', sort: 'oldest' }
  const href = writeFilters('https://example.test/knowledge/?source=home&q=old&q=duplicate#全部笔记', filters)
  const url = new URL(href, 'https://example.test')
  assert.deepEqual(readFilters(url.search), filters)
  assert.equal(url.searchParams.getAll('q').length, 1)
  assert.equal(url.searchParams.get('source'), 'home')
  assert.equal(decodeURIComponent(url.hash), '#全部笔记')
  const reset = new URL(writeFilters(url.href, readFilters('')), url.origin)
  assert.equal(reset.search, '?source=home')
  assert.equal(reset.hash, url.hash)
})

test('非法排序回退默认；命令目录仅读写自己拥有的参数', () => {
  assert.equal(readFilters('?sort=invalid').sort, 'newest')
  const keys = ['q', 'category']
  const filters = readFilters('?q=journal&category=Linux&tag=keep&sort=oldest', keys)
  assert.deepEqual(filters, { q: 'journal', category: 'Linux', tag: '', sort: 'newest' })
  const url = new URL(writeFilters('https://example.test/commands/?tag=keep&sort=oldest', filters, keys), 'https://example.test')
  assert.equal(url.searchParams.get('tag'), 'keep')
  assert.equal(url.searchParams.get('sort'), 'oldest')
})

test('服务端渲染不访问浏览器对象', async () => {
  assert.equal(typeof window, 'undefined')
  await renderToString(createSSRApp({ setup() { useCatalogFilters(); return () => null } }))
})

test('挂载恢复、输入替换历史、返回恢复、跨页保护与卸载清理', () => {
  const originalWindow = globalThis.window
  const listeners = new Map()
  const historyState = { scrollPosition: 240 }
  const replacements = []
  const browser = {
    location: new URL('https://example.test/knowledge/?category=GPU&tag=巡检'),
    history: { state: historyState, replaceState(state, unused, href) {
      assert.equal(state, historyState)
      replacements.push(href)
      browser.location = new URL(href, browser.location)
    } },
    addEventListener(name, listener) { listeners.set(name, listener) },
    removeEventListener(name, listener) { if (listeners.get(name) === listener) listeners.delete(name) }
  }
  globalThis.window = browser
  const renderer = createRenderer({
    createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
    insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
    parentNode: () => null, nextSibling: () => null
  })
  let filters
  const app = renderer.createApp({ setup() { filters = useCatalogFilters(); return () => null } })
  try {
    app.mount({})
    assert.equal(filters.category.value, 'GPU')
    assert.equal(filters.tag.value, '巡检')
    assert.equal(replacements.length, 0)
    filters.q.value = '温度 NVIDIA'
    assert.equal(browser.location.searchParams.get('q'), '温度 NVIDIA')
    assert.equal(replacements.length, 1)
    browser.location = new URL('https://example.test/knowledge/?category=Linux&sort=oldest')
    listeners.get('popstate')()
    assert.equal(filters.category.value, 'Linux')
    assert.equal(filters.sort.value, 'oldest')
    assert.equal(filters.q.value, '')
    assert.equal(filters.tag.value, '')
    assert.equal(replacements.length, 1)
    filters.reset()
    assert.equal(browser.location.search, '')
    browser.location = new URL('https://example.test/commands/?q=ip')
    const count = replacements.length
    listeners.get('popstate')()
    filters.q.value = 'stale'
    assert.equal(replacements.length, count)
    app.unmount()
    assert.equal(listeners.size, 0)
  } finally {
    app.unmount()
    if (originalWindow === undefined) delete globalThis.window
    else globalThis.window = originalWindow
  }
})
