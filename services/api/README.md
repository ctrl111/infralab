# InfraLab API

Cloudflare Worker + D1：公开内容直写直发；私人内容与公开共用 `knowledge` / `cases` / `commands`，以 `private: true` 区分，需口令解锁；游客可评论。

## 口令与时效

- `POST /api/auth/unlock` 校验口令后签发**有过期时间的会话令牌**（默认 12 小时）
- 浏览器把令牌存在 `localStorage`，请求时用 `Authorization: Bearer …`
- 站点与 API 可不在同一域名（CORS + Bearer，可跨域）

## 本地联调

```bash
cd services/api
npm install
copy .dev.vars.example .dev.vars
npm run db:local
npm run dev
```

默认口令：`infralab-local-admin`。网站配置 `siteApi: http://127.0.0.1:8787`，统一入口仍用 `npm run dev`（5173）。

私人内容与公开内容共用 `knowledge` / `cases` / `commands`，以 `private: true` 区分；唯一键为 `(collection, slug, private)`。

若本地库仍是旧版（`notes` / `drafts` / `incidents` / `assets`），执行：

```bash
npm run db:migrate:local
```

## 上线

```bash
npx wrangler login
npx wrangler d1 create infralab
# 把 database_id 写入 wrangler.toml
npm run db:remote
npx wrangler secret put ADMIN_TOKEN
npm run deploy
```

构建网站时设置 `INFRALAB_API=https://你的-worker.workers.dev`。
