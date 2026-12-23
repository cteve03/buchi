# 不迟交 · 接口文档（v1.0.0）

## 0. 接口约定

| 项 | 约定 |
|---|---|
| 本地基地址 | `http://127.0.0.1:3001/api` |
| 公网基地址 | `https://api.u2550898.nyat.app:37974/buchi/api` |
| 数据格式 | `Content-Type: application/json; charset=utf-8` |
| 鉴权 | 登录 / 注册返回 JWT，之后请求带 `Authorization: Bearer <token>`；有效期 7 天 |
| 统一响应 | `{ "code": 0, "message": "ok", "data": ... }` |
| 错误响应 | `{ "code": 400, "message": "中文说明", "data": null }`，HTTP 状态码与 code 一致 |
| 时间 | 请求与响应都使用 UTC ISO-8601，例如 `2026-12-25T15:59:00.000Z`；前端负责本地时区转换 |
| ID | 正整数；非法 ID 返回 400 |
| 分页 | `page` 从 1 开始，`size` 默认 20、最大 100；超界返回 400 |
| 错误码 | 400 参数 / 401 未登录或凭证过期 / 403 无权限 / 404 不存在 / 409 冲突 / 413 请求体过大 / 429 限流 / 500 服务端错误 |
| 请求体上限 | 100 KB；不是合法 JSON 返回 400 |
| 登录限流 | `/api/auth/login`、`/api/auth/register` 共享限流窗口；默认 10 分钟 50 次，部署配置为 200 次，超过返回 429 |
| 跨域 | 生产为同源访问（`/api` 与前端同域）；开发由 Vite 代理 `/api`，因此没有配置 CORS |

> 说明：任务类型只接受 `homework / experiment / exam / other`，截止时间必须是带 `Z` 或 `±HH:MM` 时区的 ISO-8601 字符串。前端负责把中文类型与 `datetime-local` 转成这两个约定；这是本人试用时专门记录的两处 API 层约束，已写入接口契约与 E2E。

## 1. 健康检查

### GET /api/health

不要求登录。返回服务与数据库状态，用于部署检查。

```json
{
  "code": 0,
  "message": "ok",
  "data": { "status": "ok", "db": "ok", "time": "2026-12-23T11:39:09.164Z", "version": "1.0.0" }
}
```

## 2. 认证

### POST /api/auth/register

请求：

```json
{ "username": "demo", "password": "demo1234" }
```

- `username`：2-20 位字母、数字、下划线或汉字；忽略大小写唯一。
- `password`：6-64 位。密码只在服务端做 bcrypt 哈希，不落库明文、不回传。

