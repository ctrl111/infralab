import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { access, readFile, unlink, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const origin = 'http://127.0.0.1:5173'
for (const route of ['/', '/knowledge/', '/commands/', '/workspace/', '/workspace/compose', '/workspace/notes/']) {
  const response = await fetch(`${origin}${route}`, { signal: AbortSignal.timeout(10000) })
  assert.equal(response.status, 200, `页面不能访问：${route}`)
}
const slug = `infralab-integration-test-${randomUUID()}`
const source = fileURLToPath(new URL(`../workbench/content/notes/${slug}.md`, import.meta.url))
const generated = fileURLToPath(new URL(`../local/content/workspace/notes/${slug}.md`, import.meta.url))
const note = `---\ntitle: Integration smoke test\ndate: 2026-11-22\ncollection: notes\nentry: true\nprivate: true\nprivateMarker: INFRALAB_PRIVATE_CONTENT\n---\n# Integration smoke test\n\n${slug}\n`
async function until(check) {
  for (let i = 0; i < 80; i++) {
    if (await check()) return
    await delay(100)
  }
  throw new Error('本机源文件自动同步超时')
}
let created = false
try {
  await writeFile(source, note, { flag: 'wx' })
  created = true
  await until(async () => (await readFile(generated, 'utf8').catch(() => '')).includes(slug))
  const response = await fetch(`${origin}/workspace/notes/${slug}.md`, { signal: AbortSignal.timeout(10000) })
  assert.equal(response.status, 200)
  assert.ok((await response.text()).includes(slug), '私有新记录未进入统一开发服务')
  await writeFile(source, `${note}\nupdated-record\n`)
  await until(async () => (await readFile(generated, 'utf8').catch(() => '')).includes('updated-record'))
} finally {
  if (created) await unlink(source)
  await until(async () => access(generated).then(() => false, error => { if (error.code === 'ENOENT') return true; throw error }))
}
console.log('统一站点 HTTP 检查通过；临时私人记录的新增、修改和删除均自动同步，测试记录已清理。')
