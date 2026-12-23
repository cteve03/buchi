# ISSUE-05 · 任务完成与取消完成

- 优先级：P0
- 状态：Done
- 里程碑：v1.0.0
- 负责人：陈夏新
- 标签：feature / api / ui

## 任务说明

PATCH /tasks/{id}/complete 支持显式 completed 与无参数切换；完成时记录 completed_at。

## 验收标准

- [ ] 完成后状态为 DONE 并写入 completed_at
- [ ] 重复完成保持幂等，取消完成清空 completed_at
- [ ] 已完成任务不再计入逾期和未完成统计
