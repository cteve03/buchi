# 部署与运行说明

## 1. 当前部署

| 项 | 值 |
|---|---|
| 公网地址 | **https://api.u2550898.nyat.app:37974/buchi/** |
| 演示账号 | `demo / demo1234` |
| 访问链路 | 浏览器 → SakuraFrp 隧道 `classhub_demo`（HTTPS，外部 37974）→ 本地反向代理 3002 → 本项目 3001 |
| 项目服务 | Node.js + Express，静态托管 `web/dist-buchi`，SQLite `server/data/app.db` |
| 实验五（保持原样） | 隧道 → 代理 3002 → 3000；`/api`、`/web` 及所有非 `/buchi` 路径都去 3000 |
| 本机入口 | `http://127.0.0.1:3002/buchi/`（经过同一个反向代理） |
| 直接 API | `http://127.0.0.1:3001/api/health`（不经过 `/buchi` 前缀） |
| 启停 | 根目录 `启动在线演示.bat` / `停止在线演示.bat` |

> 说明：因为公网隧道是按路径共享的，直接访问 `http://127.0.0.1:3001/` 会加载 `/buchi/assets/...` 而找不到资源；本项目的完整页面应通过反代 `3002/buchi/` 或公网 `/buchi/` 访问。后端 API 在 3001 的 `/api` 仍可直接调用，供 curl / Postman 测试。

## 2. 隧道与反向代理

### 2.1 隧道

- 隧道名：`classhub_demo`（保持原名，沿用已有 HTTPS 证书与节点）
- 节点：52；类型：tcp；远端端口：37974；`extra = auto_https = auto`
- 本地端口：
  - 原始：`3000`（实验五）
  - 当前：`3002`（反向代理）
- 隧道配置备份：`deploy/sakura-tunnel-before.json`（已加入 `.gitignore`，不入库）
- 修改方式：SakuraFrp 面板 / API 修改 `local_port` 后，重启 SakuraLauncher（该安装是用户态进程，不是 Windows 服务），让 frpc 重新加载隧道配置。修改前请确认 3001 服务与 3002 代理已启动，否则所有路径都会 502。

### 2.2 反向代理（`deploy/proxy.mjs`）

监听 `127.0.0.1:3002`：

```
/buchi/*  → 去掉 /buchi 前缀 → 127.0.0.1:3001（本项目）
/buchi    → 302 到 /buchi/
其它路径  → 原样转发到 127.0.0.1:3000（实验五）
```

- 保留查询串与 `Authorization` 头；追加 `X-Forwarded-For` / `X-Forwarded-Host` / `X-Forwarded-Proto` / `X-Forwarded-Prefix`。
- 只转发 HTTP，不处理 WebSocket；实验五与本项目均不需要 WS。
- 单请求上游超时 30 秒；上游不可用时返回 502 JSON。
- 代理不修改业务数据，不读取数据库。

## 3. 构建与配置

### 3.1 子路径构建

```powershell
npm run build:buchi    # Vite: --base=/buchi/ --outDir=dist-buchi
```

- 静态资源路径为 `/buchi/assets/...`，favicon 为 `/buchi/favicon.svg`；
- Router 使用 `createWebHistory(import.meta.env.BASE_URL)`；
- API 基地址为 `${import.meta.env.BASE_URL}api`（开发为 `/api`，部署为 `/buchi/api`）。

### 3.2 生产环境变量（`server/.env`，不入库）

```ini
NODE_ENV=production
HOST=127.0.0.1
PORT=3001
DB_PATH=data/app.db
WEB_DIST=..\web\dist-buchi
JWT_SECRET=<至少 32 位随机字符串>
JWT_EXPIRES_IN=7d
BCRYPT_ROUNDS=10
APP_TZ=Asia/Shanghai
AUTH_RATE_LIMIT=200
AUTH_RATE_LIMIT_WINDOW_MS=600000
RATE_LIMIT=1
TRUST_PROXY=0
LOG_REQUESTS=1
```

- `JWT_SECRET` 是生产启动的硬性条件；缺失、仍是开发默认值或短于 32 位时，`server/src/index.js` 会拒绝启动。
- `.env`、`server/data/*.db`、`web/dist*`、`deploy/logs`、`deploy/sakura-tunnel-before.json` 都在 `.gitignore` 中，不进入仓库。
- 演示数据：`node server/src/seed.js --reset`（会清空 demo 用户并重建 4 门课、9 条任务）。

## 4. 启动 / 停止

### 4.1 一键启动

