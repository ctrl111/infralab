import assert from 'node:assert/strict'
import { test } from 'node:test'
import ts from 'typescript'
import { readFile } from 'node:fs/promises'

// Exercise the same pure TypeScript module used by the build and browser.
const source = await readFile(new URL('../docs/.vitepress/theme/data/catalog.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } })
const { buildCatalog, filterArticles, matchesQuery } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const page = (url, extra = {}) => ({ url, frontmatter: { title: 'GPU 巡检', description: '记录设备基线', category: 'GPU', date: '2026-11-22', tags: ['巡检', 'NVIDIA'], ...extra } })

test('目录排除索引和模板，收录嵌套文章并按日期稳定排序', () => {
  const articles = buildCatalog([
    { url: '/knowledge/', frontmatter: {} }, { url: '/cases/index.html', frontmatter: {} },
    { url: '/cases/template', frontmatter: {} }, { url: '/cases/template.html', frontmatter: {} },
    page('/knowledge/gpu/older', { date: '2024-02-29' }), page('/knowledge/new')
  ])
  assert.deepEqual(articles.map(item => item.url), ['/knowledge/new', '/knowledge/gpu/older'])
})

test('缺失日期、越界日期、空标题、错误标签均使构建失败', () => {
  for (const extra of [{ date: undefined }, { date: '2026-02-30' }, { date: '2026-13-01' }, { date: '11/22/2026' }, { title: ' ' }, { tags: 'GPU' }, { tags: [42] }, { tags: [' '] }]) {
    assert.throws(() => buildCatalog([page('/knowledge/bad', extra)]), /文章/)
  }
  assert.deepEqual(buildCatalog([page('/knowledge/good', { tags: ['GPU', ' GPU '] })])[0].tags, ['GPU'])
})

test('多词搜索忽略大小写与全角字符，并组合分类、标签和排序', () => {
  const articles = buildCatalog([page('/knowledge/one'), page('/knowledge/two', { date: '2026-11-21' }), page('/knowledge/linux', { title: 'Linux 日志', category: 'Linux', tags: ['排查'] })])
  assert.equal(matchesQuery(' ＧＰＵ  nViDiA ', ['GPU 巡检', 'NVIDIA']), true)
  assert.deepEqual(filterArticles(articles, 'GPU NVIDIA', 'GPU', '巡检', 'oldest').map(item => item.url), ['/knowledge/two', '/knowledge/one'])
  assert.equal(filterArticles(articles, '', 'Linux', '巡检', 'newest').length, 0)
  assert.equal(filterArticles(articles, '不存在', '', '', 'newest').length, 0)
  assert.equal(filterArticles(articles, '', '', '', 'newest').length, 3)
  assert.equal(articles[0].date, '2026-11-22')
})
