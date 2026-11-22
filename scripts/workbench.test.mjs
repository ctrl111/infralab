import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import { createMarkdownRenderer } from 'vitepress'
import { ref } from 'vue'

async function loadModule(file) {
  const source = await readFile(new URL(file, import.meta.url), 'utf8')
  const result = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } })
  const code = result.outputText.replaceAll("from 'vue'", `from '${import.meta.resolve('vue')}'`)
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
}
const { normalizeRecordDate, recordMarkdown, recordFilename, filterPrivateEntries } = await loadModule('../workbench/.vitepress/theme/data/records.ts')
const { useDownloadConfirmation } = await loadModule('../workbench/.vitepress/theme/composables/useDownloadConfirmation.ts')
const markdownRenderer = await createMarkdownRenderer(process.cwd())

test('发起下载不视为保存，确认仅对应下载时的内容', () => {
  const markdown = ref('版本一')
  const state = useDownloadConfirmation(markdown)
  assert.equal(state.confirm(), false)
  state.request(markdown.value)
  assert.equal(state.isConfirmed.value, false)
  assert.equal(state.canConfirm.value, true)
  markdown.value = '版本二'
  assert.equal(state.canConfirm.value, false)
  assert.equal(state.confirm(), false)
  state.request(markdown.value)
  assert.equal(state.confirm(), true)
  assert.equal(state.isConfirmed.value, true)
  assert.equal(state.canConfirm.value, false)
  markdown.value = '版本三'
  assert.equal(state.isConfirmed.value, false)
  markdown.value = '版本二'
  assert.equal(state.isConfirmed.value, true)
})

test('四类记录保留私有标记，特殊标题不会改变 YAML 元数据', () => {
  for (const kind of ['notes', 'drafts', 'incidents', 'assets']) {
    const title = '设备: "测试"\nprivate: false'
    const output = recordMarkdown(kind, title, '正文\n\n---\n保留原始观察', '2026-11-22')
    const env = {}
    markdownRenderer.render(output, env)
    const { frontmatter: data, content } = env
    assert.equal(data.title, '设备: "测试" private: false')
    assert.equal(data.collection, kind)
    assert.equal(data.entry, true)
    assert.equal(data.private, true)
    assert.equal(data.privateMarker, 'INFRALAB_PRIVATE_CONTENT')
    assert.equal(normalizeRecordDate(data.date), '2026-11-22')
    assert.ok(content.includes('正文\n\n---\n保留原始观察'))
    assert.match(content, /## /)
  }
})

test('记录日期拒绝缺失值与不存在的日期，接受闰日', () => {
  for (const date of [null, undefined, '', 0, '2026-02-29', '2026-02-30', '2026-13-01', '2026/11/22', new Date('invalid')]) {
    assert.equal(normalizeRecordDate(date), null)
  }
  assert.equal(normalizeRecordDate('2024-02-29'), '2024-02-29')
  assert.equal(normalizeRecordDate(new Date('2026-11-22T00:00:00Z')), '2026-11-22')
})

test('下载文件名处理非法字符、截断后的尾点和 Unicode 字符', () => {
  assert.equal(recordFilename('记录:/\\?*<>|#%', '2026-11-22'), '2026-11-22-记录----------.md')
  assert.equal(recordFilename(' ', '2026-11-22'), '2026-11-22-untitled.md')
  const name = recordFilename('a'.repeat(69) + '.尾部', '2026-11-22')
  assert.equal(name, '2026-11-22-' + 'a'.repeat(69) + '.md')
  assert.equal(recordFilename('🙂'.repeat(71), '2026-11-22'), '2026-11-22-' + '🙂'.repeat(70) + '.md')
})

test('私人记录支持多词、日期、全角搜索和排序，不修改原数据', () => {
  const entries = [
    { title: 'GPU 巡检', date: '2026-11-22', url: '/notes/new', collection: 'notes' },
    { title: 'GPU 巡检基线', date: '2026-11-21', url: '/notes/old', collection: 'notes' },
    { title: 'Linux 日志', date: '2026-11-20', url: '/notes/linux', collection: 'notes' }
  ]
  assert.deepEqual(filterPrivateEntries(entries, 'ｇｐｕ 巡检', 'oldest').map(entry => entry.url), ['/notes/old', '/notes/new'])
  assert.equal(filterPrivateEntries(entries, '2026-11-22', 'newest').length, 1)
  assert.equal(filterPrivateEntries(entries, '不存在', 'newest').length, 0)
  assert.equal(filterPrivateEntries(entries, '', 'newest').length, 3)
  assert.equal(entries[0].url, '/notes/new')
})
