# InfraLab

面向 GPU 服务器运维工程师的个人技术博客与知识库。Vue 3、TypeScript、VitePress、Tailwind CSS 和 Lucide，内容直接保存在 Markdown 中。

**现在默认启动本机统一版：博客、知识库、命令手册与私人工作台共用一个地址、导航和搜索。公开发布仍只构建博客。**

## 本地运行

需要 Node.js 22+。已包含 `package-lock.json`，使用 npm 保持安装可复现。

```bash
npm ci
npm run dev
```

打开终端输出的地址，默认 `http://127.0.0.1:5173`。

首页是博客；导航栏“私人工作台”进入 `http://127.0.0.1:5173/workspace/`。搜索框可同时查找公开文章与私人记录，两边使用同一套外观设置。

当前 Windows 工作区另备有通过 SHA-256 校验的便携 Node.js（已忽略的 `.tools/`）。未安装系统 Node.js 时可运行：

```powershell
.\scripts\project.cmd dev
.\scripts\project.cmd check
```

脚本优先使用系统 Node.js，否则使用本工作区的便携版本。克隆到其他机器后，安装 Node.js 22+，再执行标准 npm 命令。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 本机统一站点；源文件变更自动同步 |
| `npm run public:dev` | 仅启动公开博客开发服务 |
| `npm run local:build` | 构建本机统一版，包含私人内容 |
| `npm run local:preview` | 预览本机统一版，地址 `127.0.0.1:4173` |
| `npm run local:check` | 类型、同步与记录工具测试、统一构建及链接/搜索验收 |
| `npm run typecheck` | 严格 TypeScript 与 Vue 模板类型检查 |
| `npm run build` | 生成静态站点，检查 Markdown 死链 |
| `npm run check` | 类型检查 + 目录筛选测试 + 私有隔离测试 + 公开生产构建 + 产物验收 |
| `npm run test:catalog` | 文章元数据、组合筛选、排序与网址状态恢复回归测试 |
| `npm run test:build` | 对已构建产物检查内部链接、资源、页内锚点与正文搜索 |
| `npm run preview` | 仅预览公开博客产物 |

## 统一入口中的私人工作台

提供私密笔记、文章草稿、故障复盘和资产记录，以及 Markdown 模板生成工具。默认与博客在同一个本机站点访问，资料仍与博客源文件分开保存，不对外部署。

```powershell
.\scripts\project.cmd dev
```

打开 `http://127.0.0.1:5173/workspace/`。标准 Node.js 环境执行 `npm run dev`。旧的 `private:dev` 仍保留，用于单独启动工作台（端口 5174），日常使用不需要同时启动两个服务。

首次启动自动准备空白目录。实际资料位于 `workbench/content/`，默认不进入 Git；请自行备份。工具生成的 Markdown 下载后需移入对应目录，才会进入工作台列表和搜索。

记录工具支持选择日期、预览文件名和下载后确认保存；修改内容后重新标记为未保存。分类列表支持标题与日期筛选、日期排序。私人筛选词仅保留在当前页面内存。

工作台只绑定本机地址，没有账号认证或文件加密；同机用户仍可能访问。以后需要异地访问时，再给独立私有站点配置 Cloudflare Access。

公开构建仍只读取 `docs/`，并在构建前后检查私有标记与目录引用。详细使用、隔离边界和未来部署方式见 [私人工作台说明](./workbench/README.md)。

统一版在 `local/content/` 中生成可重建副本，合并 `docs/` 与 `workbench/content/`。日常修改原始目录，**不要编辑生成副本**。开发时自动同步新增、修改与删除；公开目录不能使用统一版保留的 `workspace/` 路径。同步不会把私人记录写回 `docs/`，也不会修改原始笔记。

## 目录

