import type { Env } from './types'
import { json } from './http'

const DATA_URL_RE = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i

function isDataImage(value: unknown): value is string {
  return typeof value === 'string' && DATA_URL_RE.test(value.trim())
}

function parseDataImage(value: string): { mime: string; data: string } | null {
  const match = value.trim().match(DATA_URL_RE)
  if (!match) return null
  return {
    mime: match[1].toLowerCase(),
    data: match[2].replace(/\s+/g, '')
  }
}

function assetIdFromRef(value: string, assetBase: string): string | null {
  const absolute = `${assetBase}/api/assets/`
  if (value.startsWith(absolute)) return value.slice(absolute.length).split(/[?#]/)[0] || null
  const match = value.match(/\/api\/assets\/([a-z0-9-]+)/i)
  return match?.[1] || null
}

async function saveAsset(
  env: Env,
  postId: string,
  dataUrl: string,
  createdAt: string
): Promise<string> {
  const parsed = parseDataImage(dataUrl)
  if (!parsed) throw new Error('无效图片数据')
  if (parsed.data.length > 900_000) throw new Error('单张图片过大')
  const id = crypto.randomUUID()
  await env.DB.prepare(
    'INSERT INTO post_assets (id, post_id, mime, data, created_at) VALUES (?, ?, ?, ?, ?)'
  ).bind(id, postId, parsed.mime, parsed.data, createdAt).run()
  return id
}

async function replaceImageList(
  env: Env,
  postId: string,
  values: unknown,
  createdAt: string,
  assetBase: string,
  keepIds: Set<string>
): Promise<string[] | undefined> {
  if (!Array.isArray(values)) return undefined
  const out: string[] = []
  for (const item of values) {
    const raw = String(item || '').trim()
    if (!raw) continue
    if (isDataImage(raw)) {
      const id = await saveAsset(env, postId, raw, createdAt)
      keepIds.add(id)
      out.push(`${assetBase}/api/assets/${id}`)
      continue
    }
    const existingId = assetIdFromRef(raw, assetBase)
    if (existingId) keepIds.add(existingId)
    out.push(raw)
  }
  return out.length ? out : undefined
}

async function replaceExpectedBlock(
  env: Env,
  postId: string,
  expected: unknown,
  createdAt: string,
  assetBase: string,
  keepIds: Set<string>
): Promise<Record<string, unknown> | undefined> {
  if (!expected || typeof expected !== 'object') return undefined
  const row = expected as Record<string, unknown>
  const text = typeof row.text === 'string' ? row.text : ''
  const images = await replaceImageList(env, postId, row.images, createdAt, assetBase, keepIds)
  if (!text.trim() && !images?.length) return undefined
  return {
    ...(text.trim() ? { text } : {}),
    ...(images?.length ? { images } : {})
  }
}

/** Move data-URL images out of extra into post_assets; return slim extra with asset URLs. */
export async function externalizeExtraImages(
  env: Env,
  postId: string,
  extra: Record<string, unknown>,
  assetBase: string
): Promise<Record<string, unknown>> {
  const createdAt = new Date().toISOString()
  const keepIds = new Set<string>()
  const next: Record<string, unknown> = { ...extra }

  const topImages = await replaceImageList(env, postId, extra.expectedImages, createdAt, assetBase, keepIds)
  if (topImages?.length) next.expectedImages = topImages
  else delete next.expectedImages

  if (Array.isArray(extra.steps)) {
    const steps = []
    for (const step of extra.steps) {
      if (!step || typeof step !== 'object') continue
      const row = { ...(step as Record<string, unknown>) }
      row.expected = await replaceExpectedBlock(env, postId, row.expected, createdAt, assetBase, keepIds)
      if (!row.expected) delete row.expected
      steps.push(row)
    }
    next.steps = steps
  }

  if (Array.isArray(extra.workflowSteps)) {
    const steps = []
    for (const step of extra.workflowSteps) {
      if (!step || typeof step !== 'object') continue
      const row = { ...(step as Record<string, unknown>) }
      row.expected = await replaceExpectedBlock(env, postId, row.expected, createdAt, assetBase, keepIds)
      if (!row.expected) delete row.expected
      steps.push(row)
    }
    next.workflowSteps = steps
  }

  const existing = await env.DB.prepare('SELECT id FROM post_assets WHERE post_id = ?')
    .bind(postId)
    .all<{ id: string }>()
  for (const row of existing.results ?? []) {
    if (!keepIds.has(row.id)) {
      await env.DB.prepare('DELETE FROM post_assets WHERE id = ?').bind(row.id).run()
    }
  }

  return next
}

export async function getAsset(
  env: Env,
  origin: string,
  id: string
): Promise<Response> {
  if (!id) return json({ error: '无效资源' }, 400, origin)
  const row = await env.DB.prepare('SELECT mime, data FROM post_assets WHERE id = ?')
    .bind(id)
    .first<{ mime: string; data: string }>()
  if (!row?.data) return json({ error: '资源不存在' }, 404, origin)

  const binary = Uint8Array.from(atob(row.data), c => c.charCodeAt(0))
  return new Response(binary, {
    status: 200,
    headers: {
      'content-type': row.mime || 'image/jpeg',
      'cache-control': 'public, max-age=31536000, immutable',
      'access-control-allow-origin': origin || '*'
    }
  })
}
