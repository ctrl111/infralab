# InfraLab 私人工作台

提供私密笔记、文章草稿、故障复盘、资产记录和 Markdown 模板生成器。默认集成到 InfraLab 本机统一站点中，与博客共用导航、搜索和外观；原来的独立启动方式仍保留。没有新增 npm 依赖，不连接数据库或独立后端。

## 启动

从项目根目录运行：

```bash
npm run dev
```

当前 Windows 工作区没有系统 Node.js 时：

```powershell
.\scripts\project.cmd dev
```

访问 `http://127.0.0.1:5173/workspace/`。同一站点首页为博客，导航搜索同时覆盖公开文章与私人资料。首次启动自动从 `templates/` 复制空白页面到 `content/`，已有文件不覆盖；没有预置或虚构的个人记录。

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 推荐：启动统一站点，工作台位于 `/workspace/` |
| `npm run local:check` | 统一构建、同步测试、链接与统一搜索验收 |
| `npm run private:init` | 补充缺失模板，不覆盖已有内容 |
| `npm run private:dev` | 本机开发、阅读和本地搜索 |
| `npm run private:check` | 类型检查、记录工具回归测试与私有构建 |
| `npm run test:workbench` | 保存确认、Markdown、日期、文件名与记录筛选测试 |
| `npm run private:build` | 输出到 `workbench/.vitepress/dist/` |
| `npm run private:preview` | 本机生产预览，端口 4174 |

## 内容维护

```text
workbench/
  .vitepress/     # 可提交：配置、主题和组件
  templates/     # 可提交：空白初始化页面，不放真实私人资料
  content/       # 已忽略：本机实际笔记、草稿、故障与资产记录
```

用记录工具下载 Markdown 后，将文件放到 `content/notes/`、`content/drafts/`、`content/incidents/` 或 `content/assets/`。文件的标题、日期和分类会自动进入工作台列表，正文进入其独立搜索索引。也可以用编辑器直接编辑 Markdown。

工具输入只存在于当前页面内存，下载不等于已经放入资料目录；确认保存成功后再离开页面。`content/` 不进入 Git，需要单独备份。这里没有密码保险箱功能，不保存密钥、密码或访问令牌。

记录工具可选择记录日期，默认使用本机当天日期，并显示生成文件名。发起下载后仍视为未保存：检查下载文件后点击“已确认文件保存成功”，才将该版本标记为已确认。修改标题、正文、日期或类型后需要重新下载并确认。下载异常会保留输入，可重试或复制预览内容手动保存。

各分类的记录列表支持按标题关键词、日期筛选以及正序/倒序排列；多个关键词用空格分隔。没有匹配结果时可重置筛选。私人搜索词不写入网址或浏览器存储，刷新后清空；正文搜索仍使用工作台导航栏中的本地搜索。

## 公开与私有的边界

- 公开源目录固定为 `docs/`，私有源目录固定为 `workbench/content/`。
- 本机统一版从两者生成 `local/content/`，在同一个服务中访问；此目录为可重建副本，不要直接编辑。新增、修改或删除记录请操作原始 `workbench/content/`。
- 公开发布仍独立构建，标准 Cloudflare Pages 构建只执行公开 `npm run check`，只上传 `docs/.vitepress/dist/`。统一版 `local/.vitepress/dist/` 包含私人内容与索引，不能上传公开托管服务。
- 公开 `build` 前后执行隔离检查，拦截 `private: true` / `draft: true` / `visibility: private` 元数据、私有目录导入和隔离标记；产物检查覆盖 HTML、脚本、搜索索引与资源文件。
- 公开开发服务器（`public:dev`）禁止通过文件接口读取 `workbench/` 和 `local/`；Tailwind 的公开扫描范围也限定在公开主题组件中。
- 实际私人内容、工作台缓存与产物被 `.gitignore` 排除。**不要强制提交它们，也不要上传整个项目目录。**
- 这些检查防止常见误操作，不是内容脱敏器或秘密扫描器；没有标记的敏感内容仍需人工检查。

## 当前访问方式

只监听本机 `127.0.0.1`，没有用户身份认证，也没有文件加密。它防止标准启动方式把资料开放到局域网或互联网，但不隔离同机用户或能访问本地文件的程序。不要改为 `0.0.0.0`、开启端口转发或把私有产物当普通静态站点发布。

`noindex` 仅用于避免误收录，不能代替访问控制。

## 以后接入 Cloudflare Access

需要异地访问时，独立部署私人站点，用 Cloudflare Access 对自己的邮箱或身份设置允许策略。可使用[邮箱验证码登录](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/)，不必自建账号后端。

先用不含私人资料的占位站点完成保护配置与匿名访问测试，再上传实际内容。不能只勾选 Pages 的“预览访问策略”：它默认仅保护预览地址，不保护正式 `pages.dev` 或自定义域名。[官方说明](https://developers.cloudflare.com/pages/configuration/preview-deployments/)

上线前同时验证自定义域名、正式 `pages.dev`、分支别名、历史预览地址以及 HTML/JS/搜索索引/附件直达请求，匿名访问都不能返回私有内容。当前没有配置这些线上权限，也未部署私人工作台。

## 验证记录

- 2026-11-22：新增 5 项记录工具回归测试，覆盖下载与保存确认的区别、旧版本确认保护、四类 Markdown 私有标记、日期有效性、Unicode 文件名及记录筛选。公开源文件与产物隔离检查通过，初始化仍新增 0 个文件。
- 公开 `npm run check` 与私有 `npm run private:check` 均通过。
- 隔离测试覆盖私有元数据、跨目录导入、Markdown include、资源引用和构建产物标记。
- 使用临时私有笔记完成双构建验证：工作台列表、文章与私有搜索可找到它，公开输出全部文件均不含其标识；验证后已移除。
- 公开开发服务器请求私有文件返回 403；公开首页、工作台首页与记录工具返回 200。
- 检查到两个开发端口均只监听 `127.0.0.1`；初始化重复执行新增 0 文件，已有内容未覆盖。
- 浏览器控制连接仍不可用，工作台视觉、下载按钮和离页提示尚未完成浏览器实测。