成功（201）：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": { "id": 1, "username": "demo", "created_at": "2026-12-23T11:00:00.000Z" }
  }
}
```

错误：

- 400 用户名格式 / 密码长度不合法；
- 409 用户名已被注册（忽略大小写）。

### POST /api/auth/login

请求：`{ "username": "demo", "password": "demo1234" }`

成功（200）：与注册相同的 `token + user`。
失败（401）：`{ "code": 401, "message": "用户名或密码不正确", "data": null }`。用户不存在与密码错误使用同一条提示，避免枚举用户名。

### GET /api/auth/me

需要登录。返回当前用户：

```json
{ "code": 0, "message": "ok", "data": { "id": 1, "username": "demo", "created_at": "..." } }
```

无 token、token 非法或过期返回 401。

## 3. 课程

所有课程接口都需要登录，并且只能操作自己的课程。

### GET /api/courses

返回 `{ items: Course[] }`，按创建顺序。`Course`：

```json
{
  "id": 1,
  "name": "数据结构",
  "teacher": "王老师",
  "term": "2026 秋",
  "created_at": "2026-12-23T11:00:00.000Z",
  "task_count": 3,
  "todo_count": 2
}
```

### POST /api/courses

```json
{ "name": "数据结构", "teacher": "王老师", "term": "2026 秋" }
```

- `name` 必填、1-40 字；`teacher` 最多 40 字；`term` 最多 20 字。
- 同账号课程名唯一（忽略大小写）。
- 成功 201，返回 `Course`；空名 400；重名 409。

### PUT /api/courses/{id}

请求体同 POST（全量替换 `name / teacher / term`）。成功 200 返回 `Course`；不是自己的课程 403；不存在 404；重名 409。

### DELETE /api/courses/{id}

删除课程，其下任务通过外键 `ON DELETE SET NULL` 变成未分类，不删除任务。

```json
{ "code": 0, "message": "ok", "data": { "id": 1, "detached_tasks": 3 } }
```

## 4. 任务

所有任务接口都需要登录；所有查询都以 `req.user.id` 过滤。访问他人任务返回 403，任务不存在返回 404。

### 任务对象

```json
{
  "id": 4,
  "course_id": 3,
  "course_name": "计算机网络",
  "title": "实验：Wireshark 抓包分析",
  "type": "experiment",
  "due_at": "2026-12-23T15:59:00.000Z",
  "note": "抓取一次 TCP 三次握手，写 1 页分析。",
  "status": "TODO",
  "completed_at": null,
  "created_at": "2026-12-23T11:00:00.000Z"
}
```

- `type`：`homework | experiment | exam | other`。
- `status`：`TODO | DONE`。
- `course_id` 可为空；为空时 `course_name` 为 `null`。
- `completed_at` 仅在 DONE 时有值。
- “逾期”不是数据库字段，由前端用 `due_at` 与当前时间比较得出；服务端统计接口也会计算，但不存储。

### GET /api/tasks

查询参数：

| 参数 | 可选值 / 约束 | 默认 | 说明 |
|---|---|---|---|
| `view` | `all / todo / today / week / done / overdue` | `all` | 视图；口径见下表 |
| `status` | `TODO / DONE` | 无 | 额外按状态过滤；可与 view 组合 |
| `course_id` | 正整数 | 无 | 按课程筛选；他人的课程返回空集合 |
| `q` | 最长 60 字 | 无 | 搜索标题、备注、课程名；`%`、`_` 被转义为字面量；ASCII 大小写不敏感 |
| `page` | 1-100000 | `1` | 页码 |
| `size` | 1-100 | `20` | 每页数量 |
| `sort` | `due / due_desc / created / title` | `due` | 截止时间升序 / 降序 / 最近创建 / 标题 |

视图口径（`status` 过滤是额外的 AND 条件）：

| view | 含义 |
|---|---|
| `all` | 该用户全部任务（含已完成） |
| `todo` | `status = TODO`；包含已逾期任务 |
| `overdue` | `status = TODO` 且 `due_at < now` |
| `today` | `status = TODO` 且 `due_at` 落在当前时区的今天 `[00:00, 24:00)` |
| `week` | `status = TODO` 且 `due_at` 落在 `[今天 00:00, 今天 00:00 + 7 天)` |
| `done` | `status = DONE` |

> 统计卡片与视图使用同一口径：今日到期、7 天内只统计未完成；已完成任务只在“已完成 / 全部”中出现。

响应：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "items": [ /* Task[] */ ],
    "page": 1,
    "size": 10,
    "total": 8,
    "total_pages": 1,
    "view": "todo",
    "sort": "due"
  }
}
```

### GET /api/tasks/{id}

返回单个 `Task`。不存在 404；不是本人任务 403；ID 非法 400。

### POST /api/tasks

```json
{
  "title": "第 6 章作业",
  "course_id": 1,
  "type": "homework",
  "due_at": "2026-12-24T15:59:00.000Z",
  "note": "图的遍历两道编程题。"
}
```

- `title` 必填、1-80 字；`due_at` 必填、带时区的 ISO-8601；`type` 默认 `homework`；`note` 最多 500 字；`course_id` 可为 `null`。
- 允许 `due_at` 早于当前时间（补交场景），创建后立即计为逾期。
- 课程必须属于当前用户，否则 400。
- 请求体里的 `user_id`、`status`、`completed_at` 会被忽略（Zod 对象默认剥离未声明字段），不会被用来越权写入。
- 成功 201 返回 `Task`（新任务始终 `status=TODO`、`completed_at=null`）。

