import type { Env } from './types'
import { json, readJson } from './http'

const PUBLIC = new Set(['knowledge', 'cases', 'commands'])
const PRIVATE = new Set(['notes', 'drafts', 'incidents', 'assets'])
const ALL = new Set([...PUBLIC, ...PRIVATE])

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
  const safe = title.trim().replace(/[<>:"/\\|?*\u0000-\u001f#%&.]+/g, '-').replace(/-+/g, '-')
  const slug = Array.from(safe).slice(0, 60).join('').replace(/^-+|-+$/g, '') || 'untitled'
  return `${date}-${slug}`
}

function parseTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.map(tag => String(tag).trim()).filter(Boolean))]
}

function toPublic(row: PostRow) {
  return {
    id: row.id,
    collection: row.collection,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    tags: JSON.parse(row.tags || '[]') as string[],
    date: row.date,
    body: row.body,
    featured: row.featured === 1,
    private: row.private === 1,
    extra: JSON.parse(row.extra || '{}') as Record<string, unknown>,
    created_at: row.created_at,
    updated_at: row.updated_at,
    url: `/read?collection=${row.collection}&slug=${encodeURIComponent(row.slug)}`
  }
}

export async function listPosts(request: Request, env: Env, origin: string, isOwner: boolean): Promise<Response> {
  const url = new URL(request.url)
  const collection = url.searchParams.get('collection')?.trim() || ''
  if (collection && !ALL.has(collection)) return json({ error: '未知分类' }, 400, origin)

  const wantPrivate = url.searchParams.get('private') === '1'
  if (wantPrivate && !isOwner) return json({ error: '需要口令解锁' }, 401, origin)

  let sql = 'SELECT * FROM posts WHERE 1=1'
  const binds: string[] = []
  if (collection) {
    sql += ' AND collection = ?'
    binds.push(collection)
  }
  if (wantPrivate) {
    sql += ' AND private = 1'
  } else if (!isOwner || url.searchParams.get('all') !== '1') {
    sql += ' AND private = 0'
  }
  sql += ' ORDER BY date DESC, updated_at DESC LIMIT 500'

  const result = await env.DB.prepare(sql).bind(...binds).all<PostRow>()
  return json({ posts: (result.results ?? []).map(toPublic) }, 200, origin)
}

export async function getPost(env: Env, origin: string, collection: string, slug: string, isOwner: boolean): Promise<Response> {
  if (!ALL.has(collection) || !slug) return json({ error: '无效路径' }, 400, origin)
  const row = await env.DB.prepare('SELECT * FROM posts WHERE collection = ? AND slug = ?')
    .bind(collection, decodeURIComponent(slug)).first<PostRow>()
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
  if (!ALL.has(collection)) return json({ error: '未知分类' }, 400, origin)

  const title = input.title?.trim() || ''
  const date = input.date?.trim() || ''
  const body = typeof input.body === 'string' ? input.body : ''
  if (!title || !date) return json({ error: '请填写标题与日期' }, 400, origin)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: '日期格式应为 YYYY-MM-DD' }, 400, origin)

  const isPrivate = PRIVATE.has(collection) || input.private === true
  if (PUBLIC.has(collection) && collection !== 'commands' && !input.description?.trim()) {
    return json({ error: '请填写简介' }, 400, origin)
  }
  if ((collection === 'knowledge' || collection === 'cases') && !input.category?.trim()) {
    return json({ error: '请填写分类' }, 400, origin)
  }

  let slug = (input.slug?.trim() || slugify(title, date)).replace(/\.md$/i, '')
  if (collection === 'commands') {
    slug = (input.slug || input.extra?.id || slug).toString().trim()
    if (!/^[a-z0-9-]+$/.test(slug)) return json({ error: '命令 id 仅允许小写字母、数字与短横线' }, 400, origin)
    const command = String(input.extra?.command ?? '').trim() || body.trim()
    if (!command) return json({ error: '请填写命令' }, 400, origin)
  }
  if (slug === 'index' || slug === 'template') return json({ error: 'slug 不能使用 index 或 template' }, 400, origin)

  const now = new Date().toISOString()
  const existing = await env.DB.prepare('SELECT id, created_at FROM posts WHERE collection = ? AND slug = ?')
    .bind(collection, slug).first<{ id: string; created_at: string }>()
  const id = existing?.id || crypto.randomUUID()
  const createdAt = existing?.created_at || now
  const tags = JSON.stringify(parseTags(input.tags))
  const extra = JSON.stringify(input.extra || {})
  const description = input.description?.trim() || ''
  const category = input.category?.trim() || (collection === 'commands' ? String(input.extra?.category || '') : '')

  await env.DB.prepare(`
    INSERT INTO posts (id, collection, slug, title, description, category, tags, date, body, featured, private, extra, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(collection, slug) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      category = excluded.category,
      tags = excluded.tags,
      date = excluded.date,
      body = excluded.body,
      featured = excluded.featured,
      private = excluded.private,
      extra = excluded.extra,
      updated_at = excluded.updated_at
  `).bind(
    id, collection, slug, title, description, category, tags, date, body,
    input.featured === true ? 1 : 0, isPrivate ? 1 : 0, extra, createdAt, now
  ).run()

  const row = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<PostRow>()
  return json({ ok: true, post: row ? toPublic(row) : null }, existing ? 200 : 201, origin)
}

export async function removePost(env: Env, origin: string, collection: string, slug: string): Promise<Response> {
  if (!ALL.has(collection) || !slug) return json({ error: '无效路径' }, 400, origin)
  await env.DB.prepare('DELETE FROM posts WHERE collection = ? AND slug = ?')
    .bind(collection, decodeURIComponent(slug)).run()
  return json({ ok: true }, 200, origin)
}
