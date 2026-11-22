import { lstat, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

const manifestName = '.infralab-generated.json'
const owner = 'InfraLab local source v1'

function inside(root, relative) {
  const target = path.resolve(root, relative)
  const check = path.relative(root, target)
  if (!check || check.startsWith('..') || path.isAbsolute(check)) throw new Error(`非法生成路径：${relative}`)
  return target
}

export function relocateImports(source, originalFile, generatedFile) {
  return source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, block => block.replace(
    /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)(['"])(\.{1,2}\/[^'"]+)\2/g,
    (_, prefix, quote, specifier) => {
      const target = path.resolve(path.dirname(originalFile), specifier)
      let relative = path.relative(path.dirname(generatedFile), target).replaceAll('\\', '/')
      if (!relative.startsWith('.')) relative = `./${relative}`
      return `${prefix}${quote}${relative}${quote}`
    }
  ))
}

export async function syncLocalSource(projectRoot) {
  const output = path.join(projectRoot, 'local/content')
  const manifestPath = path.join(output, manifestName)
  await mkdir(output, { recursive: true })
  if ((await lstat(output)).isSymbolicLink()) throw new Error('统一站点生成目录不允许符号链接')
  let previous = []
  try {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    if (manifest.owner !== owner || !Array.isArray(manifest.files) || manifest.files.some(file => typeof file !== 'string')) throw new Error('统一站点生成目录标记无效')
    previous = manifest.files
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    if ((await readdir(output)).length) throw new Error('local/content 已有非生成内容，拒绝覆盖')
  }
  const files = new Map()
  async function collect(sourceRoot, prefix = '') {
    async function walk(relative = '') {
      for (const entry of await readdir(path.join(sourceRoot, relative), { withFileTypes: true })) {
        if (entry.name.startsWith('.')) continue
        const child = path.posix.join(relative, entry.name)
        const sourceFile = path.join(sourceRoot, child)
        if (entry.isSymbolicLink()) throw new Error(`统一站点源文件不允许符号链接：${child}`)
        if (entry.isDirectory()) await walk(child)
        else if (entry.isFile()) {
          const destination = path.posix.join(prefix, child)
          if (files.has(destination)) throw new Error(`统一站点路径冲突：${destination}`)
          const data = await readFile(sourceFile)
          files.set(destination, child.endsWith('.md')
            ? Buffer.from(relocateImports(data.toString('utf8'), sourceFile, inside(output, destination))) : data)
        }
      }
    }
    await walk()
  }
  await collect(path.join(projectRoot, 'docs'))
  if ([...files.keys()].some(file => file.startsWith('workspace/'))) throw new Error('docs/workspace 是统一站点保留路径')
  await collect(path.join(projectRoot, 'workbench/content'), 'workspace')
  let changed = 0
  for (const [relative, data] of files) {
    const target = inside(output, relative)
    // Refuse redirected writes, including symlinked ancestor directories.
    for (let current = target; current !== output; current = path.dirname(current)) {
      const stat = await lstat(current).catch(error => { if (error.code !== 'ENOENT') throw error })
      if (stat?.isSymbolicLink()) throw new Error(`生成路径不允许符号链接：${relative}`)
    }
    await mkdir(path.dirname(target), { recursive: true })
    const existing = await readFile(target).catch(error => { if (error.code !== 'ENOENT') throw error })
    if (!existing?.equals(data)) { await writeFile(target, data); changed++ }
  }
  for (const relative of previous) {
    if (files.has(relative)) continue
    const target = inside(output, relative)
    for (let current = path.dirname(target); current !== output; current = path.dirname(current)) {
      const stat = await lstat(current).catch(error => { if (error.code !== 'ENOENT') throw error })
      if (stat?.isSymbolicLink()) throw new Error(`生成路径不允许符号链接：${relative}`)
    }
    await unlink(target).catch(error => { if (error.code !== 'ENOENT') throw error })
    changed++
  }
  await writeFile(manifestPath, JSON.stringify({ owner, files: [...files.keys()] }, null, 2))
  return { files: files.size, changed }
}
