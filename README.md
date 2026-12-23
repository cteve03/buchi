# 不迟交 —— 作业与实验截止提醒系统

> 打开就能看到“最近要交什么、还剩几天”。  
> 面向同时修 4-6 门课、截止时间散落在课程平台 / 群公告 / 老师口头里的在校学生。

**在线体验：** https://api.u2550898.nyat.app:37974/buchi/ （演示账号 `demo / demo1234`）  
**演示视频：** https://api.u2550898.nyat.app:37974/buchi/demo.mp4 （约 47 秒，带字幕）  
**接口文档：** [docs/API.md](docs/API.md)　**实验报告：** [提交材料/实验报告-阅读版.md](提交材料/实验报告-阅读版.md)  
**四层技术栈：** Vue 3 + Vite ｜ Node.js 22.12+ + Express 5 ｜ SQLite（better-sqlite3）｜ SakuraFrp HTTPS 隧道 + 本地反向代理

![任务清单](docs/images/dashboard.png)

## 1. 解决什么问题

每门课的作业、实验、考试截止时间通常分散在多个地方：课程平台上有一些，群公告里有一些，老师口头说了一些，最后还要靠手机备忘录和纸质清单兜底。学生真正需要的不是又一个“全能笔记”，而是一个**打开就能看到最近要交什么、还剩几天**的清单。

“不迟交”只做“截止时间”这一件事：

- 注册 / 登录后，数据只属于自己；JWT 鉴权，密码使用 bcrypt 哈希，不保存明文。
- 按课程归类任务；支持作业、实验、考试、其他四类。
- 首页按截止时间排序，每条任务显示截止时间和倒计时；已过截止时间且未完成的任务标红并显示“已逾期 N 天”。
- 支持新增、编辑、删除、完成 / 取消完成；允许记录已经过了截止时间的补交任务。
- 支持未完成、今日到期、7 天内、已完成、全部、逾期视图，按课程筛选，按标题 / 备注 / 课程名搜索。
- 手机浏览器可用：375px 宽度下不横向滚动，弹窗变为底部抽屉。
- 统计卡片：未完成、已逾期、今日到期、7 天内。

不做：课程内容管理、社交 / 评论、附件上传。第一版只把“记截止时间、看见它、完成它”跑通。

## 2. 技术栈与四层划分

| 层 | 技术 | 在本项目中承担什么 |
|---|---|---|
| 表现层 | Vue 3.5 + Vite 8 + Vue Router 5 | 登录 / 注册、任务清单、课程管理、任务表单、筛选、倒计时、Toast 与确认弹窗、响应式布局 |
| 服务层 | Node.js 22.12+ + Express 5 + Zod + JWT + Helmet + express-rate-limit | RESTful API、鉴权与用户隔离、参数校验、统一响应与错误码、登录限流、静态资源托管 |
| 数据层 | SQLite 3（better-sqlite3 12） | users / courses / tasks 三张表、复合索引、外键约束、预编译 SQL |
| 部署层 | Windows 主机 + SakuraFrp HTTPS 隧道 + Node 反向代理 | 一条隧道同时承载实验五与实验六；`/buchi/*` 分流到本项目 3001，其他路径保持实验五 3000；`启动在线演示.bat` 一键启动 |

选型理由、放弃的方案与代价见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)；E-R 与表结构见 [docs/DATA_MODEL.md](docs/DATA_MODEL.md)。

### 部署拓扑

```
浏览器（桌面 / 手机）
   │ HTTPS
   ▼
SakuraFrp 隧道 classhub_demo（auto_https，外部 37974）
   │ HTTP 127.0.0.1:3002
   ▼
本地反向代理（deploy/proxy.mjs）
   ├─ /buchi/*  → 去掉 /buchi 前缀 → 127.0.0.1:3001（本项目）
   └─ 其他路径  → 127.0.0.1:3000（实验五，原样保留）
```

- 公网地址：`https://api.u2550898.nyat.app:37974/buchi/`
- 部署验证：`/buchi/api/health` 返回本项目；`/api/health` 与 `/web/` 仍是实验五；详见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。
- 公网地址依赖本机运行：需要 Node 服务（3001）、反向代理（3002）、实验五（3000）和 SakuraLauncher 在线。电脑关机或隧道停止后地址不可用，重新双击 `启动在线演示.bat` 即可恢复。
- 使用脚本：`启动在线演示.bat` / `停止在线演示.bat`。停止脚本只会停止 3001 与 3002，不动实验五 3000。

## 3. 本地运行

环境要求：Node.js ≥ 22.12（开发使用 24.12），npm；Windows / macOS / Linux 均可。

