import { constants } from 'node:fs'
import { copyFile, mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const templates = fileURLToPath(new URL('../workbench/templates/', import.meta.url))
const contentRoot = fileURLToPath(new URL('../workbench/content/', import.meta.url))
let created = 0
async function seed(relative = '') {
  const destination = path.join(contentRoot, relative)
  await mkdir(destination, { recursive: true })
  for (const entry of await readdir(path.join(templates, relative), { withFileTypes: true })) {
    const child = path.join(relative, entry.name)
    if (entry.isDirectory()) await seed(child)
    else if (entry.isFile()) {
      try {
        await copyFile(path.join(templates, child), path.join(contentRoot, child), constants.COPYFILE_EXCL)
        created++
      } catch (error) {
        if (error.code !== 'EEXIST') throw error
      }
    }
  }
}
await seed()
console.log(`私人工作台已准备：新增 ${created} 个模板文件，已有内容未覆盖。`)
