# 测试与验证记录

## 1. 环境

| 项 | 版本 / 配置 |
|---|---|
| 操作系统 | Windows 11（本机） |
| Node.js | v24.12.0（项目要求 ≥ 22.12） |
| npm | 11.6.2 |
| SQLite | 3.53.2（better-sqlite3 12） |
| 浏览器 | Microsoft Edge 159（Playwright `channel: 'msedge'`，headless） |
| 测试框架 | Vitest 5.1.2 + Supertest 7 + @vue/test-utils 2.4.6 + Playwright 1.66.1 |
| 测试数据 | 接口 / 组件测试使用 `:memory:` SQLite 与固定时间 `2026-12-23T11:00:00Z`（上海时间 19:00）；E2E 使用独立 `server/data/e2e.db`，每次运行前删除重建 |

## 2. 执行方式与结果

```powershell
npm test          # server: 43 passed；web: 27 passed
npm run test:e2e  # build + Playwright: 4 passed
```

| 套件 | 文件 | 通过 / 总数 | 结果 |
|---|---|---|---|
| 服务端接口 | tests/auth.test.js | 13 / 13 | ✅ |
| 服务端接口 | tests/courses.test.js | 9 / 9 | ✅ |
| 服务端接口 | tests/tasks.test.js | 18 / 18 | ✅ |
| 服务端时区 | tests/time.test.js | 3 / 3 | ✅ |
| 前端工具 | src/utils/time.test.js | 13 / 13 | ✅ |
| 前端组件 | src/components/TaskCard.test.js | 5 / 5 | ✅ |
| 前端组件 | src/components/StatCards.test.js | 4 / 4 | ✅ |
| 前端组件 | src/components/TaskFormModal.test.js | 5 / 5 | ✅ |
| 端到端 | tests/e2e/flow.spec.js | 4 / 4 | ✅ |
| 合计 | | **74 / 74** | **100%** |

原始输出文件：

- `提交材料/测试记录/单元与接口测试输出.txt`
- `提交材料/测试记录/E2E测试输出.txt`

## 3. 用例矩阵

