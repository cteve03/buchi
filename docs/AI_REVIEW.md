# AI 辅助开发与审查记录

## 1. 使用方式

- 工具：DeepSeek Harness 编码代理（deepseek-flash 模型），通过读写文件、运行命令、执行测试与浏览器自动化完成协作。
- AI 参与：部分服务端 / 前端代码、测试用例、文档与示意图初稿、部署代理与启停脚本、演示视频脚本。
- 本人（陈夏新）决定：项目选题与定位、只做“截止时间”的范围、四层技术栈的大方向、复用实验五隧道 + 反向代理的部署方案、真实用户试用与反馈策略。
- 真实反馈来源：本人在公网 `/buchi/` 上实际试用后给出的 4/5 评分与原话；B、C 的反馈尚未收集，报告不编造。

## 2. 生成位置与审查结论

| 位置 | AI 生成内容 | 自动化验证 | 人工 / 走查发现 | 结果 |
|---|---|---|---|---|
| `server/src/routes/auth.js` | 注册、登录、/me、限流 | 13 项接口测试：重复用户名、错误密码、伪造与过期 JWT、畸形 JSON、CSP 等 | 无功能问题 | 通过 |
| `server/src/routes/courses.js` | 课程 CRUD、重名 409、删除置空 | 9 项测试：权限、重名、任务计数、级联置空 | 无 | 通过 |
| `server/src/routes/tasks.js` | 任务 CRUD、视图、搜索、分页、完成切换 | 18 项测试：边界、越权、LIKE 通配符、幂等、状态 | 视图与统计口径不一致（已修，见下） | 通过 |
| `server/src/schemas.js` | Zod 校验与枚举 | 参数异常、类型、时间、长度、状态非法 | 本人指出 type 枚举与 due_at ISO 约束需写入接口文档 | 通过，文档已补充 |
| `server/src/app.js` | Helmet、JSON 限制、静态托管、错误处理 | CSP 安全头测试、畸形 JSON 400、API 404 | 启动时 CSP 重复指令导致崩溃（已修） | 通过 |
| `server/src/time.js` / `web/src/utils/time.js` | 时区、自然日边界、倒计时 | 时区测试 3 项、时间工具 13 项 | 倒计时向上取整导致 2 天 1 小时显示 3 天（已修） | 通过 |
| `web/src/views/DashboardView.vue` | 首页、筛选、搜索、完成 / 删除、分页、轮询刷新 | 4 条 E2E 覆盖完整主链路 | 工具栏初始布局生硬（已调整） | 通过 |
| `web/src/views/LoginView.vue` | 登录 / 注册、错误提示、演示账号 | E2E 注册校验、密码错误提示、登录 | 无 | 通过 |
| `web/src/views/CoursesView.vue` | 课程卡片、计数、删除确认 | E2E 课程增删改、任务置空 | 空态 / 骨架屏走查 | 通过 |
| `web/src/components/**` | TaskCard、StatCards、TaskFormModal、BaseModal、ConfirmDialog 等 | 27 项前端测试 + E2E | 弹窗初始打开时自动聚焦 / 关闭逻辑加固 | 通过 |
| `web/src/api.js` / `router.js` | token、统一请求、错误、子路径 base | 开发 / 子路径 / 公网三套环境 | 子路径下 API 与 Router base 需调整（已修） | 通过 |
| `tests/**`、`web/src/**/*.test.js` | 测试草稿与断言 | 逐项运行；74/74 通过 | 测试自身 1 处严格定位器问题（已修） | 通过 |
| `deploy/proxy.mjs`、`scripts/**` | 反向代理、E2E 服务、看板 / 截图 / 视频脚本 | 本地 + 公网健康检查；`/api`、`/web` 回归 | 无 | 通过 |
| `docs/**`、`提交材料/**` | 说明书、报告初稿、图表、测试记录 | 对照代码与命令输出核对 | 本人提供真实原话；提交前需最终复核 | 待本人复核 |

## 3. 重点人工验证项（AI 生成代码里最需要人看的部分）

### 3.1 边界条件

- 时间：`due_at` 必须有 `Z` 或 `±HH:MM`；无时区或格式不对返回 400；过去时间允许创建并立即逾期。
- 日期：跨午夜、时区、跨年；今天 / 7 天窗口用 `Asia/Shanghai` 自然日；固定时间测试避免午夜抖动。
- 字符串：标题 1-80、备注 500、课程名 40、搜索 60；LIKE 中 `%` / `_` 转义。
- 分页：`page=0`、`size=101`、`page=abc` 返回 400；总数 / 总页数一致。
- 状态：重复完成幂等；取消完成清空 `completed_at`；已完成任务不标逾期。
- 验证证据：T08-T15、T26-T32、`tests/tasks.test.js`、`web/src/utils/time.test.js`。

### 3.2 异常处理