```text
docs/
  .vitepress/
    config.mts             # 导航、侧栏、搜索与站点配置
    theme/
      index.ts             # 扩展 VitePress 原生主题
      Layout.vue           # 自定义首页布局入口
      styles.css           # 主题变量与 Tailwind utilities
      home.css             # 首页与响应式样式
      components/          # 首页、文章卡片、章节标题、命令预览
      data/articles.data.ts # 构建时生成文章索引
  public/                  # 静态资源
  knowledge/               # 知识库 Markdown
  cases/                   # 案例索引与记录模板
  commands/                # 命令手册
  about.md
  index.md
scripts/project.cmd        # Windows 启动辅助
workbench/                 # 私人工作台配置、空白模板与本机资料
local/.vitepress/          # 本机统一版配置与布局，复用两边组件
local/content/             # 自动生成、Git 忽略；含私人资料
dist/                      # 原有静态原型及原 README，保留供参考
```

**正式构建产物为 `docs/.vitepress/dist/`，不是根目录的 `dist/`。**

`workbench/.vitepress/dist/` 是私有产物，不要放入公开 Pages 项目的上传目录。

`local/.vitepress/dist/` 同样包含私人资料和统一搜索索引，仅用于本机预览。公开部署固定使用 `npm run check` 与 `docs/.vitepress/dist/`，不要上传 `local/` 或整个项目。

## 写文章（推荐：目录页内直接发布）

1. 本地先起 API：`npm run api:db:local` 一次，再 `npm run api:dev`（`http://127.0.0.1:8787`）。
2. 统一站仍用 `npm run dev`（**5173**）。
3. 打开知识库 / 故障案例 / 命令手册，展开「编辑并发布」，输入口令后直接发布。
4. 口令会话存在浏览器里，**有过期时间**（默认 12 小时），站点与 API **可跨域**。
5. 私人工作台：解锁后才能看线上私人记录；记录工具可「保存到线上」。

本机默认口令：`infralab-local-admin`（见 `services/api/.dev.vars.example`）。详情：[`services/api/README.md`](./services/api/README.md)。

### 也可以继续本地写 Markdown

在 `docs/knowledge/` 新增 Markdown，并填写元数据：

```yaml
---
title: 文章标题
description: 用一句话说明文章内容
date: 2026-11-21
category: GPU
tags: [巡检, NVIDIA]
featured: true
---
```

首页自动按日期排列，`featured: true` 的最新两篇出现在精选区。文章标题、简介、分类必须为非空字符串，日期必须是有效的 `YYYY-MM-DD`；错误数据会使构建失败。可选 `tags` 为非空字符串组成的数组。知识库与案例库自动收录各自目录及子目录内的文章，`index.md` 与 `template.md` 保留为索引和模板，不计入文章。

知识库与案例库支持关键词、分类、标签组合筛选及日期排序。关键词匹配标题、简介、分类和标签；多个词用空格分隔，正文搜索使用导航栏的“搜索文档”。案例请遵循 `docs/cases/template.md` 的元数据示例，完成验证与脱敏后再加入公开目录。

筛选条件自动保存到网址：`q` 为关键词、`category` 为分类、`tag` 为标签、`sort=oldest` 为最早优先。刷新页面或从文章返回会恢复筛选，可直接收藏或分享网址。首页“笔记分类”进入相应分类列表。重置筛选会移除这些参数，保留其他参数及页内锚点；筛选输入不会逐字增加浏览器历史记录。

命令手册支持按命令、用途和依赖搜索、分类筛选、一键复制和失败反馈。快速查找数据位于 `docs/.vitepress/theme/data/commands.ts`，详细说明位于 `docs/commands/index.md`，新增或修改命令时同步维护两处。

新增文章入口时同步维护 `config.mts` 中的侧栏和知识地图。本项目按根域名部署；如需子路径部署，应统一补充 `base` 和组件链接前缀。

代码高亮、复制、提示框、目录与上下篇均由 VitePress 提供。本地搜索不依赖第三方搜索服务。

## 主题与维护

- 默认浅色：白底、灰绿点缀、文章列表和个人侧栏。可在导航栏切换深色；从旧深色原型首次进入新版时迁移为浅色，此后的选择由 VitePress 持久化。
- 颜色集中在 `styles.css`，首页样式独立在 `home.css`。
- Tailwind 仅加载主题和工具类，避免 Preflight 覆盖文档样式。
- 图标使用官方 `@lucide/vue`（原 `lucide-vue-next` 已弃用），按需导入。
- VitePress 使用稳定版 1.6.4；其 Vite 5 依赖有已知开发服务器漏洞，通过 `overrides` 使用 Vite 6.4.6 兼容补丁线。升级 VitePress 时重新评估并移除不再需要的 override。
- 不引入数据库、CMS、状态管理库或动画依赖。首页仅使用轻量笔记本插图，内容优先。
- 首页提供键盘焦点、语义化区块、复制反馈与减少动画偏好支持。

