import { watch } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { syncLocalSource } from './local-source.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const mode = process.argv[2] ?? 'dev'
if (!['dev', 'build', 'prepare', 'preview'].includes(mode)) throw new Error('无效的本机站点任务')
const watchers = []
let timer
let queue = Promise.resolve()
let server
let closing = false
async function closeServer() {
  if (typeof server?.close === 'function') await server.close()
  else if (server?.httpServer) await new Promise(resolve => server.httpServer.close(resolve))
}
async function close() {
  if (closing) return
  closing = true
  clearTimeout(timer)
  for (const watcher of watchers) watcher.close()
  await queue
  await closeServer()
}
try {
  if (mode !== 'preview') {
    await import('./init-workbench.mjs')
    if (mode === 'dev') {
      const refresh = (event, filename) => {
        if (!filename || String(filename).split(/[\\/]/).some(part => part.startsWith('.'))) return
        clearTimeout(timer)
        timer = setTimeout(() => {
          queue = queue.then(async () => {
            const result = await syncLocalSource(root)
            if (result.changed) console.log(`本机内容已同步：${result.changed} 个文件变更。`)
          }).catch(async error => { console.error(error); process.exitCode = 1; for (const watcher of watchers) watcher.close(); await closeServer() })
        }, 150)
      }
      for (const folder of ['docs', 'workbench/content']) watchers.push(watch(path.join(root, folder), { recursive: true }, refresh))
    }
    const result = await syncLocalSource(root)
    console.log(`统一站点已准备：${result.files} 个文件，${result.changed} 个变更。`)
  }
  if (mode === 'dev') {
    const { createServer } = await import('vitepress')
    server = await createServer(path.join(root, 'local'), { host: '127.0.0.1', port: 5173, strictPort: true })
    await server.listen()
    server.printUrls()
    console.log('统一入口：http://127.0.0.1:5173/ · 私人工作台：/workspace/')
  } else if (mode === 'build') {
    const { build } = await import('vitepress')
    await build(path.join(root, 'local'))
  } else if (mode === 'preview') {
    // VitePress 1.x serve() does not forward its host argument to listen().
    // Use Vite's preview server so the private bundle stays on loopback.
    const { preview } = await import('vite')
    server = await preview({ configFile: false, root: path.join(root, 'local'), appType: 'mpa', build: { outDir: '.vitepress/dist' }, preview: { host: '127.0.0.1', port: 4173, strictPort: true } })
    server.printUrls()
  }
  process.on('SIGINT', () => { void close() })
  process.on('SIGTERM', () => { void close() })
} catch (error) {
  console.error(error)
  await close()
  process.exitCode = 1
}
