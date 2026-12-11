# 同步 upstream（zentao-cli fork）

从 easysoft/zentao-cli 上游同步到本 fork：以 Upstream 功能为准，fork 的增强作为叠加层保留（Upstream 已有的功能不允许被我们覆盖，能重用其实现的尽量重用）。用户要求同步上游、检查上游更新或处理 rebase 冲突时使用。

## 1. 预检与备份（不可跳过）

1. `git fetch upstream --prune`，然后 `git rev-list --left-right --count main...upstream/main`。
2. behind 为 0 时结束：报告"无上游更新"，不做任何操作。
3. behind > 0 时：列出 `git log main..upstream/main --oneline` 与新 tag，向用户报告本次同步范围。
4. **先备份再动**：`git branch backup/main-pre-sync-<YYYYMMDD> main`。任何冲突无法解决时 `git rebase --abort` 回到备份点。

## 2. Rebase

`git rebase upstream/main`，逐提交解决冲突。原则：

- **Upstream 实现优先**：同功能冲突一律取 upstream 侧（`--theirs` 侧或 HEAD 侧，视 rebase 方向而定），我们的增强改为其上的叠加。
- **fork 必须保留的叠加**（逐项核对存活）：裸 ID 简写、`get` 内嵌 actions、`--options` JSON、credentials file + 自动重连、登录页 200 检测、MCP 分页/批量/上传白名单、scoped 包名 `@baocang/zentao-cli`、错误信息指路（E1004/E2003/E2006）、SOP 配方技能。
- **生成物**（`docs/command-reference.*`）先取 upstream 侧，rebase 完成后用 `bun run scripts/generate-command-reference.ts` 重新生成。
- **版本字段冲突**：中间重放提交取 upstream 的版本号；最后一个 fork 发布提交取 fork 版本号（如 `0.5.1-enh.2`）。
- **WorkBuddy 连接器**：scoped 包名 + upstream 的新 flag（如 `--ignore-scripts`、`--prefer-password`）合并保留；JSON 改完必须 `python3 -c "import json; json.load(open(<file>))"` 验证。
- SDK 升级后先 `bun install` 再继续。

## 3. 全量验证（全部通过才算完成）

```bash
bun scripts/verify-registry-parity.ts   # 注册表平价：SDK 动作零删除/零非法变更，增强清单齐全
bunx tsc --noEmit
bun test
bun run scripts/generate-command-reference.ts   # 重生成并 --check
bun run build
node bin/zentao.js -V
```

`verify-registry-parity` 失败时的读法：`REMOVED` = 我们的扩展删了官方动作（必须修）；`MUTATED` 出现白名单之外的键 = 我们的代码在覆盖官方实现（按"官方为准"撤销或改用 extendModuleAction 增强且入白名单并写明理由）；`LOST enhancements` = 同步丢了我们的功能（从备份分支找回）。

任何失败先修根因（upstream 重构导致我们的叠加失效是常见原因：签名变更、改名、文件移动——以 upstream 新签名为准适配我们的调用）。

## 4. 收尾

1. 上游含新版本发布时，在 `CHANGES.md` 顶部补一节"上游 vX.Y（已随本次同步并入）"，概述官方变更。
2. 以 `* docs: ...`（或 `* adapt ... to upstream ...`）提交验证产物。
3. 报告：新基线、动作数（modules/actions）、存活增强清单、验证结果、备份分支名。
4. **版本决策交用户**：upstream 版本前进后（如 0.5.3），fork 下一个发布版本号（如 `0.5.3-enh.1`）由用户确认，不擅自发布。
5. 提醒用户：发布后需对机队做升级分发（见 `release` skill 与 agentic-ops-knowledge 机队文档）。
