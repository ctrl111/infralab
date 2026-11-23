import type { Env } from './types'
import { json, readJson } from './http'

const SESSION_PREFIX = 'il1.'

function adminSecret(env: Env): string {
  return (env.ADMIN_TOKEN || '').trim()
}

function sessionTtl(env: Env): number {
  const raw = Number(env.SESSION_TTL_SECONDS || 43200)
  if (!Number.isFinite(raw) || raw < 300) return 43200
  return Math.min(Math.floor(raw), 60 * 60 * 24 * 30)
}

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let binary = ''
  for (const byte of view) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function b64urlJson(value: unknown): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(value))))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

function fromB64urlJson<T>(value: string): T | null {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/')
    const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4))
    return JSON.parse(decodeURIComponent(escape(atob(padded + pad)))) as T
  } catch {
    return null
  }
}

async function hmacSign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  return b64url(sig)
}

async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder()
  const left = enc.encode(a)
  const right = enc.encode(b)
  if (left.length !== right.length) return false
  let diff = 0
  for (let i = 0; i < left.length; i++) diff |= left[i]! ^ right[i]!
  return diff === 0
}

export async function issueSession(env: Env): Promise<{ token: string; expiresAt: number; expiresIn: number } | null> {
  const secret = adminSecret(env)
  if (!secret) return null
  const expiresIn = sessionTtl(env)
  const expiresAt = Date.now() + expiresIn * 1000
  const payload = b64urlJson({ exp: expiresAt, v: 1 })
  const sig = await hmacSign(secret, payload)
  return { token: `${SESSION_PREFIX}${payload}.${sig}`, expiresAt, expiresIn }
}

export async function verifyBearer(request: Request, env: Env): Promise<boolean> {
  const secret = adminSecret(env)
  if (!secret) return false
  const header = request.headers.get('Authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) return false

  if (await timingSafeEqual(token, secret)) return true
  if (!token.startsWith(SESSION_PREFIX)) return false

  const body = token.slice(SESSION_PREFIX.length)
  const dot = body.lastIndexOf('.')
  if (dot <= 0) return false
  const payload = body.slice(0, dot)
  const sig = body.slice(dot + 1)
  const expected = await hmacSign(secret, payload)
  if (!(await timingSafeEqual(sig, expected))) return false
  const data = fromB64urlJson<{ exp?: number }>(payload)
  if (!data?.exp || Date.now() > data.exp) return false
  return true
}

export async function unlock(request: Request, env: Env, origin: string): Promise<Response> {
  const secret = adminSecret(env)
  if (!secret) return json({ error: '服务端未配置口令' }, 500, origin)
  const input = await readJson<{ passphrase?: string }>(request)
  const passphrase = input.passphrase?.trim() || ''
  if (!(await timingSafeEqual(passphrase, secret))) {
    return json({ error: '口令不正确' }, 401, origin)
  }
  const session = await issueSession(env)
  if (!session) return json({ error: '无法签发会话' }, 500, origin)
  return json({ ok: true, ...session }, 200, origin)
}

export function requireOwner(isOwner: boolean, origin: string): Response | null {
  if (isOwner) return null
  return json({ error: '需要口令解锁' }, 401, origin)
}