| 编号 | 类别 | 场景 | 预期 | 实际 | 结果 |
|---|---|---|---|---|---|
| T01 | 正常 | 注册新用户 | 201 + token + user，不返回密码哈希 | 符合 | ✅ |
| T02 | 正常 | 登录 demo / demo1234 | 200 + token | 符合 | ✅ |
| T03 | 正常 | 新建任务（标题/课程/类型/截止/备注） | 201，due_at 归一化为 UTC ISO | 符合 | ✅ |
| T04 | 正常 | 任务列表默认按 due_at 升序 | 顺序与截止时间一致 | 符合 | ✅ |
| T05 | 正常 | 完成任务 | status=DONE，completed_at=当前时间 | 符合 | ✅ |
| T06 | 正常 | 取消完成 | status=TODO，completed_at=null | 符合 | ✅ |
| T07 | 正常 | 删除课程 | 任务保留，course_id 置空，detached_tasks 计数正确 | 符合 | ✅ |
| T08 | 参数异常 | 任务标题为空/全空格 | 400 + 中文提示 | 符合 | ✅ |
| T09 | 参数异常 | 截止时间为空 / 非法格式 / 非法日期 | 400 | 符合 | ✅ |
| T10 | 参数异常 | 类型不在 enum、note 超 500 字、课程不存在 | 400 | 符合 | ✅ |
| T11 | 参数异常 | page=0、size=101、view=bogus、sort=bad | 400 | 符合 | ✅ |
| T12 | 参数异常 | 请求体不是合法 JSON | 400，不是 500 | 符合 | ✅ |
| T13 | 状态非法 | `PATCH /complete` 的 completed 传字符串 | 400 | 符合 | ✅ |
| T14 | 状态非法 | 重复完成 | 幂等，completed_at 不变 | 符合 | ✅ |
| T15 | 状态非法 | 访问已删除任务 | 404 | 符合 | ✅ |
| T16 | 权限越界 | 未登录访问任务 / 课程 | 401 | 符合 | ✅ |
| T17 | 权限越界 | 用户 B 访问、修改、删除用户 A 的任务 | 403 | 符合 | ✅ |
| T18 | 权限越界 | 用户 B 修改、删除用户 A 的课程 | 403 | 符合 | ✅ |
| T19 | 权限越界 | 任务请求体伪造 user_id / status | 被忽略，不越权写入 | 符合 | ✅ |
| T20 | 权限越界 | 引用他人的 course_id 创建任务 | 400 | 符合 | ✅ |
| T21 | 安全 | 密码哈希不出现在任何响应 | 响应不含 password_hash | 符合 | ✅ |
| T22 | 安全 | 过期 JWT / 伪造 JWT | 401，过期提示“已过期” | 符合 | ✅ |
| T23 | 安全 | 搜索 `%`、`_`、`100%` | 作为字面量，不返回全部任务 | 符合 | ✅ |
| T24 | 安全 | 登录接口限流（测试配置 3 次/窗口） | 第 4 次 429 | 符合 | ✅ |
| T25 | 安全 | 响应头 | nosniff、CSP 存在、无 x-powered-by | 符合 | ✅ |
| T26 | 边界 | 截止时间早于当前创建 | 允许，统计中立即算逾期 | 符合 | ✅ |
| T27 | 边界 | 3 天后截止 | 倒计时“还有 3 天” | 符合 | ✅ |
| T28 | 边界 | 1 天 2 小时后截止 | 倒计时“还有 1 天”（不是 2 天） | 符合 | ✅ |
| T29 | 边界 | 逾期 2 天 / 3 小时 / 5 分钟 | 对应“已逾期 N 天/小时/分钟” | 符合 | ✅ |
| T30 | 边界 | 已完成但已过截止 | 显示“已完成”，不标逾期 | 符合 | ✅ |
| T31 | 隔离 | 新用户统计全为 0 | total/todo/done/overdue/today/week 全 0 | 符合 | ✅ |
| T32 | 时区 | 上海 19:00 的今日 / 7 天边界 | 起止 UTC 时间正确 | 符合 | ✅ |
| T33 | 前端 | TaskCard 渲染 / 事件 | 标题、课程、类型、倒计时、事件触发 | 符合 | ✅ |
| T34 | 前端 | TaskFormModal 空标题 | 阻止提交 + 显示“请填写任务标题” | 符合 | ✅ |
| T35 | 前端 | TaskFormModal 编辑回填 | 字段、课程、类型、时间正确回填 | 符合 | ✅ |
| T36 | E2E | 游客访问首页 | 跳转登录页 | 符合 | ✅ |
| T37 | E2E | 注册、登录、课程与任务 CRUD | 全流程通过 | 符合 | ✅ |
| T38 | E2E | 筛选、搜索、完成、编辑、删除 | 结果正确，统计同步 | 符合 | ✅ |
| T39 | E2E | 删除课程，任务变未分类 | 任务保留，标签显示“未分类” | 符合 | ✅ |
| T40 | E2E | 375px 视口 | `scrollWidth - innerWidth ≤ 1`，首页 / 课程页 / 弹窗均通过 | 符合 | ✅ |
| T41 | E2E | 退出再登录 | 任务数据仍在 | 符合 | ✅ |

> 说明：T26-T32 的固定时间测试使用 `config.now` 注入 `2026-12-23T11:00:00Z`，避免测试在跨午夜时不稳定。T40 同时在 `flow.spec.js` 的移动端用例中检查首页、任务弹窗、课程页三处。

## 4. 缺陷案例（现象 → 原因 → 解决 → 回归）

### 案例 1：倒计时“还有 3 天”把 2 天 1 小时说成 3 天

- **现象**：第一次截图走查时，`实验室安全考试` 的截止时间是 12 月 25 日 20:00，当时是 12 月 23 日 19:00 左右，页面显示“还有 3 天”。实际剩余约 2 天 1 小时，容易造成紧迫感误判。
- **原因**：`countdownLabel` 对 ≥ 1 天的时间使用 `Math.ceil(diff / DAY_MS)`，把 2 天 1 小时向上取整成了 3 天。
- **解决**：≥ 1 天改为 `Math.floor(diff / DAY_MS)`，并保证最小为 1；不足 1 天仍按小时 / 分钟向上取整。这样 1 天 2 小时显示“还有 1 天”，2 天 1 小时显示“还有 2 天”，3 天整显示“还有 3 天”。
- **回归**：
  - 新增 `web/src/utils/time.test.js` 用例“超过一天但不足两天显示‘还有 1 天’，不四舍五入成 2 天”；
  - E2E 断言 `还有 1 天` / `还有 3 天` / `已逾期 2 天`；
  - 重新生成全部截图，倒计时显示正确。
- **修改位置**：`web/src/utils/time.js`；回归测试 27 项前端测试 + 4 条 E2E 全部通过。

### 案例 2：服务启动时 CSP 重复指令导致进程退出

