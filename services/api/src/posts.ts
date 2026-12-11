import type { Env } from './types'
import { externalizeExtraImages } from './assets'
import { json, readJson } from './http'

const COLLECTIONS = new Set(['knowledge', 'cases', 'commands'])
const LEGACY = new Set(['notes', 'drafts', 'incidents', 'assets'])

export interface PostRow {
  id: string
  collection: string
  slug: string
  title: string
  description: string
  category: string
  tags: string
  date: string
  body: string
  featured: number
  private: number
  extra: string
  created_at: string
  updated_at: string
}

function slugify(title: string, date: string): string {
  const safe = title
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[<>:"/\\|?*\u0000-\u001f#%&.]+/g, '-')
    .replace(/-+/g, '-')
  const slug = Array.from(safe).slice(0, 60).join('').replace(/^-+|-+$/g, '') || 'untitled'
  return `${date}-${slug}`
}

function parseTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.map(tag => String(tag).trim()).filter(Boolean))]
}

function toPublic(row: PostRow, options: { includeBody?: boolean } = {}) {
  const privateFlag = row.private === 1
  const includeBody = options.includeBody !== false
  const query = new URLSearchParams({
    collection: row.collection,
    slug: row.slug
  })
  if (privateFlag) query.set('private', '1')
  return {
    id: row.id,
    collection: row.collection,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    tags: JSON.parse(row.tags || '[]') as string[],
    date: row.date,
    body: includeBody ? row.body : '',
    featured: row.featured === 1,
    private: privateFlag,
    extra: includeBody ? JSON.parse(row.extra || '{}') as Record<string, unknown> : {},
    created_at: row.created_at,
    updated_at: row.updated_at,
    url: `/read?${query.toString()}`
  }
}

export async function listPosts(request: Request, env: Env, origin: string, isOwner: boolean): Promise<Response> {
  const url = new URL(request.url)
  const collection = url.searchParams.get('collection')?.trim() || ''
  if (collection && !COLLECTIONS.has(collection)) {
    if (LEGACY.has(collection)) return json({ error: '旧私人分类已停用，请使用 knowledge / cases / commands' }, 400, origin)
    return json({ error: '未知分类' }, 400, origin)
  }

  const wantPrivate = url.searchParams.get('private') === '1'
  const publicOnly = url.searchParams.get('publicOnly') === '1'
  if (wantPrivate && !isOwner) return json({ error: '需要口令解锁' }, 401, origin)

  let sql = 'SELECT * FROM posts WHERE 1=1'
  const binds: Array<string | number> = []
  if (collection) {
    sql += ' AND collection = ?'
    binds.push(collection)
  }
  if (wantPrivate) {
    sql += ' AND private = 1'
  } else if (publicOnly) {
    sql += ' AND private = 0'
  }
  // Default: public + private stubs in the same list (private body only for owner).
  sql += ' ORDER BY date DESC, updated_at DESC LIMIT 500'

  const result = await env.DB.prepare(sql).bind(...binds).all<PostRow>()
  const posts = (result.results ?? []).map(row => {
    const lockedPrivate = row.private === 1 && !isOwner
    return toPublic(row, { includeBody: !lockedPrivate })
  })
  return json({ posts }, 200, origin)
}

export async function getPost(
  request: Request,
  env: Env,
  origin: string,
  collection: string,
  slug: string,
  isOwner: boolean
): Promise<Response> {
  if (!COLLECTIONS.has(collection) || !slug) return json({ error: '无效路径' }, 400, origin)
  const wantPrivate = new URL(request.url).searchParams.get('private') === '1'
  const decoded = decodeURIComponent(slug)

  let row: PostRow | null = null
  if (wantPrivate) {
    if (!isOwner) return json({ error: '需要口令解锁' }, 401, origin)
    row = await env.DB.prepare('SELECT * FROM posts WHERE collection = ? AND slug = ? AND private = 1')
      .bind(collection, decoded).first<PostRow>()
  } else {
    row = await env.DB.prepare('SELECT * FROM posts WHERE collection = ? AND slug = ? AND private = 0')
      .bind(collection, decoded).first<PostRow>()
    if (!row && isOwner) {
      row = await env.DB.prepare('SELECT * FROM posts WHERE collection = ? AND slug = ? AND private = 1')
        .bind(collection, decoded).first<PostRow>()
    }
  }

  if (!row) return json({ error: '内容不存在' }, 404, origin)
  if (row.private === 1 && !isOwner) return json({ error: '需要口令解锁' }, 401, origin)
  return json({ post: toPublic(row) }, 200, origin)
}

