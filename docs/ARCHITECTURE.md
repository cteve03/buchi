# 不迟交 · 技术选型与架构设计

![四层架构](images/architecture.png)

## 1. 架构目标

一个可独立运行、可被外部用户访问的最小完整项目：

- 四层齐全：表现层、服务层、数据层、部署层缺一不可；
- 先定接口契约，再写实现；
- 每个迭代都能运行、能演示；
- 部署后实验五的旧地址不受影响（共享隧道场景）；
- 数据按用户隔离，安全边界清晰。

## 2. 四层职责与通信

| 层 | 技术 | 职责 | 与相邻层的通信 |
|---|---|---|---|
| 表现层 | Vue 3.5 + Vite 8 + Vue Router 5 | 页面、组件、表单校验、倒计时、筛选、响应式、Toast / 确认弹窗 | `fetch` 调 HTTPS JSON API；`Authorization: Bearer <JWT>` |
| 服务层 | Node.js 22.12+ + Express 5 | 路由、JWT 鉴权、Zod 校验、课程 / 任务业务、统计、统一响应、静态资源托管 | 通过 better-sqlite3 执行预编译 SQL |
| 数据层 | SQLite 3（better-sqlite3 12） | users / courses / tasks、约束、索引、外键、事务 | 本地文件 `server/data/app.db` |
| 部署层 | SakuraFrp HTTPS 隧道 + 本地反向代理 + Node 进程 | 公网入口、TLS、路径分流、进程启停、健康检查 | 隧道 → 代理 3002 → 项目 3001（其它路径 → 实验五 3000） |

## 3. 技术选型

### 3.1 表现层：Vue 3 + Vite

- **候选**：Vue 3 + Vite / React + Vite / 小程序 / 桌面 GUI。
- **选择 Vue 3 + Vite**：单文件组件把模板、逻辑、样式放在一起，适合小项目快速迭代；响应式系统足以管理登录用户、任务列表、筛选与弹窗；Vite 构建快，适合反复演示和测试。
- **放弃小程序**：需要平台审核、开发者工具与正式 AppID；用户需要安装或搜索，真实试用门槛高。Web 用手机浏览器即可打开。
- **放弃 React**：也能完成，但本项目页面少、交互集中在表单和列表，Vue 的模板写法更直接；没有必须使用 React 的理由。
- **代价**：需要自己写移动端适配；没有现成 UI 组件库，样式完全自建；首次加载需要下载 JS/CSS（构建后约 120 KB JS + 29 KB CSS，gzip 约 54 KB）。

### 3.2 服务层：Node.js + Express 5

- **候选**：Express / Spring Boot / FastAPI / NestJS。
- **选择 Express**：轻、薄、路由直观；与前端同为 JavaScript，字段名和枚举可以快速对齐；中间件生态满足 JWT、校验、安全头、限流与静态托管。
- **放弃 Spring Boot**：需要 JVM、较重的构建与启动，课程演示机器上不必要；对本项目的 CRUD 规模属于过度设计。
- **放弃 FastAPI**：Python 本身没问题，但项目已选 Node，保持单语言降低切换成本；FastAPI 的自动文档是优点，本项目用 `docs/API.md` 手动维护契约。
- **放弃 NestJS**：依赖注入和模块化更适合大团队，本项目的业务只有 3 个实体，直接分层即可。
- **运行版本说明**：原计划写的是 Node.js 20；实际使用 Node.js 24.12 开发与部署。Vite 8 要求 Node ≥ 20.19，Vitest 5 要求 Node ≥ 22.12，因此项目 `engines` 设为 `>=22.12.0`。这是在选型阶段就明确的版本约束，不是临时加上的。

### 3.3 数据层：SQLite

- **候选**：SQLite / MySQL / PostgreSQL / MongoDB。
- **选择 SQLite（better-sqlite3）**：零配置、单文件、可以直接随项目复制；本机已有 MySQL，但多一个服务就多一套启动、账号、备份流程；当前用户量小，单文件足够。
- **放弃 MySQL / PostgreSQL**：需要数据库服务、账号密码、迁移脚本；部署层是隧道而不是云数据库，SQLite 更稳。
- **放弃 MongoDB**：任务与课程的关系清晰，关系型更自然；本项目的查询模式（按用户 + 截止时间排序、按状态聚合）用 SQL 更直接。
- **代价**：并发写弱、没有网络访问能力、备份需要停服或 WAL 快照；将来多用户协作时需要迁移。
- **ORM 选择**：没有使用 ORM，直接使用 better-sqlite3 的预编译语句。好处是 SQL 可见、参数化、没有隐式查询；代价是映射与查询需要手写，但目前只有三张表和四个查询文件，手工成本可控。