- **现象**：第一次启动 Express 时进程直接退出，日志报 `Content-Security-Policy received a duplicate directive "upgrade-insecure-requests"`。
- **原因**：在 Helmet 的默认 CSP 指令上又加了一个 `upgradeInsecureRequests` 键，和默认的 `upgrade-insecure-requests` 重复，Helmet 拒绝启动。
- **解决**：先取 `helmet.contentSecurityPolicy.getDefaultDirectives()`，删除其中的 `upgrade-insecure-requests` 键，再传入（本地与内网演示走 HTTP，需要禁用升级）。
- **回归**：`tests/auth.test.js` 断言响应含 CSP 且无 `x-powered-by`；服务正常启动；公网 `/buchi/`、`/buchi/api/health` 均 200。
- **修改位置**：`server/src/app.js`。

## 5. 联调差异案例

### 差异 1：视图“今日到期 / 7 天内”与统计卡片口径不一致

- **现象**：统计接口对今日 / 7 天内只统计 `TODO`，但列表 `view=today` / `view=week` 最初包含 `DONE`。页面上会出现“今日到期 2”但点进去列表有 3 条（其中一条已完成），用户会怀疑数字错了。
- **原因**：统计查询与列表视图是两处独立实现，最初没有把“视图只展示未完成”的约定写进接口文档与测试。
- **解决**：在 `view=today` / `view=week` 的 SQL 条件中加 `t.status = 'TODO'`；明确 `done / all` 才包含已完成；把口径写进 `docs/API.md` 与 `docs/DATA_MODEL.md`，并用接口测试锁定。
- **回归**：`tests/tasks.test.js` 的视图筛选与统计测试、E2E 的今日 / 7 天内视图用例通过。

### 差异 2：共享隧道子路径导致前端 API 与路由基地址变化

- **现象**：本地开发时 API 是 `/api`、路由是 `/`；部署到 `https://.../buchi/` 后，如果继续用绝对 `/api`，请求会打到实验五；静态资源 `/assets/*` 也会落到实验五。
- **原因**：共享隧道用路径分流，因此前端运行基地址从 `/` 变成了 `/buchi/`。
- **解决**：新增 `npm run build:buchi`（Vite `--base=/buchi/`、输出 `dist-buchi`）；`api.js` 使用 `${import.meta.env.BASE_URL}api`；Router 使用 `createWebHistory(import.meta.env.BASE_URL)`；反向代理在转发 `/buchi/*` 时去掉前缀。开发构建仍然保持 `/`。
- **回归**：代理健康检查 `/buchi/api/health` 200；公网登录、任务清单、新建任务在 `/buchi/` 下通过；`/api/health` 与 `/web/` 仍是实验五。

### 差异 3：本人试用时发现的两处 API 层约束（类型枚举与时间格式）

- 任务类型只接受 `homework / experiment / exam / other`，前端映射为“作业 / 实验 / 考试 / 其他”；截止时间必须带 `Z` 或 `±HH:MM` 的 ISO-8601 字符串。
- 这不是缺陷，而是接口契约约束；已写入 `docs/API.md`，并在表单提交前用 `new Date(value).toISOString()` 与类型映射处理。本人反馈“界面上已经转成中文、用户不会直接碰到”，报告中将这两条作为联调差异记录，而不是隐藏起来。

## 6. 手工与公网验证

| 检查 | 命令 / 方式 | 结果 |
|---|---|---|
| 本地健康 | `http://127.0.0.1:3001/api/health` | 200，db ok |
| 代理健康 | `http://127.0.0.1:3002/buchi/api/health` | 200，本项目 |
| 实验五健康（经代理） | `http://127.0.0.1:3002/api/health` | 200，实验五 |
| 公网健康 | `https://api.u2550898.nyat.app:37974/buchi/api/health` | 200 |
| 公网页面 | 浏览器打开 `/buchi/`，demo 登录 | 正常，8 条未完成 / 2 条逾期 / 今日 2 / 7 天内 6 |
| 公网实验五 | 浏览器打开 `/web/`，请求 `/api/health` | 正常，实验五未受影响 |
| 手机宽度 | 375×812，首页 / 弹窗 / 课程页 | 无横向滚动（E2E 断言与本人试用） |
| 真实用户 | 本人用 demo 登录、新建任务、标记完成、删除测试任务、检查手机 | 4/5，原话见 `docs/USER_RESEARCH.md` |

## 7. 尚未覆盖与后续

- 未做真机（iOS / Android 实体手机）测试，只做了 375px 视口 + 桌面浏览器响应式检查；本人用手机宽度走查通过。
- 未做高并发 / 压力测试；SQLite 单文件的并发写能力有限，已在风险中说明。
- 未做自动化可访问性扫描（如 axe）；已做基本语义标签、键盘 Esc 关闭弹窗与焦点圈。
- 真实用户试用只完成 1 人；B、C 的反馈收集与回归需要补录。
- 自动提醒、导出、共享课程的代码尚未实现，列在 P2 与下一迭代。
