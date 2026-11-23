const SESSION_KEY = 'infralab-owner-session'

export interface OwnerSession {
  token: string
  expiresAt: number
}

export function normalizeApiBase(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/\/+$/, '')
}

export function readOwnerSession(): OwnerSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as OwnerSession
    if (!parsed?.token || !parsed.expiresAt) return null
    if (Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function writeOwnerSession(session: OwnerSession | null): void {
  try {
    if (!session?.token || !session.expiresAt || Date.now() >= session.expiresAt) {
      localStorage.removeItem(SESSION_KEY)
      return
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    // Ignore private-mode storage failures.
  }
}

export function clearOwnerSession(): void {
  writeOwnerSession(null)
}

export function ownerToken(): string {
  return readOwnerSession()?.token ?? ''
}

export function sessionRemainingMs(): number {
  const session = readOwnerSession()
  if (!session) return 0
  return Math.max(0, session.expiresAt - Date.now())
}

export async function unlockWithPassphrase(baseUrl: string, passphrase: string): Promise<OwnerSession> {
  const data = await apiFetch<{ token: string; expiresAt: number }>(baseUrl, '/api/auth/unlock', {
    method: 'POST',
    body: JSON.stringify({ passphrase })
  })
  const session = { token: data.token, expiresAt: data.expiresAt }
  writeOwnerSession(session)
  return session
}

export async function apiFetch<T>(
  baseUrl: string,
  path: string,
  init: RequestInit & { owner?: boolean } = {}
): Promise<T> {
  const headers = new Headers(init.headers)
  if (!headers.has('content-type') && init.body) headers.set('content-type', 'application/json')
  if (init.owner) {
    const token = ownerToken()
    if (!token) throw new Error('需要口令解锁')
    headers.set('authorization', `Bearer ${token}`)
  }
  const response = await fetch(`${baseUrl}${path}`, { ...init, headers })
  const data = await response.json().catch(() => ({})) as { error?: string } & T
  if (!response.ok) {
    if (response.status === 401) clearOwnerSession()
    throw new Error(data.error || `请求失败（${response.status}）`)
  }
  return data
}