### PUT /api/tasks/{id}

请求体与 POST 相同（全量替换可编辑字段），状态不变。成功 200 返回更新后的 `Task`；不是本人 403；课程不属于当前用户 400；不存在 404。

### PATCH /api/tasks/{id}/complete

请求体可选：

```json
{ "completed": true }
```

- 传布尔值时显式置为 DONE 或 TODO；不传时在 TODO / DONE 之间切换。
- 变为 DONE 时写入 `completed_at`；取消完成时清空。
- 已经 DONE 再传 `{ "completed": true }` 保持幂等，不清空原 `completed_at`。
- 成功 200 返回 `Task`。

### DELETE /api/tasks/{id}

成功 200 返回 `{ "id": 4 }`；再次访问 404。

## 5. 统计

### GET /api/stats/summary

只统计当前用户的未完成任务（`todo`、`overdue`、`today`、`week`），另有 `done` 与 `total` 便于展示。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "total": 9,
    "todo": 8,
    "done": 1,
    "overdue": 2,
    "today": 2,
    "week": 6,
    "generated_at": "2026-12-23T11:52:40.552Z",
    "timezone": "Asia/Shanghai"
  }
}
```

口径：

- `overdue`：TODO 且 `due_at < now`；
- `today`：TODO 且 `due_at` 在服务器时区（默认 `Asia/Shanghai`）当天；
- `week`：TODO 且 `due_at` 在 `[当天 00:00, 当天 00:00 + 7 天)`；
- `done`：DONE 数量；`total = todo + done`。

## 6. curl 示例

```powershell
# 登录
$login = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:3001/api/auth/login" `
  -ContentType "application/json" -Body (@{ username = "demo"; password = "demo1234" } | ConvertTo-Json)
$token = $login.data.token
$h = @{ Authorization = "Bearer $token" }

# 列表（未完成，按截止时间升序）
Invoke-RestMethod -Uri "http://127.0.0.1:3001/api/tasks?view=todo&sort=due&size=10" -Headers $h

# 新建任务
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:3001/api/tasks" -Headers $h `
  -ContentType "application/json" -Body (@{
    title = "第 6 章作业"; course_id = 1; type = "homework";
    due_at = "2026-12-24T15:59:00.000Z"; note = "图的遍历"
  } | ConvertTo-Json)

# 标记完成
Invoke-RestMethod -Method Patch -Uri "http://127.0.0.1:3001/api/tasks/1/complete" -Headers $h `
  -ContentType "application/json" -Body (@{ completed = $true } | ConvertTo-Json)

# 公网健康检查（部署验证）
Invoke-WebRequest "https://api.u2550898.nyat.app:37974/buchi/api/health" -UseBasicParsing
```

## 7. 错误示例

```json
{ "code": 400, "message": "标题不能为空", "data": null }
{ "code": 401, "message": "登录已过期，请重新登录", "data": null }
{ "code": 403, "message": "无权访问该任务", "data": null }
{ "code": 404, "message": "任务不存在", "data": null }
{ "code": 409, "message": "该用户名已被注册，换一个试试", "data": null }
{ "code": 429, "message": "操作太频繁，请稍后再试", "data": null }
```

## 8. 已知接口层约束

1. `type` 使用英文枚举，前端映射为“作业 / 实验 / 考试 / 其他”；如果直接调用接口，必须传英文值。
2. `due_at` 必须是带 `Z` 或 `±HH:MM` 的 ISO-8601 时间；前端 `datetime-local` 先转换再提交。
3. 所有接口都以登录用户为边界，不提供管理员角色；课程与任务不能用 `user_id` 参数跨用户读取。
4. 登录限流按来源 IP 统计；部署在隧道 / 代理后面时，默认所有请求来自本机，因此实际上按全局窗口限流。需要按真实 IP 限流时，可将 `TRUST_PROXY=1` 并让代理追加 `X-Forwarded-For`（当前部署未开启）。
