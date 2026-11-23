export interface Env {
  DB: D1Database
  ADMIN_TOKEN?: string
  ALLOWED_ORIGIN: string
  SESSION_TTL_SECONDS?: string
}
