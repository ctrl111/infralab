#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const apiBase = (process.env.INFRALAB_API ?? '').replace(/\/+$/, '')
const token = process.env.INFRALAB_ADMIN_TOKEN ?? ''

if (!apiBase || !token) {
  console.error('请设置环境变量 INFRALAB_API 与 INFRALAB_ADMIN_TOKEN')
  process.exitCode = 1
  process.exit()
}

const unlock = await fetch(`${apiBase}/api/auth/unlock`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ passphrase: token })
})
const session = await unlock.json().catch(() => ({}))
if (!unlock.ok) {
  console.error(session.error || `解锁失败 ${unlock.status}`)
  process.exitCode = 1
  process.exit()
}

const response = await fetch(`${apiBase}/api/posts?private=1`, {
  headers: { authorization: `Bearer ${session.token}` }
})
const data = await response.json().catch(() => ({}))
if (!response.ok) {
  console.error(data.error || `请求失败 ${response.status}`)
  process.exitCode = 1
  process.exit()
}

let written = 0
for (const post of data.posts ?? []) {
  const collection = post.collection
  const filename = `${post.slug}.md`
  if (!collection || !post.slug) continue
  const target = path.join(projectRoot, 'workbench', 'content', collection, filename)
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, post.body ?? '', 'utf8')
  written++
  console.log(`synced ${collection}/${filename}`)
}

console.log(`私人工作台同步完成：${written} 个文件。`)