### 3.4 认证与安全

- **JWT + bcrypt**：登录签发 7 天 JWT；密码用 bcryptjs 加盐哈希（生产 10 轮，测试 4 轮加速）。
- **为什么不用服务端 session**：本项目只有一个 Node 进程，JWT 无状态、部署简单；但 token 存在 `localStorage`，存在 XSS 风险。当前通过 Helmet CSP 限制脚本来源、不自托管第三方的脚本、不渲染用户 HTML（Vue 插值）降低风险；下一迭代可考虑 HttpOnly Cookie + CSRF 防护。
- **用户隔离**：所有任务 / 课程查询都带 `user_id = req.user.id`；访问、修改、删除他人资源返回 403；请求体里的 `user_id` 被 Zod 剥离，不能越权写入。
- **输入校验**：Zod 校验用户名、密码、课程名、标题、类型、截止时间、备注、查询参数；非法 JSON 返回 400，超大请求体返回 413。
- **其他**：Helmet 安全响应头；登录 / 注册限流；SQL 全部参数化；搜索的 `%` / `_` 做字面量转义；不把密码哈希写进任何响应。

### 3.5 测试

- **候选**：Vitest + Supertest / Jest + supertest / 仅手工测试。
- **选择 Vitest + Supertest + Playwright**：与 Vite 共享配置、启动快；Supertest 直接测 Express 应用；Playwright 使用本机 Edge，跑真实浏览器、真实网络和真实 375px 视口。
- **代价**：Playwright 需要本机浏览器（用 `channel: 'msedge'`，不额外下载 Chromium）；E2E 比单元测试慢，但只保留 4 条主链路。

### 3.6 部署层：共享隧道 + 反向代理

- **候选**：云服务器 / 容器平台 / SakuraFrp 隧道 / Cloudflare 临时隧道。
- **选择 SakuraFrp 隧道**：本机已经安装并登录，已有 HTTPS 证书和可用的 `classhub_demo` 隧道；无需备案、购买服务器或额外账号。
- **不新申请隧道**：免费套餐只有 2 条隧道且都已被占用（`dsh_ssh` 与 `classhub_demo`）。在 `classhub_demo` 的本地端口前加一层反向代理，就能让实验五和实验六共享同一条 HTTPS 隧道：
  - `/api/*`、`/web/*` 及**其他所有路径** → 实验五 3000，旧链接不变；
  - `/buchi/*` → 去掉前缀 → 实验六 3001。
- **代价**：公网地址依赖本机开机、Node 进程在线和 SakuraLauncher 在线；不是高可用部署；免费隧道带宽 10 Mbps、每月流量有限。下一迭代可迁移到云主机 + 域名 + 定时备份。
- **Vite 子路径**：部署构建使用 `npm run build:buchi`（`--base=/buchi/`），Vue Router 使用 `import.meta.env.BASE_URL`；API 基地址是 `${BASE_URL}api`，开发时是 `/api`，部署时是 `/buchi/api`。
- **启动脚本**：`启动在线演示.bat` 会启动 3001 服务与 3002 代理，必要时拉起 SakuraLauncher，并做本地与公网健康检查；`停止在线演示.bat` 只停 3001 / 3002，不动 3000。

## 4. 部署拓扑

```
[浏览器 桌面/手机]
        │ HTTPS
        ▼
[SakuraFrp 隧道 classhub_demo]  远端 37974，auto_https = auto
        │ HTTP 127.0.0.1:3002
        ▼
[本地反向代理 deploy/proxy.mjs]
        ├── /buchi/*  → 去掉 /buchi → 127.0.0.1:3001
        │       [Express + Vue dist-buchi + SQLite]  ← 本项目
        └── 其他路径  → 127.0.0.1:3000
                [实验五 校园跑腿后端，保持原样]
```

- 代理转发时保留查询串与 `Authorization` 头，并追加 `X-Forwarded-*`。
- 公网地址：`https://api.u2550898.nyat.app:37974/buchi/`。
- 验证：`/buchi/api/health` → 200（本项目）；`/api/health`、`/web/` → 200（实验五）；`/buchi/` 返回本项目页面。

## 5. 核心数据流

![核心数据流](images/dataflow.png)

