import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { auditPublic, sourceProblem } from './check-public.mjs'

test('拒绝私有/草稿元数据，允许正文讨论 private 关键字', () => {
  for (const flag of ['private: true', 'draft: true', 'visibility: "private"']) {
    assert.ok(sourceProblem(`---\n${flag}\n---\n秘密内容`, 'note.md'))
  }
  assert.equal(sourceProblem('# 笔记\n\nprivate: true 是一种元数据。', 'article.md'), null)
})

test('拒绝跨目录导入、Markdown include 与私有资源引用', () => {
  for (const content of [
    'import data from "../../workbench/content/assets.json"',
    'const x = import("../../workbench/data.ts")',
    '<!--@include: ../../workbench/content/note.md-->',
    '<img src="/workbench/diagram.svg">',
    'import data from "../../local/content/notes.ts"',
    '<a href="/workspace/notes/">私人资料</a>'
  ]) assert.ok(sourceProblem(content, 'page.vue'))
  assert.equal(sourceProblem('import x from "./components/ArticleCard.vue"', 'theme.ts'), null)
})

test('拒绝私有文件、搜索索引、资源中的隔离标记', async () => {
  const testRoot = fileURLToPath(new URL('../.tools/privacy-tests/', import.meta.url))
  await mkdir(testRoot, { recursive: true })
  const fixture = await mkdtemp(path.join(testRoot, 'fixture-'))
  try {
    await writeFile(path.join(fixture, 'index.html'), '<h1>公开博客</h1>')
    assert.equal(await auditPublic(fixture, 'output'), 1)
    await writeFile(path.join(fixture, 'search-index.js'), 'const text = "INFRALAB_PRIVATE_CONTENT"')
    await assert.rejects(auditPublic(fixture, 'output'), /构建产物含私有内容标记/)
    await assert.rejects(auditPublic(fixture, 'source'), /发现私有内容标记/)
  } finally {
    const relative = path.relative(testRoot, fixture)
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Unsafe cleanup path')
    await rm(fixture, { recursive: true, force: true })
  }
})