- 非法 JSON → 400；超大请求体 → 413；不存在接口 → 404；未登录 → 401；限流 → 429。
- 数据库外键约束失败 / 唯一约束冲突：路由内捕获并转成 409，而不是 500。
- 统一错误处理：`ApiError`、ZodError、SQLite 约束错误、未知错误分别处理；未知错误才 500，日志记录。
- 验证证据：`server/src/app.js` 的错误中间件、`tests/auth.test.js`、`tests/courses.test.js`、`tests/tasks.test.js`。

### 3.3 权限

- 所有列表 / 详情 / 更新 / 删除都从 `req.user.id` 取当前用户；不信任请求体的 `user_id`。
- 访问、修改、删除他人任务 / 课程返回 403；不存在的资源 404；非法 ID 400。
- 创建 / 修改任务时检查 `course_id` 属于当前用户；他人课程返回 400。
- 课程删除只置空任务，不越权删除他人任务。
- 验证证据：T16-T20；`tests/tasks.test.js` 的“请求体中的 user_id / status 被忽略”“访问、修改、删除、完成他人任务 403”；`tests/courses.test.js` 的 403 / 404。

### 3.4 数据一致性

- 完成状态与 `completed_at` 同步；统计 `todo + done = total`；今日 / 7 天 / 逾期互斥关系符合口径。
- 课程删除通过 `ON DELETE SET NULL` 置空 `tasks.course_id`，并返回 `detached_tasks` 计数。
- 用户名与课程名唯一性既在应用层预检查，也由数据库唯一约束兜底。
- 所有时间以同一种 UTC ISO 格式存储；前后端测试都覆盖。
- 验证证据：`tests/courses.test.js`、`tests/tasks.test.js`、`docs/DATA_MODEL.md`。

## 4. 本人试用发现的问题与处理

| 发现 | 类型 | 处理 |
|---|---|---|
| 任务类型只认 `homework/experiment/exam/other`，截止时间必须带 `Z` 的 ISO 格式 | 接口契约 / 联调差异 | 写入 `docs/API.md` 第 0 / 8 节、`docs/TESTING.md` 联调差异 3、报告第 6 章；前端映射类型、转换时间 |
| 依赖电脑打开隧道，电脑一关地址就打不开 | 体验 / 部署限制 | 写入 README、ARCHITECTURE 风险表与 USER_RESEARCH；提供启停脚本与备份；下一迭代迁移云主机 |
| 希望有到期前一天的自动提醒 | 新需求 | 进入 P2（ISSUE-14），下一迭代优先；本迭代不扩张范围 |

## 5. 提交前人工复核清单（本人执行）

- [ ] `git status` 干净；`.env`、`server/data/*.db`、`web/dist*`、`deploy/logs`、`deploy/sakura-tunnel-before.json` 没有进入版本库。
- [ ] 打开 `server/src/middleware/auth.js`，确认所有受保护路由都经过 `requireAuth`；`req.user` 只来自 JWT，不来自请求体。
- [ ] 打开 `server/src/routes/tasks.js` / `courses.js`，确认每个查询都带 `user_id = ?`，他人资源返回 403 / 404。
- [ ] 打开 `server/src/schemas.js`，确认用户输入的长度、枚举、时间格式都有约束；确认 `user_id` / `status` 不在可写字段中。
- [ ] 打开 `web/src/api.js`，确认 token 只从 `localStorage` 读取；401 会清理并跳登录；没有把 token 写进 URL。
- [ ] 检查 `server/.env` 的 `JWT_SECRET` 是至少 32 位随机值；不要把 `.env` 或数据库发给别人。
- [ ] 重跑 `npm test`、`npm run test:e2e`；确认 74/74 通过。
- [ ] 打开公网 `/buchi/`、`/buchi/api/health`、`/api/health`、`/web/`，确认实验五未受影响。
- [ ] 如果推送 Gitee / GitHub：创建仓库后 `git remote add origin <url>`、`git push -u origin main`、`git push origin release/v1.0.0 --tags`；不要提交 `.env`。
- [ ] 补录 B、C 的真实反馈；把 `docs/USER_RESEARCH.md` 与 `提交材料/用户试用记录表.md` 填好。

## 6. 未覆盖事项

- 没有做第三方渗透测试、依赖漏洞扫描（`npm audit` 未作为验收门禁）；
- 没有做压力 / 并发测试；
- 没有做实体 iOS / Android 真机测试，只做了 375px 视口与本人手机宽度走查；
- 代码级人工逐行复核尚未完成，清单见上；提交前请本人过一遍。

> 结论：AI 生成内容经过 74 项自动化测试、浏览器走查、公网部署验证和本人 1 次真实试用；权限、边界、异常、一致性四个角度的主要风险已用测试固定。人工逐行代码复核和 B/C 两位真实用户反馈是提交前仍待完成的两件事，本文件不把它们写成已完成。