## Cloudflare Pages 部署

1. 将源码与 `package-lock.json` 提交到 Git 仓库。
2. 在 Cloudflare **Workers & Pages → Pages** 导入仓库。
3. 设置构建参数：

| 参数 | 值 |
| --- | --- |
| 项目根目录 | 仓库根目录 |
| 构建命令 | `npm run check` |
| 构建输出目录 | `docs/.vitepress/dist` |
| Node 版本 | `22`（仓库 `.node-version`，也可设置 `NODE_VERSION=22`） |

4. 部署后检查首页、文章直达链接、404、搜索和主题切换。内置 `404.html` 用于未知路径，无需 SPA 通配重写。
5. 绑定域名后添加实际域名对应的 sitemap/社交分享元信息。

参考：[Cloudflare 官方 VitePress 指南](https://developers.cloudflare.com/pages/framework-guides/deploy-a-vitepress-site/)。本轮为本地开发和部署准备，尚未连接 Cloudflare 账户或发布站点。

## 当前阶段

- 第一阶段：项目、主题、严格类型检查、搜索和基础文章路由。
- 第二阶段：浅色个人博客首页、个人介绍、技术分类、精选文章、最近更新、命令复制与响应式布局。
- 第三阶段：知识库与案例库的分类、标签和关键词筛选，命令手册快速查找与复制，文章元数据严格校验；筛选条件保存在网址，首页分类直达对应列表。
- 后续阶段：扩展经过验证的知识内容和真实案例，并完成上线验收。

现有文章是初始化示例；故障模板不代表真实案例。关于页已关联 GitHub 账号 `ctrl111`，个人署名与更细的履历可按需继续补充。

## 本轮验证

截至 2026-11-22，第三阶段已通过严格类型检查、7 项目录筛选与网址状态回归测试、3 项私有隔离测试和公开生产构建。网址状态测试覆盖中文与特殊字符、默认值、浏览器历史恢复、跨页保护、卸载清理及服务端渲染。产物验收脚本 `scripts/verify-build.mjs` 已纳入 `npm run check`，检查了 11 个页面、324 处内部链接与资源引用（含 53 处页内锚点），以及含 38 个文档片段的本地搜索索引；GPU、BlueField、巡检、故障和日志查询均有匹配。首页、知识库、案例库和命令手册的生产预览此前均返回 HTTP 200。

浏览器交互验收尚未完成：此前 Computer Use 无法可靠确定 Windows 当前浏览器 URL，自动停止了控制。因此新版桌面/移动端视觉、主题切换、筛选、搜索及复制交互仍待实际浏览器验收；构建与 HTTP 检查不代表这些项目已通过。

私人工作台已通过独立类型检查与构建，并完成私有测试笔记的公开产物排除验证、私有搜索验证以及公开开发服务器拒绝读取私有文件的 HTTP 403 检查。工作台的浏览器交互验收仍待控制连接恢复。

第三阶段完成后再次运行 `npm run private:check` 成功，初始化新增 0 个模板文件，已有私人内容未覆盖。

私人工作台后续完善了下载后确认保存、记录日期与文件名预览、标题/日期筛选及排序。新增 5 项记录工具测试纳入 `private:check`，覆盖保存版本一致性、四类 Markdown、日期、文件名和筛选；公开源文件与产物隔离检查通过。下载和离页提示仍需浏览器实测。

本机整合版已通过 3 项内容同步测试、5 项记录工具测试、18 个页面及 536 处链接与资源检查。统一搜索索引包含 53 个文档片段，博客与私人记录均能检索；HTTP 检查确认统一入口可访问，临时私人记录的新增、修改、删除会自动同步，测试记录已清理。公开构建继续通过，公开开发服务读取 `workbench/` 和 `local/` 文件均返回 403。浏览器视觉与交互验收仍待控制连接恢复。
