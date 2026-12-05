# 高频工作流配方

机队真实任务沉淀的多步命令链；先按配方走，避免每轮重新试错。动作与参数以当前版本离线帮助为准。

## 查"今天/某日指派给我"的对象

`my bugs` 返回的是**当前名下**清单，不等于当天新指派；两者要在答复中分开说。

```bash
zentao my bugs --all --fields id,title,assignedTo,assignedDate,status,pri,product
# 本地过滤某日及以后指派的记录（assignedDate 由服务端写入，ISO 字符串可直接比较）：
zentao my bugs --all --filter 'assignedDate>=2026-12-04' --fields id,title,status,pri
```

- 检查 meta（`total`/`hasMore`/`truncated`）确认扫描完整；只看了第一页不要断言"没有"。
- 转派历史需要 history 权限：`E2006` 时明确"历史未完整核实"，不要据此断言当天指派为 0。
- `zentao db query` 最低服务端 22.7，22.4/22.5 报 E2010，不要当替代路径。
- Bug 搜索分组只接受 1 或 2；其余编号被服务端拒绝。

## Bug 交付收尾（备注 → 状态 → 工时 → 回读）

一条链完成"补丁/截图已验证"的交付，最后必须回读核对：

```bash
zentao bug comment <id> --comment '补丁 <编号> 已在 80 环境验证；现象与修复说明见截图' --image ./验证截图.png
zentao bug resolve <id> --resolution fixed --assignedTo <报告人账号> --comment '修复说明与补丁编号'
zentao task recordestimate <taskID> --data '{"date":["2026-12-04"],"consumed":["2"],"left":["0"]}'
zentao bug <id> --fields id,status,resolution,assignedTo   # 回读核对 + actions 内嵌历史
```

- `recordestimate` 的 `consumed` 是累加、`left` 是覆盖；数组按天对齐。
- 回读必须核对 `status`/`resolution`/`assignedTo` 三项，exit 0 不代表状态正确。

## 只读批量分析

- 单个对象：`zentao bug <id>` 一次取全正文与备注历史（详情内嵌 `actions`）；其余模块补 `zentao product history <id>` 这样的历史查询。
- 控制上下文体积：`--fields id,title,status,pri` 先裁剪，需要正文再逐个 get。
- 多个对象：`--ids 1,2,3 --fields ...`（部分失败时逐项 `ok/error`，`isError` 标记整体失败）。

## 凭据卫生（无人值守前提）

- 交互登录不要用 `-p` 明文传密码（会留在 shell 历史）；用交互提示或 `--password-stdin`。
- 无人值守：`ZENTAO_CREDENTIALS_FILE` 指向 0600 凭据文件（ZENTAO_URL/ACCOUNT/PASSWORD/TOKEN），Token 失效时命令自动重连一次。
- 环境变量凭据与 profile 的服务器/账号必须一致，不一致会拒绝合并。