```powershell
# 1. 安装依赖（npm workspaces，一次安装 server + web）
npm install

# 2. 写入演示数据（demo / demo1234，4 门课、9 个任务）
npm run seed

# 3. 开发模式：Express 3001 + Vite 5173（Vite 已代理 /api）
npm run dev

# 4. 测试
npm test          # 接口测试 43 项 + 前端单元/组件测试 27 项
npm run test:e2e  # 构建前端后运行 4 条 Playwright E2E（自动启动 3102 测试服务）

# 5. 构建与启动
npm run build     # 生成 web/dist（根路径 / 构建）
npm run start     # 生产模式：3001 托管 web/dist

# 6. 子路径构建（公网部署用 /buchi/）
npm run build:buchi   # 生成 web/dist-buchi
```

- 开发模式下访问 `http://127.0.0.1:5173/`；生产根路径模式访问 `http://127.0.0.1:3001/`（需先 `npm run build`）。
- **本机注意**：本机 `server/.env` 已设置为生产模式并指向 `web/dist-buchi`，所以 `npm run start` 实际托管的是 `/buchi/` 构建。若要在 3001 根路径查看 `npm run build` 的产物，请临时把 `server/.env` 的 `WEB_DIST` 改为 `..\web\dist` 再重启；新克隆的环境不会有这个 `.env`，默认就是 `../web/dist`。
- 子路径模式需要配合 `deploy/proxy.mjs`：`npm run build:buchi`，在 `server/.env` 设置 `WEB_DIST=..\web\dist-buchi`，启动 3001 与 3002 后访问 `http://127.0.0.1:3002/buchi/`。部署脚本已经封装好。
- `npm run report:export` 会重新生成 `提交材料/实验报告-提交正文.txt`、`结果分析与心得.txt`，把 11 张图片复制到 `提交材料/images`，并检查正文字符数是否超过平台 20000 上限。
- 重置演示数据：先停止服务，再执行 `npm run seed -- --reset`（会删除 demo 用户及其课程、任务后重建）。

### 环境变量

复制 `server/.env.example` 为 `server/.env`（不入库）。生产模式必须设置至少 32 位随机 `JWT_SECRET`，否则服务会拒绝启动。主要变量：

| 变量 | 默认 | 说明 |
|---|---|---|
| `NODE_ENV` | `development` | `production` 时强制检查 `JWT_SECRET` |
| `HOST` / `PORT` | `127.0.0.1` / `3001` | 监听地址与端口 |
| `DB_PATH` | `data/app.db` | SQLite 文件路径（相对 server 目录） |
| `WEB_DIST` | `../web/dist` | 前端构建产物目录；部署为 `..\web\dist-buchi` |
| `JWT_SECRET` | 开发默认值 | 生产环境必须为至少 32 位随机串 |
| `JWT_EXPIRES_IN` | `7d` | 登录凭证有效期 |
| `AUTH_RATE_LIMIT` | `50` | 登录/注册在窗口内的最大请求数（部署设为 200） |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `600000` | 限流窗口 |
| `APP_TZ` | `Asia/Shanghai` | “今日 / 7 天内”自然日边界所用时区 |
| `TRUST_PROXY` | `0` | 是否信任反向代理的 `X-Forwarded-For` |
| `LOG_REQUESTS` | `1` | 是否打印请求日志 |

## 4. 目录结构

```
server/                        服务层
  src/
    routes/                    auth / courses / tasks / stats
    middleware/auth.js         JWT 鉴权与当前用户加载
    sql/schema.sql             建表、索引、外键与 CHECK 约束
    app.js                     Express 应用装配、安全头、静态托管、错误处理
    index.js                   启动入口、优雅关闭
    config.js db.js time.js schemas.js security.js serializers.js errors.js
  tests/                       Vitest + Supertest（43 项）
web/                           表现层
  src/
    views/                     LoginView / DashboardView / CoursesView
    components/                TaskCard / StatCards / TaskFormModal / BaseModal / ...
    stores/                    auth（token + 当前用户）/ toast
    utils/                     time（倒计时、格式化）、labels（类型、视图、排序）
    api.js router.js main.js App.vue styles.css
  public/                      favicon 等静态资源
deploy/                        proxy.mjs、启停脚本、日志目录（日志不入库）
docs/                          需求、架构、数据模型、接口、测试、过程、用户反馈、AI 审查、图片
tests/e2e/                     Playwright 端到端测试
scripts/                       测试服务、Issue 看板生成、截图、演示视频录制
提交材料/                      平台提交正文、结果分析与心得、图片、演示视频、试用记录表
```