一次新建任务：表单 → 浏览器本地时间转 UTC ISO → `POST /buchi/api/tasks` → 反向代理去掉 `/buchi` → Express 鉴权 / Zod 校验 / 课程归属检查 → SQLite `INSERT` → 统一响应 → 前端重新拉取清单与统计 → 任务卡片、倒计时、逾期标签、统计卡片更新。

一次首页加载：`GET /buchi/api/tasks?view=...` 与 `GET /buchi/api/stats/summary` → 代理 → Express 组装 `WHERE t.user_id = ?` 与视图条件 → SQLite 列表 / COUNT / `SUM(CASE WHEN ...)` → 响应 → Vue 渲染。

## 6. 关键设计决策

1. **时间统一存 UTC ISO-8601**：所有接口、数据库字段、测试都使用同一种格式；前端只在显示时转本地时区。这样“今日 / 7 天内”的后端查询和前端倒计时不会因为字符串格式不一致而错位。
2. **逾期不落库**：`overdue = status === 'TODO' && due_at < now`，避免状态字段与时间字段不一致；已完成的任务不标逾期。
3. **状态只有 TODO / DONE**：不需要中间状态；`completed_at` 可空，完成时写入，取消完成清空；避免“完成时间”与状态脱节。
4. **视图与统计统一口径**：今日 / 7 天内只列 / 只统计未完成；这是联调中真实发现并修正的差异（见 PROCESS.md）。
5. **删除课程不删任务**：`ON DELETE SET NULL`，避免用户误删课程导致作业记录丢失；前端确认弹窗会提示“X 项任务会变为未分类”。
6. **接口契约先行**：先写 `docs/API.md` 与表结构，再写实现；字段名、枚举、时间格式、错误码一次对齐。
7. **分页**：列表默认 `size=20`，前端用 10；服务端限制最大 100，防止一次拉取过多。
8. **统计用 MySQL 风格的 `SUM(CASE WHEN ...)`**：一条 SQL 得到 6 个数字，不用 6 次查询。
9. **静态托管与子路径**：生产由 Express 托管 Vite 产物；`/buchi/` 构建与 `/` 构建分开，开发与部署互不影响。
10. **部署代理独立于业务**：反向代理只做 HTTP 转发，不改动业务代码；将来换云主机时可以直接去掉代理，只保留 Express。

## 7. 风险与预案

| 风险 | 影响 | 预案 / 当前处理 |
|---|---|---|
| 免费隧道只有 2 条，已全部占用 | 无法新增第三条隧道 | 复用 `classhub_demo` + 反向代理；备份旧隧道配置；验证实验五 `/api`、`/web` 不变 |
| 电脑关机 / SakuraLauncher 退出 | 公网地址不可用 | 启动脚本可一键恢复；README 明确说明；下一迭代迁移云主机 |
| 免费隧道带宽 / 流量有限 | 大文件下载或高并发会慢 | 本项目只传输 JSON 和少量静态资源；视频放本机演示，不做高并发下载 |
| 代理后所有请求来自 127.0.0.1 | 登录限流变成全局窗口 | 部署设为 200 次 / 10 分钟；`TRUST_PROXY` 保留开关；后续按真实 IP 限流 |
| 证书过期 / 自动 HTTPS 失败 | 浏览器证书错误 | 使用 Sakura 自动证书；检查节点状态；失败时改用 Cloudflare 临时隧道作为应急方案 |
| SQLite 并发写 | 高并发写入会锁库 | 个人项目足够；设置 `busy_timeout`；未来迁移 PostgreSQL |
| JWT 存在 localStorage | XSS 风险 | CSP、无第三方脚本、Vue 插值；未来改 HttpOnly Cookie |
| 真实用户样本不足 | 需求验证不充分 | 本人已完成 1 次真实试用；B、C 记录位置已预留，不编造 |
| 子路径部署配置错误 | 页面 404 或 API 打到实验五 | `build:buchi`、Router base、API base 三处统一；E2E 与代理健康检查覆盖本地，公网人工验证 |
| 演示数据被访客修改 | 演示账号数据变化 | 演示账号仅用于展示；正式试用建议注册个人账号；可 `npm run seed -- --reset` 重置 |

## 8. 为什么这套架构适合“实验六”

- 四层都可以单独替换：表现层换小程序、数据库换 PostgreSQL、部署层换云主机，业务层接口不变。
- 每层都有可验证证据：接口测试、组件测试、E2E、公网健康检查、真实用户试用。
- 范围克制：只有三张表、三个页面、四组接口，能在课程周期内完成并解释每一处取舍。
