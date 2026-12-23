# ISSUE-11 · 共享隧道反向代理与 /buchi/ 子路径部署

- 优先级：P0
- 状态：Done
- 里程碑：v1.0.0
- 负责人：陈夏新
- 标签：deploy / ops

## 任务说明

新增 3002 反向代理：/buchi/* 去前缀转发到 3001，其余路径转发到 3000；隧道本地端口由 3000 改为 3002。

## 验收标准

- [ ] https://.../buchi/ 正常打开项目，/buchi/api/health 返回 200
- [ ] /api/health 与 /web/ 仍指向实验五
- [ ] Vite base 与 Vue Router base 在子路径下工作正常