export async function upsertPost(request: Request, env: Env, origin: string): Promise<Response> {
  const input = await readJson<{
    collection?: string
    slug?: string
    title?: string
    description?: string
    category?: string
    tags?: string[]
    date?: string
    body?: string
    featured?: boolean
    private?: boolean
    extra?: Record<string, unknown>
  }>(request)

  const collection = input.collection?.trim() || ''
  if (LEGACY.has(collection)) {
    return json({ error: '旧私人分类已停用，请改用 knowledge / cases / commands，并设置 private: true' }, 400, origin)
  }
  if (!COLLECTIONS.has(collection)) return json({ error: '未知分类' }, 400, origin)

  const title = input.title?.trim() || ''
  const date = input.date?.trim() || ''
  const body = typeof input.body === 'string' ? input.body : ''
  if (!title || !date) return json({ error: '请填写标题与日期' }, 400, origin)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: '日期格式应为 YYYY-MM-DD' }, 400, origin)

  const isPrivate = input.private === true
  if (collection !== 'commands' && !input.description?.trim()) {
    return json({ error: '请填写简介' }, 400, origin)
  }
  if ((collection === 'knowledge' || collection === 'cases') && !input.category?.trim()) {
    return json({ error: '请填写分类' }, 400, origin)
  }

  let slug = (input.slug?.trim() || slugify(title, date)).replace(/\.md$/i, '')
  if (collection === 'commands' && input.slug?.trim()) {
    slug = input.slug.trim()
    if (!/^[a-z0-9-]+$/.test(slug)) return json({ error: '命令 id 仅允许小写字母、数字与短横线' }, 400, origin)
  }
  if (!body.trim()) return json({ error: '请填写正文' }, 400, origin)
  if (slug === 'index' || slug === 'template' || slug === 'write') {
    return json({ error: 'slug 不能使用 index、template 或 write' }, 400, origin)
  }

  const now = new Date().toISOString()
  const privateFlag = isPrivate ? 1 : 0
  const existing = await env.DB.prepare('SELECT id, created_at FROM posts WHERE collection = ? AND slug = ? AND private = ?')
    .bind(collection, slug, privateFlag).first<{ id: string; created_at: string }>()
  const id = existing?.id || crypto.randomUUID()
  const createdAt = existing?.created_at || now
  const tags = JSON.stringify(parseTags(input.tags))
  const assetBase = new URL(request.url).origin
  let slimExtra: Record<string, unknown>
  try {
    slimExtra = await externalizeExtraImages(env, id, input.extra || {}, assetBase)
  } catch (error) {
    const message = error instanceof Error ? error.message : '图片保存失败'
    if (/too big|TOO_BIG|max.*size|SQLITE_TOOBIG/i.test(message)) {
      return json({ error: '单张图片过大，请压缩后再上传' }, 413, origin)
    }
    throw error
  }
  const extra = JSON.stringify(slimExtra)
  if (extra.length > 900_000) {
    return json({ error: '内容过大（通常是截图太多）。请减少图片数量后再保存。' }, 413, origin)
  }
  const description = input.description?.trim() || ''
  const category = input.category?.trim() || (collection === 'commands' ? String(input.extra?.category || '') : '')

  try {
    await env.DB.prepare(`
      INSERT INTO posts (id, collection, slug, title, description, category, tags, date, body, featured, private, extra, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(collection, slug, private) DO UPDATE SET
        title = excluded.title,
        description = excluded.description,
        category = excluded.category,
        tags = excluded.tags,
        date = excluded.date,
        body = excluded.body,
        featured = excluded.featured,
        extra = excluded.extra,
        updated_at = excluded.updated_at
    `).bind(
      id, collection, slug, title, description, category, tags, date, body,
      !isPrivate && input.featured === true ? 1 : 0, privateFlag, extra, createdAt, now
    ).run()
  } catch (error) {
    const message = error instanceof Error ? error.message : '保存失败'
    if (/too big|TOO_BIG|max.*size|SQLITE_TOOBIG/i.test(message)) {
      return json({ error: '内容过大（通常是截图太多）。请减少图片数量后再保存。' }, 413, origin)
    }
    throw error
  }

  const row = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<PostRow>()
  return json({ ok: true, post: row ? toPublic(row) : null }, existing ? 200 : 201, origin)
}

export async function removePost(
  request: Request,
  env: Env,
  origin: string,
  collection: string,
  slug: string
): Promise<Response> {
  if (!COLLECTIONS.has(collection) || !slug) return json({ error: '无效路径' }, 400, origin)
  const wantPrivate = new URL(request.url).searchParams.get('private') === '1' ? 1 : 0
  const existing = await env.DB.prepare('SELECT id FROM posts WHERE collection = ? AND slug = ? AND private = ?')
    .bind(collection, decodeURIComponent(slug), wantPrivate)
    .first<{ id: string }>()
  if (existing?.id) {
    await env.DB.prepare('DELETE FROM post_assets WHERE post_id = ?').bind(existing.id).run()
  }
  await env.DB.prepare('DELETE FROM posts WHERE collection = ? AND slug = ? AND private = ?')
    .bind(collection, decodeURIComponent(slug), wantPrivate).run()
  return json({ ok: true }, 200, origin)
}
