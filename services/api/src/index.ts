import type { Env } from './types'
import { getAsset } from './assets'
import { cors, json, resolveOrigin } from './http'
import { requireOwner, unlock, verifyBearer } from './auth'
import { createComment, deleteComment, listComments } from './comments'
import { getPost, listPosts, removePost, upsertPost } from './posts'

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = resolveOrigin(request, env.ALLOWED_ORIGIN || '*')
    const preflight = cors(request, origin)
    if (preflight) return preflight

    const url = new URL(request.url)
    const { pathname } = url
    const isOwner = await verifyBearer(request, env)

    try {
      if (pathname === '/api/health' && request.method === 'GET') {
        return json({ ok: true, service: 'infralab-api' }, 200, origin)
      }

      if (pathname === '/api/auth/unlock' && request.method === 'POST') {
        return await unlock(request, env, origin)
      }

      if (pathname === '/api/auth/status' && request.method === 'GET') {
        return json({ unlocked: isOwner }, 200, origin)
      }

      if (pathname === '/api/comments' && request.method === 'GET') {
        return await listComments(request, env, origin)
      }
      if (pathname === '/api/comments' && request.method === 'POST') {
        return await createComment(request, env, origin)
      }
      if (pathname.startsWith('/api/comments/') && request.method === 'DELETE') {
        const denied = requireOwner(isOwner, origin)
        if (denied) return denied
        return await deleteComment(env, origin, pathname.slice('/api/comments/'.length))
      }

      if (pathname.startsWith('/api/assets/') && request.method === 'GET') {
        return await getAsset(env, origin, pathname.slice('/api/assets/'.length))
      }

      if (pathname === '/api/posts' && request.method === 'GET') {
        return await listPosts(request, env, origin, isOwner)
      }
      if (pathname === '/api/posts' && request.method === 'POST') {
        const denied = requireOwner(isOwner, origin)
        if (denied) return denied
        return await upsertPost(request, env, origin)
      }
      if (pathname.startsWith('/api/posts/') && request.method === 'GET') {
        const parts = pathname.slice('/api/posts/'.length).split('/')
        return await getPost(request, env, origin, parts[0] ?? '', parts.slice(1).join('/'), isOwner)
      }
      if (pathname.startsWith('/api/posts/') && request.method === 'DELETE') {
        const denied = requireOwner(isOwner, origin)
        if (denied) return denied
        const parts = pathname.slice('/api/posts/'.length).split('/')
        return await removePost(request, env, origin, parts[0] ?? '', parts.slice(1).join('/'))
      }

      return json({ error: '未找到接口' }, 404, origin)
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : '服务异常' }, 500, origin)
    }
  }
} satisfies ExportedHandler<Env>
