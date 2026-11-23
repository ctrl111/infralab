export function resolveOrigin(request: Request, allowed: string): string {
  const requestOrigin = request.headers.get('Origin')
  if (!allowed || allowed === '*') return requestOrigin || '*'
  const list = allowed.split(',').map(item => item.trim()).filter(Boolean)
  if (requestOrigin && list.includes(requestOrigin)) return requestOrigin
  return list[0] || '*'
}

export function json(data: unknown, status = 200, origin = '*'): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': origin,
      'access-control-allow-headers': 'content-type, authorization',
      'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'access-control-max-age': '86400',
      'cache-control': 'no-store',
      vary: 'Origin'
    }
  })
}

export function cors(request: Request, origin: string): Response | null {
  if (request.method !== 'OPTIONS') return null
  return new Response(null, {
    status: 204,
    headers: {
      'access-control-allow-origin': origin,
      'access-control-allow-headers': 'content-type, authorization',
      'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'access-control-max-age': '86400',
      vary: 'Origin'
    }
  })
}

export async function readJson<T>(request: Request): Promise<T> {
  return await request.json() as T
}
