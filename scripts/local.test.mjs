import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdir, mkdtemp, readFile, writeFile, rm, unlink, access } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { syncLocalSource, relocateImports } from './local-source.mjs'

const testRoot = fileURLToPath(new URL('../.tools/local-tests/', import.meta.url))
async function fixture(run) {
  await mkdir(testRoot, { recursive: true })
  const root = await mkdtemp(path.join(testRoot, 'fixture-'))
  try {
    await mkdir(path.join(root, 'docs/knowledge'), { recursive: true })
    await mkdir(path.join(root, 'docs/.vitepress/dist'), { recursive: true })
    await mkdir(path.join(root, 'workbench/content/notes'), { recursive: true })
    await writeFile(path.join(root, 'docs/index.md'), '# 博客')
    await writeFile(path.join(root, 'docs/.vitepress/dist/leak.md'), '# 不应同步构建目录')
    await writeFile(path.join(root, 'workbench/content/notes/probe.md'), '# INFRALAB_PRIVATE_CONTENT 本机测试')
    await run(root)
  } finally {
    const relative = path.relative(testRoot, root)
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new Error('Unsafe cleanup path')
    await rm(root, { recursive: true, force: true })
  }
}

test('统一源目录合并两类内容，重复同步不改原文件且忽略构建产物', () => fixture(async root => {
  const original = await readFile(path.join(root, 'workbench/content/notes/probe.md'))
  assert.equal((await syncLocalSource(root)).files, 2)
  assert.equal((await syncLocalSource(root)).changed, 0)
  assert.deepEqual(await readFile(path.join(root, 'local/content/workspace/notes/probe.md')), original)
  assert.deepEqual(await readFile(path.join(root, 'workbench/content/notes/probe.md')), original)
  await assert.rejects(access(path.join(root, 'local/content/.vitepress')))
  await unlink(path.join(root, 'workbench/content/notes/probe.md'))
  assert.equal((await syncLocalSource(root)).changed, 1)
  await assert.rejects(access(path.join(root, 'local/content/workspace/notes/probe.md')))
}))

test('拒绝覆盖未标记的目录、保留路径冲突以及越界清理路径', () => fixture(async root => {
  await mkdir(path.join(root, 'local/content'), { recursive: true })
  const keep = path.join(root, 'local/content/user.md')
  await writeFile(keep, 'keep')
  await assert.rejects(syncLocalSource(root), /拒绝覆盖/)
  assert.equal(await readFile(keep, 'utf8'), 'keep')
  await unlink(keep)
  await syncLocalSource(root)
  const manifestPath = path.join(root, 'local/content/.infralab-generated.json')
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  manifest.files.push('../../docs/index.md')
  await writeFile(manifestPath, JSON.stringify(manifest))
  await assert.rejects(syncLocalSource(root), /非法生成路径/)
  assert.equal(await readFile(path.join(root, 'docs/index.md'), 'utf8'), '# 博客')
  await writeFile(manifestPath, JSON.stringify({ ...manifest, files: [] }))
  await mkdir(path.join(root, 'docs/workspace'))
  await writeFile(path.join(root, 'docs/workspace/index.md'), '# conflict')
  await assert.rejects(syncLocalSource(root), /保留路径/)
}))

test('Markdown 仅重定位脚本导入，正文和普通链接保持原样', () => {
  const source = '<script setup>\nimport Catalog from "../.vitepress/theme/Catalog.vue"\n</script>\n[文章](./gpu)\n正文 from "../example"'
  const transformed = relocateImports(source, path.join(testRoot, 'docs/knowledge/index.md'), path.join(testRoot, 'local/content/knowledge/index.md'))
  assert.ok(transformed.includes('../../../docs/.vitepress/theme/Catalog.vue'))
  assert.ok(transformed.includes('[文章](./gpu)'))
  assert.ok(transformed.includes('正文 from "../example"'))
})
