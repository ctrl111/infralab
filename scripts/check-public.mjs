import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const marker = 'INFRALAB_PRIVATE_CONTENT'
const generatedFolders = new Set(['cache', 'dist', '.temp'])

export function sourceProblem(content, filename) {
  if (content.includes(marker)) return '发现私有内容标记'
  const frontmatter = content.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] ?? ''
  if (/^\s*(?:private|draft)\s*:\s*["']?true["']?\s*(?:#.*)?$/mi.test(frontmatter)
    || /^\s*visibility\s*:\s*["']?private["']?\s*(?:#.*)?$/mi.test(frontmatter)) {
    return '公开内容中出现 private/draft 标记'
  }
  if (/\b(?:from|import)\s*(?:\(\s*)?["'][^"']*\b(?:workbench|local|workspace)\b/i.test(content)
    || /<!--\s*@include:[^>]*\b(?:workbench|local|workspace)\b/i.test(content)
    || /(?:href|src)\s*=\s*["'][^"']*\b(?:workbench|local|workspace)\b/i.test(content)) {
    return '公开代码引用了私人工作台'
  }
  if (/(?:^|[\/\\])(?:private|workbench|local|workspace)(?:[\/\\]|\.)/i.test(filename)) return '私有路径放入了公开源目录'
  return null
}

export async function auditPublic(root, mode = 'source') {
  if (!['source', 'output'].includes(mode)) throw new Error('检查模式只能为 source 或 output')
  const problems = []
  let inspected = 0
  async function walk(folder) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const absolute = path.join(folder, entry.name)
      const relative = path.relative(root, absolute)
      if (entry.isSymbolicLink()) { problems.push(`${relative}: 公开目录不允许符号链接`); continue }
      if (entry.isDirectory()) {
        if (mode === 'source' && path.dirname(relative) === '.vitepress' && generatedFolders.has(entry.name)) continue
        await walk(absolute)
      } else if (entry.isFile()) {
        // Scan bytes even for assets: copying a private document into public/
        // must not evade the sentinel check simply by changing its extension.
        const content = await readFile(absolute, 'utf8')
        inspected++
        const problem = mode === 'source' ? sourceProblem(content, relative)
          : content.includes(marker) ? '构建产物含私有内容标记' : null
        if (problem) problems.push(`${relative}: ${problem}`)
      }
    }
  }
  await walk(root)
  if (problems.length) throw new Error(`公开内容隔离检查失败：\n${problems.join('\n')}`)
  return inspected
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2] ?? 'source'
  const root = path.join(projectRoot, mode === 'output' ? 'docs/.vitepress/dist' : 'docs')
  try {
    const count = await auditPublic(root, mode)
    console.log(`公开内容隔离检查通过：${mode}，${count} 个文件。`)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
