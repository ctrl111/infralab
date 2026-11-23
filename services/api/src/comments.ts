import type { Env } from './types'
import { json, readJson } from './http'

interface CommentRow {
  id: string
  path: string
  nick: string
  body: string
  created_at: string
}

async function hashIp(ip: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip || 'unknown'))
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32)
}

async function rateLimit(env: Env, bucket: string, limit = 8, windowMs = 10 * 60 * 1000): Promise<boolean> {
  const now = Date.now()
  const row = await env.DB.prepare('SELECT count, window_start FROM comment_rate WHERE bucket = ?')
    .bind(bucket).first<{ count: number; window_start: number }>()
  if (!row || now - row.window_start > windowMs) {
    await env.DB.prepare('INSERT INTO comment_rate (bucket, count, window_start) VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET count = 1, window_start = ?')
      .bind(bucket, now, now).run()
    return true
  }
  if (row.count >= limit) return false
  await env.DB.prepare('UPDATE comment_rate SET count = count + 1 WHERE bucket = ?').bind(bucket).run()
  return true
}

export async function listComments(request: Request, env: Env, origin: string): Promise<Response> {
  const path = new URL(request.url).searchParams.get('path')?.trim() || ''
  if (!path.startsWith('/')) return json({ error: '无效路径' }, 400, origin)
  const result = await env.DB.prepare('SELECT id, path, nick, body, created_at FROM comments WHERE path = ? ORDER BY created_at ASC LIMIT 200')
    .bind(path).all<CommentRow>()
  return json({ comments: result.results ?? [] }, 200, origin)
}

export async function createComment(request: Request, env: Env, origin: string): Promise<Response> {
  const input = await readJson<{ path?: string; nick?: string; body?: string; website?: string }>(request)
  if (input.website?.trim()) return json({ ok: true }, 201, origin)

  const path = input.path?.trim() || ''
  const nick = input.nick?.trim() || ''
  const body = input.body?.trim() || ''
  if (!path.startsWith('/') || nick.length < 1 || nick.length > 32 || body.length < 1 || body.length > 2000) {
    return json({ error: '请填写有效昵称与评论内容' }, 400, origin)
  }

  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'local'
  const ipHash = await hashIp(ip)
  if (!(await rateLimit(env, `ip:${ipHash}`))) return json({ error: '评论过于频繁，请稍后再试' }, 429, origin)

  const id = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  await env.DB.prepare('INSERT INTO comments (id, path, nick, body, created_at, ip_hash) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, path, nick, body, createdAt, ipHash).run()
  return json({ ok: true, comment: { id, path, nick, body, created_at: createdAt } }, 201, origin)
}

export async function deleteComment(env: Env, origin: string, id: string): Promise<Response> {
  if (!id) return json({ error: '无效 id' }, 400, origin)
  await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id).run()
  return json({ ok: true }, 200, origin)
}