## 5. 测试与验证

| 类别 | 工具 | 数量 | 覆盖 |
|---|---|---|---|
| 接口测试 | Vitest + Supertest | 43 | 注册登录、JWT 过期/伪造、课程与任务 CRUD、视图/搜索/分页、完成幂等、统计、用户隔离、越权 403/404、参数校验、SQL 注入式输入、LIKE 通配符转义、登录限流、CSP 安全头 |
| 前端测试 | Vitest + @vue/test-utils | 27 | 倒计时 / 逾期 / 日期格式化、TaskCard、StatCards、TaskFormModal 校验与提交、时区边界 |
| 端到端 | Playwright + Edge | 4 | 注册登录、课程与任务完整主链路、筛选/完成/编辑/删除、课程删除置空、375px 无横向滚动、重新登录数据仍在 |
| 手工 / 公网 | 浏览器 + PowerShell | — | 公网 `/buchi/`、`/buchi/api/health`、`/api/health`、`/web/`；本人真实试用（4/5） |

测试明细、代表性用例与缺陷案例见 [docs/TESTING.md](docs/TESTING.md)；真实用户试用记录见 [docs/USER_RESEARCH.md](docs/USER_RESEARCH.md)。

## 6. 文档索引

| 文档 | 内容 |
|---|---|
| [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) | 立项卡、用户画像、用户故事 U1-U10、优先级、验收标准、MVP 范围、核心流程 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 四层职责、技术选型对比、部署拓扑、数据流、风险与预案 |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | E-R、关系模式、字段与约束、索引、状态枚举、时间约定 |
| [docs/API.md](docs/API.md) | 全部端点、参数、响应格式、错误码、curl 示例 |
| [docs/TESTING.md](docs/TESTING.md) | 测试用例矩阵、执行方式、结果、缺陷案例、联调差异 |
| [docs/PROCESS.md](docs/PROCESS.md) | 迭代记录、Git 提交、Issue 看板、AI 使用与审查、复盘与下一迭代 |
| [docs/USER_RESEARCH.md](docs/USER_RESEARCH.md) | 访谈提纲、本人试用记录（含原话与评分）、B/C 待补录位置 |
| [docs/AI_REVIEW.md](docs/AI_REVIEW.md) | AI 生成代码位置、人工/自动化审查结论、提交前复核清单 |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | 部署拓扑、隧道与代理配置、启动脚本、验证记录、回退方法 |

## 7. 已知限制与下一迭代

- **没有自动提醒**：当前只做页面内倒计时与逾期标红，邮件 / 微信提醒在 P2 待办（ISSUE-14）。这是本人试用时最希望补上的功能。
- **依赖本机与隧道**：公网地址要靠电脑开机、Node 服务与 SakuraFrp 在线；不是高可用云部署。课设演示足够，正式使用需要云主机或容器部署。
- **SQLite 并发弱**：单文件、单进程，适合个人 / 班级小规模；如果需要多用户协作，迁移到 PostgreSQL 并增加事务与连接池。
- **真实用户试用目前 1/3**：本人（目标用户）已完成线上试用并给出 4/5；同学 B、C 的试用记录待补录（见 ISSUE-13 与 `提交材料/用户试用记录表.md`）。
- **下一迭代**：到期前 1 天 / 当天自动提醒 → 导出 Excel → 多用户共享课程；部署改为云主机 + 定时数据库备份。

## 8. AI 辅助说明

本项目在 DeepSeek Harness 编码代理协作下开发：AI 参与部分代码、测试用例、文档与部署脚本的生成；需求范围、技术选型、部署方案（复用实验五隧道 + 反向代理）以及真实用户试用与反馈由本人确定和完成。AI 生成内容经过自动化测试、浏览器走查与关键路径代码复核，记录见 [docs/AI_REVIEW.md](docs/AI_REVIEW.md)。所有 AI 生成代码在提交前都经过测试回归；权限、边界、异常与数据一致性是重点复核项。

## 9. 版本与仓库

- 版本：`v1.0.0`（项目 `package.json` 与报告封面一致）
- 分支：`main` + 发布分支 `release/v1.0.0`
- 仓库：本地 Git 仓库（`main` / `release/v1.0.0`）。公开仓库地址待创建 Gitee / GitHub 仓库后填写；推送前请保留 `.gitignore` 对 `.env`、数据库、日志和构建产物的忽略规则。
- Git 提交规范：`类型(范围): 简短描述`，例如 `feat(server): ...`、`test: ...`、`feat(deploy): ...`。