双击根目录 `启动在线演示.bat`，或：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\start-online.ps1
```

脚本会：

1. 检查 `http://127.0.0.1:3001/api/health`，未启动则在 `server` 目录启动 Node（日志 `deploy/logs/server.out.log` / `server.err.log`）；
2. 检查 `http://127.0.0.1:3002/buchi/api/health`，未启动则启动 `deploy/proxy.mjs`（日志 `deploy/logs/proxy.*.log`）；
3. 检查 3000（实验五）是否响应，不响应只警告，不动它的进程；
4. 若 SakuraLauncher 未运行，启动它；等待隧道加载；
5. 检查公网 `/buchi/api/health`，打印本地 / 公网地址与演示账号。

### 4.2 停止

双击 `停止在线演示.bat`，或：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\stop-online.ps1
```

只停止监听 3001 与 3002 的 Node 进程；**不会停止实验五（3000）和 SakuraLauncher**。

### 4.3 当前已验证的启动方式

本机部署已经用两种方式启动并验证：

- 后台任务方式验证接口与页面；
- WMI `Win32_Process.Create` 以 `cmd.exe /c node ... >> log` 启动，使 node 进程不依赖当前终端会话；当前 3001 / 3002 即为此方式，父进程为 3001 / 3002 对应的 `cmd.exe`，公网地址持续可用。

## 5. 验证记录（2026-12-23）

| 检查 | 结果 |
|---|---|
| `GET http://127.0.0.1:3001/api/health` | 200，db ok |
| `GET http://127.0.0.1:3002/buchi/api/health` | 200，本项目 |
| `GET http://127.0.0.1:3002/api/health` | 200，实验五 |
| `GET https://api.u2550898.nyat.app:37974/buchi/` | 200，本项目页面 |
| `GET https://api.u2550898.nyat.app:37974/buchi/api/health` | 200，本项目 |
| `GET https://api.u2550898.nyat.app:37974/api/health` | 200，实验五 |
| `GET https://api.u2550898.nyat.app:37974/web/` | 200，实验五 |
| 浏览器打开公网 `/buchi/`，demo 登录 | 成功；显示 8 未完成、2 逾期、2 今日、6 个 7 天内；新建 / 完成 / 手机宽度正常 |
| 公网 `/buchi/demo.mp4` | 200，`video/mp4`，约 1.2 MB（演示视频） |
| 本人试用后演示数据 | 4 门课程、9 条任务；测试任务已删除 |

健康检查返回示例：

```json
{
  "code": 0,
  "message": "ok",
  "data": { "status": "ok", "db": "ok", "time": "2026-12-23T11:39:09.164Z", "version": "1.0.0" }
}
```

## 6. 回退与恢复

### 6.1 回退到“实验五独占隧道”

1. 在 SakuraFrp 面板把 `classhub_demo` 的本地端口从 `3002` 改回 `3000`；
2. 结束 `SakuraLauncher` / `SakuraFrpService` / `frpc` 进程后重新打开 SakuraLauncher（或等待其重载）；
3. 验证 `https://api.u2550898.nyat.app:37974/api/health` 为实验五。

参考备份文件：`deploy/sakura-tunnel-before.json`。因为隧道配置在云端，本地备份不会自动恢复，需要手动改回或调用 API。不会丢失任何数据库数据（实验五与本项目各自独立）。

### 6.2 本机排障

- 公网 502 / 打不开：
  - 先看 `deploy/logs/server.err.log`、`proxy.err.log`；
  - 确认 3001 / 3002 正在监听：`netstat -ano | findstr ":3001 :3002"`；
  - 确认 SakuraLauncher 的隧道列表里 `classhub_demo` 在线；
  - 双击 `启动在线演示.bat` 重新拉起；
  - 检查 `server/.env` 的 `JWT_SECRET` 是否仍在（缺失会导致 3001 拒绝启动）。
- 登录被 429：登录限流当前按来源 IP，隧道后所有请求可能来自本机；部署已把窗口提高到 200 次 / 10 分钟。仍被限流可等窗口结束，或把 `AUTH_RATE_LIMIT` 调高后重启 3001。
- 演示数据被改乱：停止 3001，执行 `node server/src/seed.js --reset`，再启动。
- 证书错误：确认 Sakura 自动 HTTPS 证书状态；应急可改用 Cloudflare 临时隧道，但地址会变化，需同步更新报告。

## 7. 部署层已知限制

- 依赖电脑开机、Node 进程与 SakuraLauncher 在线，不适合正式生产或高可用场景；
- 免费隧道 10 Mbps、每月流量有限；本项目只传 JSON 与静态资源，足够演示；
- 没有定时数据库备份与监控告警；下一迭代迁移云主机后补上；
- 没有做 HTTPS 之外的访问控制；演示账号公开，任何访客都可修改 demo 数据，正式试用建议注册自己的账号；
- 服务端未开启 `TRUST_PROXY`，因此限流按代理看到的来源 IP 统计，实际为全局窗口。
