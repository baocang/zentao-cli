# Changes

## 0.5.3-enh.1

基于上游 v0.5.3（zentao-api 0.9.7，43 模块 / 418 动作）的增强发布。

### 🐛 修复 (Fix)

- **E2006 指明对象类型与排查方向**: 无权限错误不再只有一句"当前用户没有权限执行此操作"，现在带上对象类型（从请求路径解析，如 `（bug）`）并提示检查账号对目标对象及其所属产品/项目的可见范围——机队 12 月会话中无权限错误高达 85 次，是最耗排查时间的错误。

### ♻️ 优化与重构 (Refactor)

- **story review 回归官方实现**: SDK 0.9.7 起官方自带 `story review`（仅 `result` 必填，autoFill 自动保留未指定字段），撤销本 fork 此前的自定义覆盖，避免限制官方能力；`epic`/`requirement`（官方未定义）保留本 fork 扩展并对齐官方字段形状。
- **epic/requirement 评审结果枚举对齐官方**: 与 SDK story review 一致的四值枚举（pass/clarify/reject/revert），标签同步官方措辞。

### 📝 文档 (Docs)

- 命令参考更新至 43 个模块、418 个业务动作（上游 workflow selection 与本 fork 扩展合并后重生成）。

### 🛠 工具 (Tooling)

- 新增 `scripts/verify-registry-parity.ts` 注册表平价校验：SDK 动作零删除、变更仅限白名单增强、增强清单精确核对；已纳入 `sync-upstream` 流程。

## 0.5.2 / 0.5.3（上游，已随本次同步并入）

以下为上游 v0.5.2、v0.5.3 的官方变更，本分支已全部吸收（zentao-api 0.9.7；43 模块 / 418 动作，含我方扩展）：

- ✨ 研发需求送审与评审结论（`story submit-review` / `story review`）；`testtask link-case` / `batch-assign`；任务同项目内移动（显式指定 `execution` 才发送目标执行 ID）。
- ✨ 产品工作流选择（zentao-api 0.9.6），技能文档同步工作流选择说明。
- 🐛 `baseline` 的 `--version` 参数改为 `--data-version`；MCP 业务工具错误保留 SDK 写入状态 `writeOutcome`。
- 🚀 `zentao mcp serve` 服务名 `zentao-remote` 改为 `zentao-mcp`。
- 其余为上游测试、文档与依赖同步。

## 0.5.1-enh.2

### ✨ 新特性 (Feat)

- **get 一次读全正文与备注历史**: bug/story/task/testcase/testtask/feedback/build/release/productplan 的 `get` 现在随对象返回详情响应内嵌的顶层 `actions` 数组（全部操作与备注，同一请求零额外开销）， packaged 技能中"一次读全"的契约自此成立。JSON 输出含完整 `actions`；markdown/table 文本输出将原始数组替换为紧凑的「备注（操作与评论历史）」段落；`--fields` 仍只返回所选字段；`--format=raw` 保持服务端原文；`history` 动作行为不变。其余模块（product/project/execution/program/epic/requirement/ticket）仍按既有方式补一条 `history` 查询；批量 `--ids` 的文本输出不重复渲染 actions（JSON 输出逐目标携带）。

## 0.5.1-enh.1

基于上游 v0.5.1 基线的增强移植，含一次全量评审修复。

### 🐛 修复 (Fix)

- **凭据文件权限检查跨平台**: Windows 模拟的 POSIX 权限位不再触发"权限过宽"拒绝（组/其他位检查仅在 POSIX 平台执行），合法的 0700 文件同样被接受（仅拒绝组/其他可读写位）。
- **凭据合并防泄漏**: 环境变量与凭据文件来自不同服务器或账号时直接拒绝合并（凭据文件未固定服务器但携带密钥时同样拒绝），避免把 A 服务器的凭据发送到 B 服务器。
- **--sort 多字段排序恢复**: 每个逗号分隔的排序键独立校验，`id:desc,pri:asc` 重新可用（上游 SDK 支持多键排序）；`field_desc` 形式的真实字段名不再被误解析。
- **--options JSON 严格校验**: 未知键报错（不再静默无效），布尔键拒绝 `"false"` 等字符串值（此前 `"yes":"false"` 为真值，会绕过删除确认），错误类型给出明确提示。
- **前缀 ID 仅对 ID 字段生效**: `case_48` 风格前缀剥离只用于对象 ID 字段；普通数字字段（如工时 `--consumed`）不再把 `case_48` 静默变成 48。
- **HTTP MCP 上传白名单覆盖富文本**: 配置 `ZENTAO_MCP_UPLOAD_ROOT` 后，富文本 `file://` 图片同样受根目录约束（此前配置根目录反而关闭了本地上传拦截）。
- **MCP 批量契约**: `ids` 单独调用不再报缺参数；重复 ID 去重（与 CLI `--ids` 一致）；部分失败时结果带 `isError` 标记；`all` 与 `page` 组合被拒绝。
- **登录页伪装 200 补全**: 二进制（ArrayBuffer/Blob）响应同样扫描登录页特征，`file read` 不再把登录页 HTML 当作附件内容；扫描中止不再阻塞调用方超时。
- **Token 自动重连加固**: 仅当已保存 profile 仍持有过期 Token 时才回写刷新结果（不再覆盖其他会话已刷新的 Token，也不再持久化环境变量合成的临时 profile）；`--assistant` 归属随重连保留；裸 ID 简写与批量路径同样具备 E1004 自动重连。
- **备注图片重试不重复上传**: Token 重连重试时复用已上传成功的图片标记，不再产生重复附件；`<img>` 属性值 HTML 转义，服务端返回的 URL 与本地文件名无法破坏属性边界。
- **附件下载不覆盖并发新文件**: `zentao file download` 最终发布改用原子 link（EEXIST 即失败），下载期间被并发创建的目标文件不再被静默替换（`file read --output` 的"完成后替换"语义不变）。
- **工时批量操作补齐查询 ID**: `task editeffort/deleteeffort --ids` 现在同时注入路径与查询所需的 effortID（routeV2 三段路径不注入查询 ID 的已知问题）。
- **自我更新使用真实包名**: 升级检查与安装命令使用 `package.json`（或品牌）定义的包名，`@baocang/zentao-cli` 不再"升级"到官方 `zentao-cli`。
- **story review 修正路径**: epic/requirement 按存储约定使用 `/stories/` 集合（story 系列评审动作此前指向不存在的 `/storys/`）。

### ♻️ 优化与重构 (Refactor)

- CLI 与 MCP 的逐 ID 批量执行合并为共享 runner（顺序执行、fail-fast 跳过计数、逐项错误捕获），三处复制粘贴的 E1004 重试合并为 `withReauth`。

- **E1004 指路具体做法**: Token 失效的错误信息给出可执行路径（`zentao login` 重新登录、更新 TOKEN，或自动化环境提供 ZENTAO_URL + ZENTAO_ACCOUNT + ZENTAO_PASSWORD 触发自动重连）——只读 profile 的 Token 失效是机队最高频的放弃原因。
- **缺少查询范围的报错直接给出范围写法**: `bug list` 这类按范围查询的列表缺少 scope 时，错误信息列出 `--product <id>`、`--scope products --scope-id <id>` 等全部合法形式；`task list` 缺少 executionID 时同样给出 `--execution-id <id>` 的写法（机队两台机器都栽在"报错不指路"上），不再只说"缺少必要参数"。
- **task create 缺日期前置报错**: 禅道 22.5 要求预计开始与截止日期（机队实测首次提交被服务端拒绝），CLI 现在把两个字段标记为必填，缺省在发送前即报出字段名。

- **登录密码不再被邀请进 shell 历史**: 机队实测 `~/.zsh_history` 中留有多条命令行明文密码。`zentao login` 现提供 `--password-stdin`（管道读取，不进历史与进程列表）；命令行直接传 `-p` 时对人读输出给出一次性警告（JSON 机器输出不受影响）。同时 E1002 网络错误补上缺失的服务地址（此前渲染为空白）。



### 🤸 技能更新（Skill）

- **zentao-cli**: 读取需求、任务、Bug 等对象时连同备注与历史一次取全（详情内嵌 `actions`；其余模块补一条 history 查询）。
- **zentao-cli**: 新增工作流配方 `references/workflows.md`（机队真实任务沉淀）：查"当日指派给我"、Bug 交付收尾一条链（备注+图片 → resolve → 工时 → 回读）、只读批量分析、凭据卫生——减少每轮重新试错的时间。
- **zentao-tour**: 结果核查规则加入同一读取原则，讲解对象时不只读字段。

### ✨ 新特性 (Feat)

- **`--options <json>` 恢复**: 用 JSON 对象提供 CLI 调用选项并与显式命令行参数合并，显式参数优先（Commander 的空数组默认值不会覆盖 JSON 值）；非法输入在鉴权前即报 `E2009`。
- **裸 ID 查看简写**: `zentao <module> <id>` 直接等价于 `get`（如 `zentao bug 24314`）。历史使用记录显示这是 AI agent 最高频的用法摩擦（上游 0.4.4 移除后 4 天内 4+ 次失败，错误提示也不指路）；无法识别的参数现在报错并给出正确写法。
- **备注内嵌图片**: `zentao <module> comment <id> --comment <text> --image <path>`（可多次 `--image`）。上传走 multipart 并显式挂到目标对象，备注正文嵌入内嵌标记；实测服务端会把它规范化为禅道标准占位符（网页端内嵌渲染）。安全路径已验证：显式挂对象的附件不会被同 token 后续写入搬走（album-only 上传才会被搬，见 zentao-cli#25）。
- **凭据文件**: `ZENTAO_CREDENTIALS_FILE` 指向 0600 的 KEY=VALUE 文件（ZENTAO_URL/ACCOUNT/PASSWORD/TOKEN），供无人值守自动化启用 Token 失效自动重连；真实环境变量优先，权限过宽直接报错。
- **story create 补充 plan 字段**（数组，对应 easysoft/zentao-cli#30）。
- **操作历史与备注（修正端点）**: 所有业务对象模块（bug/task/story/epic/requirement/testcase/testtask/feedback/ticket/product/project/execution/build/release/productplan/program）提供 `history` 与 `comment` 操作。
  - 实测确认 ZenTao RESTful API v2 **不存在** `/actions/{objectType}/{objectID}` 端点：该路径会落入通用回退路由（module=`action`、method=数字 ID），对一切非管理员账号返回 403 `Access not allowed`。此前版本的 `bug history` 从未真正可用即源于此。
  - `history` 改为从详情接口读取内嵌的顶层 `actions` 数组（bug/story/task/testcase/testtask/feedback/build/release/productplan）；详情不含历史的模块（product/project/execution/program/epic/requirement/ticket）回退到 `GET /action/ajaxGetList`，并把以 ID 为键的响应转换为数组。
  - `comment` 使用 `POST /actions/comment?objectType=..&objectID=..`（回退路由到 action->comment，实测返回 `{status:'success',data:<actionID>}`），全部账号可用，无需额外权限。
  - epic/requirement 的历史与备注按禅道存储约定使用 objectType `story`。
- **缺失的工作流动作**: 补齐 SDK 注册表缺少的 bug `assignto`，task `pause`/`cancel`/`restart`/`assignto`，story/epic/requirement `review`，feedback/ticket `assignto`。
- **任务工时**: task 模块提供 `recordestimate`（PUT /tasks/{id}/recordworkhour，数组形参配合 form::batchData）、`effort`（逐条工时，路径 ID 复制到查询参数以规避 routeV2 GET 不注入路径 ID 的问题）、`editeffort`、`deleteeffort`。
- **缺失的详情动作**: build/release/testtask 新增 `get`。
- **附件下载**: `zentao file download <fileID> [--output <dir>]` —— 原始字节流下载（绕过 JSON 管道），解析 Content-Disposition（含 RFC 5987 编码文件名），不覆盖已有文件。实测上传→下载字节一致。
- **CLI/MCP 全量数据**: MCP 模块工具新增 `all`/`maxItems`（对齐 CLI `--all`/`--max-items`）与 `ids`/`batchFailFast`（对齐 CLI 批量语义，逐项返回结果）。

### 🐛 修复 (Fix)

- **update 请求 comment 键防护**: ZenTao routeV2 会把 update 请求体中的 `comment` 当作"仅备注"开关并静默丢弃整个更新（zentao-cli#26）；现在直接拒绝并指引用 `<module> comment` 命令（auditplan/baseline/weekly 的合法 comment 字段豁免）。
- **--sort 校验**: 语法错误立即报错；排序字段不存在于返回数据时不再静默无操作（字段筛选场景豁免，排序在筛选前执行）。
- **file download 自动创建输出目录**（原目标目录不存在时 E2009）。
- **--version 输出包名与解析路径**，便于排查多副本/装错包（如 liuhui.win 装了未加 scope 的官方包）。
- **创建/更新字段补全**: bug create/update 补充 `deadline`、`module`（ZenTao 22.5 创建 Bug 实测必填 deadline 且 module 不能为 0）；project create 补充必填 `desc`。
- **HTTP MCP 上传白名单**: 沿用上游"远程 MCP 默认禁止本地文件上传"的模型，新增 `ZENTAO_MCP_UPLOAD_ROOT` 显式开启：设置后 HTTP MCP 允许 multipart 上传，且路径经 realpath 解析后必须位于根目录内，越界即拒绝。
- **登录页伪装 200**: 禅道在 Token 失效时可能以 HTTP 200 返回登录页 HTML；CLI 客户端统一识别并映射为 E1004，避免查询静默返回登录页、下载把登录页存成附件。
- **空响应提示**: create/update/action 类操作返回无可展示数据时，人读格式输出服务端 message 或 `操作成功`，不再静默无输出。
- **前缀 ID 归一化**: 数值字段接受 `case_48` 风格的前缀 ID（测试用例列表常见），`--ids case_48,49` 同样支持；同时拒绝 `1e2` 等指数写法，避免静默变成 100。
- **Token 自动重连**: 当 profile Token 失效（E1004）且环境变量 `ZENTAO_URL`/`ZENTAO_ACCOUNT`/`ZENTAO_PASSWORD` 与当前 profile 匹配时，自动重新登录、刷新已存 Token 并重试一次（CLI 全部模块命令与 `file download`）。

### ✅ 测试 (Test)

- 新增扩展注册表、登录页识别、附件下载、空响应渲染、MCP 上传白名单、前缀 ID 归一化等回归测试；命令参考随注册表再生成。

## 0.5.1

### ✨ 新特性 (Feat)

- 新增全局选项 `--prefer-password`。CLI 和 stdio MCP 同时收到同一来源的密码和 Token 时，可在本次运行中用密码换取新 Token。默认仍优先使用 Token。

### 🐛 修复 (Fix)

- `zentao config set` 在写入前拒绝超出安全整数范围的超时值和无效的分页大小，避免保存后无法读取配置。
- 在 Bun 下输出 Markdown 格式的对象详情时，遵循命令实际解析到的 `--color` 设置。
- 多个品牌并行构建文档站点时，各自使用独立的临时目录，避免混用品牌资源。

### 🚀 优化与重构 (Refactor)

- 大列表按行合并，终端表格逐行计算列宽，避免大页查询和表格输出触发参数个数上限。批量操作按对象 ID 匹配结果，再按输入顺序输出 JSON，减少大批次的重复查找。
- `profile list` 和 `profile show` 仅读取一次账号配置。CLI 与 MCP 共用动作参数的别名和校验规则，Node 与 Bun 共用 HTTP MCP 的路由判定。

### ✅ 测试 (Test)

- 补充 15 万行列表和表格、批量操作失败、多站点同名账号、密码优先登录，以及 Node 与 Bun 的 HTTP MCP 路由回归测试。

### 📝 文档 (Docs)

- 修正官网命令、技能安装示例和 JSON 输出样例，模块与动作数量改为从命令参考生成。新增架构地图和模块职责说明。

### 🤸 技能更新（Skill）

- **zentao-cli** 补充自动化环境中 `--prefer-password` 的凭据选择规则。
- **zentao-tour** 将开发角色指引中的详情查询修正为 `zentao task get <id>` 和 `zentao bug get <id>`。

## 0.5.0

### ✨ 新特性 (Feat)

- CLI 写入富文本字段时可用 `--markdown` 将 Markdown 转为 HTML，也可指定只转换哪些字段。CLI 和 stdio MCP 支持上传正文引用的本地图片，同一对象中的重复引用只上传一次。分步上传时可用同一 Token 和 UID 将图片绑定到目标对象。
- `zentao file get` 查询附件信息，`zentao file read` 读取内容，两者都接受当前站点的附件链接。CLI 可用 `--output` 流式下载到文件，下载完整后才替换目标文件。MCP 返回带编码说明的 Base64 内容。
- `zentao link create`、`zentao link parse` 和 MCP 工具 `zentao_link` 可按站点路由配置生成或解析页面链接，支持 GET、PATH_INFO 和 PATH_INFO2。
- 升级至 `zentao-api 0.9.4`，覆盖 43 个模块、365 个业务动作。新增 `zentao my profile` 查询当前 Token 所属用户，`zentao setting work-hours` 查询每日可用工时和展示单位。
- WorkBuddy 连接器改用 stdio MCP。升级旧连接器后，需在 WorkBuddy 原生表单中填写站点、账号及密码或 Token。

### 🐛 修复 (Fix)

- 支持 `my/profile` 的站点按 Token 核验身份，实际账号与配置账号不符时返回 `E1013`。HTTP MCP 的 `zentao_profile` 也可返回该 Token 的用户资料。
- HTTP MCP 拦截富文本中对服务机本地文件的引用，支持绑定已预上传的图片。图片上传失败而正文保存成功时，CLI 和 MCP 会返回逐图警告。服务端明确拒绝保存时会清理本次自动上传的图片，保存结果不确定时则保留图片，并在错误中提供 UID 和已知的文件 ID，供重试前核对。
- 查询附件信息时保留服务端返回的 Base64 gid，避免形似数字的标识被误转。重命名附件只发送一次更新请求。
- `--format=raw` 能识别附件删除回执中的失败结果。服务端未确认写入时，命令以状态码 1 退出，并在 `error.details.response` 中保留原始回执。

### 🚀 优化与重构 (Refactor)

- 终端列表按实际返回的对象类型选择默认列，例如 `zentao my bugs` 会展示 Bug 严重程度。CLI JSON 和 MCP 结构化结果也提供 `resultObjectType`。

### ✅ 测试 (Test)

- 新增页面路由、附件下载与取消、富文本图片绑定与清理、原始写入回执和 Token 身份核验的回归测试，覆盖 WorkBuddy 原生表单的两种认证方式、并发登录复用和重连。

### 📝 文档 (Docs)

- 新增独立 MCP 服务部署指南，包含常驻运行、HTTPS 反向代理和接入验证步骤。命令参考和用户指南补充附件链接、Markdown 和本地图片的用法。

### 🤸 技能更新（Skill）

- **zentao-cli** 补充当前用户查询、Markdown 写入、图片预上传与警告处理示例，移除 OpenAI Agent 专属展示配置。新增通过链接读取或下载附件的示例，并说明如何按站点每日工时将天数换算为小时。
- **zentao-tour** 修正测试角色上传 Bug 截图的示例，通过 `--extra=''` 将截图保存为普通附件。

## 0.4.4

### ✨ 新特性 (Feat)

- **操作来源标记**: CLI 和 MCP 默认发送带版本的来源标记，MCP 区分 stdio 与 HTTP；支持全局 `--assistant`、工具级 `assistant` 覆盖或传空字符串关闭，以及账号级 `autoAssistant` 配置。
- **分页与完整性**: 支持分页的动作可用 `--all` 显式读取全部页面，统一过滤、搜索和排序后用 `--max-items` 截断；结果附带获取范围与完整性信息，分页缺失或停滞时明确报错。
- **认证与交互**: 新增 `auth status --verify`、单次 `--profile` 选择和 `auth logout --revoke`；支持 `--no-input`、`--quiet`、颜色控制及覆盖认证和业务请求的整次命令期限。
- **WorkBuddy 接入**: 使用浏览器完成独立账号登录，验证当前会话并在断开时撤销 Token；构建区分本地 npm 包预览与已发布包验收，安装版本同步至 0.4.4。

### 🐛 修复 (Fix)

- **输入与批量校验**: CLI 与 MCP 共享动作参数校验，保留字符串类型，提前拒绝未知字段、非法值、重复来源冲突和无效批量目标；批量部分失败与取消保留逐项结果并返回非零退出码。
- **账号与配置隔离**: 拒绝不完整环境凭据和有歧义的账号简写，串行化短配置写入事务；撤销失败保留凭据，并防止旧登出请求删除并发登录产生的新 Token。
- **MCP 策略与取消**: `mcp serve` 正确继承父命令的传输和访问限制；取消覆盖认证与业务请求，HTTP MCP 不再发现本地文件上传工具，知识库 POST 搜索可供只读工具使用。

### 🚀 优化与重构 (Refactor)

- **命令兼容性调整**: 改用 `zentao <resource> <action> [target]`，动作和选项采用 kebab-case；移除根级 CRUD、`do`、隐式 list/get、`--id`、`--params` 和位置 JSON。账号、配置和技能管理改用显式子命令，升级改为 `self upgrade`；脚本需按当前帮助迁移。
- **输出兼容性调整**: 默认使用精简终端表格，字段摘取改用 `--fields`，分页大小改用 `--page-size`；JSON 统一为 `{ok,data,meta}` 并保留原始类型和 HTML，JSON 模式的富文本转换须显式指定。`raw` 不再与批量、本地处理或自动翻页组合。
- **请求与 SDK**: 升级并锁定 `zentao-api` 至 0.8.5，移除已由 SDK 接管的重复覆盖；当前用户验证改用单次会话查询，操作标记沿用请求链路与配置缓存，不增加额外请求。

### ✅ 测试 (Test)

- 覆盖命令与输出契约、Schema 输入、分页完整性、批量结果、配置并发、认证取消、CLI/MCP 来源标记及请求次数，并补充 WorkBuddy 登录、验证、过期、撤销与恢复的生命周期回归。

### 📝 文档 (Docs)

- 同步中英文 README、命令用法、Agent 接入、命令补全与 Markdown / HTML 命令参考；补充不兼容命令迁移和 WorkBuddy 发布产物验收说明。

### 🤸 技能更新（Skill）

- **zentao-cli**:
  - 对齐显式动作、参数与输出契约、账号选择、批量和分页规则，补充操作来源标记及会话撤销说明，版本同步至 0.4.4。
- **zentao-tour**:
  - 更新角色示例、登录与身份选择、全量查询和操作来源标记规则，版本同步至 0.4.4。

## 0.4.3

### ✨ 新特性 (Feat)

- 构建、文档与网站支持统一品牌配置和独立输出目录；命令、环境变量、配置、MCP、技能和 LOGO 可随发行品牌生成，默认禅道行为保持兼容。

### 🐛 修复 (Fix)

- 使用 SDK 0.8.3 的结构化错误参数，保留含冒号、品牌词和 URL 的业务原文，避免解析英文错误消息造成字段丢失。

### ✅ 测试 (Test)

- 覆盖模板插值、SDK 元数据投影、配置隔离以及压缩构建后的浏览器配置函数。

### 📝 文档 (Docs)

- 精简 README 入口并补充英文版，同步命令参考；明确 MCP 服务由已安装的 CLI 启动。

## 0.4.2

### 🚀 优化与重构 (Refactor)

- **MCP 接入引导**: 明确由 Agent 说明配置文件完整路径和 Token 字段，再由用户在本机填写真实 Token；完善中英文提示，说明附带 Token 时的 AI 处理、对话记录与日志留存风险，并为风险提示补充无障碍关联。

### ✅ 测试 (Test)

- **MCP 接入回归**: 完善中英文配置说明、附带 Token 的勾选与取消、复制内容脱敏及页面离开后的凭证清理测试。

### 📝 文档 (Docs)

- **部署与接入指南**: 拆分管理员部署和用户接入文档，按五个步骤整理部署流程并同步独立 HTML 页面，更新 README、CLI 文档和接入页链接。
- **排查与实现说明**: 集中整理 HTTP MCP 错误、接入页面提示、接口列表与请求限制，减少指南中的重复内容。

## 0.4.1

### ✨ 新特性 (Feat)

- **获取 Token**: 新增 `zentao token`。省略参数时读取当前账号已保存的 Token，指定 `profileKey` 时沿用 `profile` 的查找规则且不切换账号；也可通过 `--server`、`--user`、`--password` 临时登录获取新 Token。两种方式都不写入配置、不更新时间戳，也不使用认证环境变量。默认只输出一行 Token，`--format json` 同时输出服务地址和账号。
- **HTTP MCP 快捷命令**: 新增 `zentao mcp-server`，固定使用 HTTP，与 `zentao mcp --transport http` 等价。可用位置参数或 `--url` 指定禅道站点，省略时读取 `ZENTAO_URL`；两者同时提供时返回 `E2009`。
- **MCP 用户接入页**: HTTP 服务启动后提供 `/start`。用户可用禅道用户名和密码临时获取个人 Token，或粘贴已有 Token，再按准备 Token、配置 Agent、验证连接三个步骤复制说明，也可查看常用客户端的手动配置。页面支持中英文和明暗主题；凭证只用于当次获取，不写入服务机配置。
- **客户端配置示例**: 启动 HTTP 服务时输出接入页地址，以及 Codex、Claude Code 和 Cursor 的配置示例；Token 仍可使用 `token` 或 `Authorization: Bearer` 两种请求头之一。

### ✅ 测试 (Test)

- **Token 与接入页**: 覆盖已保存 Token、临时登录、参数冲突、JSON 输出，以及 `/start` 页面、临时获取 Token、来源校验和 Node / Bun 路由。
- **命令与导出回归**: 补充 `mcp-server` 与 HTTP 启动提示测试；浏览器登录测试不再拉起系统浏览器；技能导出对比忽略 `.DS_Store`。

### 📝 文档 (Docs)

- **部署与接入指南**: 新增《禅道 MCP 服务部署与 Agent 接入指南》及独立 HTML 页面，说明管理员部署、用户获取个人 Token、Agent 协助配置和手动接入。
- **使用说明**: 在 README、CLI 用法、命令参考、错误排查和 Agent 使用文档中补充 `token`、`mcp-server` 与接入页；远程 HTTP 的部署、代理和请求边界改由该指南集中说明。

## 0.4.0

### ✨ 新特性 (Feat)

- **浏览器登录**: 新增 `login --web`、`--message` 和 `--no-browser`，桌面环境默认通过本机临时页面登录，支持简繁中文、英文及明暗主题；保留终端交互、完整凭证和环境变量登录方式。
- **HTTP MCP 服务**: 新增 `mcp --transport http`，固定禅道站点并按请求隔离客户端 Token，支持健康检查、请求取消、限时关闭和客户端配置示例；远程调用禁止读取服务机本地文件上传。
- **认证来源与配置目录**: 新增 `profile --effective`，无需登录或网络请求即可查看实际认证来源；支持 `XDG_CONFIG_HOME`，账号配置和补全脚本可使用指定的配置根目录。
- **业务接口扩展**: 升级 `zentao-api` 至 0.8.2，提供 42 个模块、361 个操作，扩展数据库与知识库查询、工作流、质量管理、交付物、对象关联、资源日历、项目周报，以及 GitFox 代码库和 SSH 公钥操作。
- **WorkBuddy 接入**: 新增 CLI + Skill 连接器资源与 `build:workbuddy` 打包脚本，使用独立配置文件管理认证、状态检查和断开连接。

### 🐛 修复 (Fix)

- **认证与只读配置**: 业务命令使用完整环境凭证时不再读取、写入或继承本地 Profile；使用已保存账号时不再改写最近使用时间和文件权限，支持只读配置目录。
- **配置存储**: 校验配置结构并保留损坏文件，以一次原子写入更新账号列表和当前账号；通过 `E1005` 的详细原因和 `E1011` 区分读取、结构及写入错误。
- **MCP 参数校验**: 补充整数、数值范围、字符串格式和数组元素约束，数字范围简写不再误用于数组字段；调用示例保留 SDK 声明的结构化请求体。
- **需求评审状态**: 三类需求的创建与变更在没有有效评审人时默认激活，并保留显式非空状态；CLI 和 MCP 均支持指定草稿状态，有有效评审人时进入评审。
- **查询参数与帮助**: 通用 `get` 支持无路径 ID 的查询，帮助按实际定义展示 ID 简写；保留地盘搜索参数、待办状态及数据库查询的 `count=false`，修正质量保证计划的默认筛选值。

### 🚀 优化与重构 (Refactor)

- **地盘筛选兼容性**: 按禅道 22.7 调整 `my` 列表的默认值和枚举，任务与 Bug 默认改为 `assignedTo`，项目默认改为 `doing`；旧的 `all`、`assignedtome` 等值并非所有接口仍支持，脚本需按各操作帮助迁移。
- **关联与交付物契约**: 解除关联使用关系记录 `relationID`，拒绝旧对象选择参数，避免误删；交付物候选定义返回 ID 到名称的映射，已提交记录继续返回分页列表，详情中的 `docInfo` 按字符串处理。

### ✅ 测试 (Test)

- **认证与存储回归**: 覆盖浏览器登录、取消与超时、页面语言和主题、只读配置、环境凭证隔离、原子写入、XDG 路径及认证来源查询。
- **MCP 与 SDK 契约**: 补充 HTTP 多客户端隔离、断开取消、上传限制、参数约束、需求状态、关联删除和交付物返回结构测试，并加强随包技能示例校验及 WorkBuddy 回调测试。
- **HTTP 测试隔离**: 超大请求被拒绝后使用独立连接检查服务健康，避免复用该请求的连接干扰断言。

### 📝 文档 (Docs)

- **接入与命令参考**: 更新浏览器登录、HTTP MCP 部署、Agent 认证、配置权限和 WorkBuddy 接入说明，同步新增操作、请求体查询参数及兼容性迁移示例。

### 🤸 技能更新（Skill）

- **zentao-cli**:
  - 优先引导浏览器登录，补充实际认证来源、只读配置、XDG 路径及存储错误处理，增加 OpenAI Agent 展示配置和图标。
  - 更新需求评审状态、代码库、SSH 公钥、关联删除、数据库查询和交付物示例，版本同步至 0.4.0。
- **zentao-tour**:
  - 更新浏览器登录与就绪检查流程，修正地盘筛选值和项目、执行的产品数组示例，版本同步至 0.4.0。

## 0.3.1

### ✨ 新特性 (Feat)

- **MCP 工具范围**: 新增 `--read-only`、`--modules` 和 `--split-tools`，支持仅开放查询、限定业务模块，以及按模块拆分查询与写入工具；只读模式同时关闭账号切换并在执行时拦截写入。
- **MCP 结构化结果**: 所有工具声明 `outputSchema`，通过 `structuredContent` 返回数据和错误上下文；列表增加当前页处理范围、实际返回条数及远端总数含义，便于 Agent 正确处理分页与筛选结果。

### 🐛 修复 (Fix)

- **MCP 账号隔离**: 每个实例独立绑定账号和站点，环境凭证不再写入本地 Profile；切换账号仅影响当前实例，并正确读取所选账号的 Token、配置更新和删除状态。
- **MCP 请求取消**: 将取消信号传递到请求链路，取消预读后不再继续发送写入，且不影响并发请求；新增 `E5003` 表示请求已取消。
- **MCP 参数处理**: 按动作定义解析路径 ID 与范围简写，拒绝冲突参数并保留 JSON 请求体；发送请求前校验必填项、类型、枚举、分页及未知字段，避免无效参数被忽略或发往服务端。
- **MCP 当前用户**: `zentao_profile` 返回绑定账号、站点、`user` 和 `userFound`，按需翻页查询用户并仅返回必要身份字段；未找到详情时明确标记，远端错误不再由旧缓存掩盖。
- **MCP 工具注解**: 将更新和状态流转标记为可能具有破坏性的操作，便于客户端正确提示写入风险。

### 🚀 优化与重构 (Refactor)

- **MCP 工具发现**: 精简工具描述并仅展示实际支持的参数；通过 `zentao_action_help` 按需查询完整定义、最低版本、调用示例及当前启动选项下的可用状态。

### ✅ 测试 (Test)

- **MCP 回归覆盖**: 补充多实例账号隔离、取消预读阻止后续写入、参数校验、用户分页、结构化结果、只读限制、工具分组及操作示例测试。

### 📝 文档 (Docs)

- **MCP 使用说明**: 更新启动选项、账号绑定、参数规则、结果结构与分页语义，补充取消请求的错误说明，并同步命令参考。

### 🤸 技能更新（Skill）

- **zentao-cli**:
  - 中文展示名称调整为“禅道CLI”，补充禅道官方说明并完善中英文介绍。

## 0.3.0

### ✨ 新特性 (Feat)

- **Bug 创建参数别名**: `bug create` 支持用 `--product` 代替 `--productID`，并同步 CLI 帮助与 MCP 参数说明；两种平铺参数同时传入时必须指定同一个产品。

### 🐛 修复 (Fix)

- **多行写入参数**: 完整保留 `--字段名=值` 中的换行、末尾换行和额外等号，避免描述等字段被静默丢弃；格式错误的动态参数现在返回 E2009 并提示正确写法。
- **Bug 创建兼容性**: 将最终解析的 `productID` 同时发送到查询串和请求体，兼容从查询串读取产品 ID 的服务端，并保持 JSON 与标准输入数据的字段优先级。

### 🚀 优化与重构 (Refactor)

- **SDK 依赖**: 升级并锁定 `zentao-api` 至 0.7.0。

### ✅ 测试 (Test)

- **写入参数回归**: 覆盖多种换行、空值、非法参数、Bug 产品别名、参数冲突、JSON 与标准输入优先级，以及任务更新后的读取核实。
- **终端环境隔离**: 测试显式设置并恢复输入输出流的 `isTTY` 状态，避免真实终端环境与测试间状态污染影响断言。

### 📝 文档 (Docs)

- **命令参考**: 补充多行参数引号写法、Bug 产品别名、冲突规则和查询串兼容行为，并同步文档生成脚本及 Markdown / HTML 参考。

### 🤸 技能更新（Skill）

- **zentao-cli**:
  - 新增中英文技能描述、展示名称及维护信息。
  - 补充多行写入参数、Bug 产品别名及 JSON 字段优先级说明。

## 0.3.0-beta.1

### ✨ 新特性 (Feat)

- **模块与版本支持**: 升级 `zentao-api` 至 0.6.9，扩展文档、个人工作、业务需求、问题、风险等模块与命名操作；帮助展示各操作的最低禅道版本，请求时检查服务器兼容性，并提供 E2010～E2012 错误说明。
- **离线能力查询**: 新增 `zentao <module> props` 查看返回对象的字段定义，以及 MCP 工具 `zentao_action_help` 查询操作路径、参数和最低版本，无需登录。
- **技能导出**: `add-skill` 支持通过 `--output <path>` 将两个内置技能及参考资料导出到指定目录。
- **命令补全**: Bash、Zsh、Fish 补全根据注册表生成，覆盖模块操作名、别名、`help`、`props` 和受支持的 Agent 目标。

### 🐛 修复 (Fix)

- **帮助与参数解析**: 后缀 `help` 在鉴权前处理，仅展示动作实际支持的选项；保留多个路径参数的独立名称，无默认列表的模块直接展示帮助，并修复 `ls` 快捷命令的参数与选项传递。
- **批量操作与删除**: 先统一解析位置参数、`--id` 和 `--params` 再确定操作目标；批量结果汇总成功、失败、跳过项及对象数据，失败时返回非零退出码，静默模式保留失败摘要。非交互、JSON、raw 和机器可读模式下删除必须显式传入 `--yes`。
- **认证与账号配置**: 完整环境凭证优先于本地默认账号；修复 MCP 切换账号、Token 更新及退出后的客户端状态，规范服务地址并合并重复账号记录，登录时明确选择密码或 Token 且凭证输入不回显。
- **配置保护**: 校验 `config set` 的值类型；读取或更新损坏配置时报告错误并保留原文件，避免意外清空已有配置。
- **MCP 接入配置**: `add-mcp` 复用 Token 并以 `zentao mcp` 启动，原子写入配置且在 macOS/Linux 上使用 `0600` 权限；修正 Claude Code 配置路径和 OpenCode 的 `environment` 字段，保留 Codex TOML 中的无关表与注释，并拒绝自动重写 JSONC 或无效配置。
- **技能安装与独立可执行文件**: 递归复制技能参考资料，校验导出目标冲突；独立可执行文件内嵌技能内容，脱离源码目录也能安装和导出技能。
- **请求与错误处理**: 写入支持 `--data @-` 和管道 JSON，复用默认与模块级分页大小；raw 模式下的服务端 `status: fail` 正确返回 E2008，避免批量操作误报成功。
- **`--all` 显式失败**: 在自动翻页尚未实现时返回明确错误，避免静默把默认页误当全量数据。

### 🚀 优化与重构 (Refactor)

- **统一数据处理语义**: 列表过滤与搜索统一为组内 AND、组间 OR；规范写法采用 `field=value` 与 `field:desc`，并兼容旧有冒号相等和下划线排序语法。
- **复用 SDK 处理链**: 模块执行器直接使用 `zentao-api request()` 的转换、过滤、搜索、排序、限制与摘取能力，移除重复实现；服务配置请求复用 SDK 的超时、证书校验、错误映射及 24 小时内存缓存。
- **原始输出**: `--format=raw` 直接返回服务端响应原文，不再执行归一化或本地数据处理。
- **兼容性调整**: 移除未完成的 `workspace` 命令、`lang` / `autoSetWorkspace` 配置及未生效的 `--options`；`--version` 与 `-V` 统一只输出 CLI 版本，查看本地缓存的服务器信息使用 `zentao version`。
- **启动与升级**: 移除启动时的后台更新检查，使用 `zentao upgrade` 主动检查 npm 最新稳定版本；非交互升级需要显式传入 `--yes`。
- **Node.js 分发**: npm 构建将依赖保留为外部包，清理旧构建产物，安装后仅需 Node.js 18 及以上版本；开发依赖统一使用 Bun 锁文件。

### ✅ 测试 (Test)

- **Skill 契约回归**: 新增对 `skills/**/*.md` 命令示例的模块、动作、参数名、必填项与过滤语义校验，并覆盖无登录环境下的帮助命令。
- **命令与 MCP 回归**: 补充批量目标解析、删除确认、管道输入、配置保护、账号切换、MCP 配置写入、技能导出与命令补全测试。
- **发布产物验证**: CI 增加 Node.js 18 运行检查、npm 包内容检查，以及 Node.js 和独立可执行文件的技能导出一致性验证；发布前执行类型检查、测试、构建与版本检查。

### 📝 文档 (Docs)

- **命令参考**: 基于注册表生成完整 Markdown 命令参考与 HTML 阅读器，支持搜索命令和参数，并按模块、操作类型筛选。
- **产品与文档站**: 新增 Pixel Tao 品牌首页、Agent 接入指南、站内文档、章节全文搜索和命令浏览器，统一浅深主题与品牌资源。
- **使用说明**: 更新模块范围、最低版本、认证优先级、批量结果、数据处理和 MCP 配置说明，移除已废弃的工作区用法。

### 🤸 技能更新（Skill）

- **zentao-cli**:
  - 精简主技能，拆分写入与数据输出参考；对齐当前模块 schema、必填参数、命名操作、分页和过滤语义，补充技能安装与导出说明。
  - 明确凭证来源、版本兼容性、自动补全边界、写入授权及结果核实规则。
- **zentao-tour**:
  - 重写开场、角色导航与五类角色指南，按用户目标推进，支持无需登录的概念讲解和离线帮助。
  - 更新真实环境就绪检查、版本降级、分页统计、状态流转与演示数据清理规则，区分本地账号记录和实际连接结果。

## 0.2.0

### 🐛 修复 (Fix)

- **更新检查**: 修正版本更新检查逻辑，仅解析最新的稳定版本并跳过预发布版本，避免误提示升级到 beta/rc 版本。

### 🚀 优化与重构 (Refactor)

- **迁移至 zentao-api SDK**: 将禅道 API 层(HTTP 客户端、模块注册表、请求解析、响应提取、数据工具与错误类型)整体迁移到外部 [`zentao-api`](https://github.com/easysoft/zentao-api) 包,CLI 专注于命令行/MCP 相关职责(参数解析、渲染、帮助、配置/工作区、登录流程)。
- **命令执行链路重构**: 认证、模块命令与 MCP 服务全面改由 zentao-api 客户端驱动;模块的解析与执行统一通过 SDK 的 `request()` 完成,CLI 侧仅保留 HTML→Markdown 转换与过滤/搜索/排序/裁剪等后处理。
- **依赖精简**: 移除 `dot-prop` 依赖及 `update-registry` 脚本;升级 `zentao-api` 至 0.4.1。

### ✅ 测试 (Test)

- **测试套件适配**: 更新测试套件以匹配基于 zentao-api 的新架构。

### 📝 文档 (Docs)

- **架构文档更新**: 在项目文档中说明基于 zentao-api 的分层架构,并移除已废弃的 OpenAPI 相关描述。

## 0.1.8

### 🚀 优化与重构 (Refactor)

- **登录模块拆分**: 将 token 校验逻辑抽取为独立的 `verifyToken`，并将环境变量读取逻辑抽取为 `getEnvCredentials`，提升可复用性与可测试性，外部行为保持不变。

### ✅ 测试 (Test)

- **auth 单元测试**: 新增 `tests/auth.test.ts`，基于本地 mock 服务覆盖 `verifyToken` 的关键分支（用户命中/未命中、`/users` 401、空列表、缺失字段、`/server/config` 5xx、Token 头与查询参数）以及 `getEnvCredentials` 在环境变量缺失/设置下的读取行为。

### 📝 文档 (Docs)

- **release 工作流**: 在 `/release` 斜杠命令中新增可选的 npm 发布步骤，统一发布 CLI 包到 npm 的操作流程。
- **提交规范**: AGENTS.md 明确要求提交信息必须使用英文，统一项目协作规范。

## 0.1.7

### ✨ 新特性 (Feat)

- **更新操作自动补全**: 模块命令的 update 操作在执行前会自动读取当前对象，并将缺失字段补全到提交数据中，避免因仅提交部分字段而导致后端校验失败或数据被清空。

### ✅ 测试 (Test)

- **executor 测试**: 新增覆盖 update 操作自动补全行为及错误路径的单元测试。

### 📝 文档 (Docs)

- **release 工作流**: 新增 `/release` 斜杠命令，将版本号确定、`CHANGES.md` 更新与 git tag 打包成标准化的发布流程，并在工作流中加入技能版本号同步步骤。

### 🤸 技能更新（Skill）

- **zentao-cli**:
  - 更新 update 操作的参数说明，明确缺失字段会从当前对象自动补全，无需手动重复传入完整字段。

## 0.1.6

### 🤸 技能更新（Skill）

- **凭证安全**: 新增凭证安全提示，严禁主动读取本地保存的禅道密码和 Token，包括环境变量 `ZENTAO_PASSWORD` 和 `ZENTAO_TOKEN`，以及配置文件 `~/.config/zentao/zentao.json` 中的数据，一切数据都通过 `zentao` 命令获取。

## 0.1.5

### 🚀 优化与重构 (Refactor)

- **批量 ID 处理**: 新增 `splitNumericIds` 与 `pickBatchIds` 工具函数，支持模块命令中批量 ID 的解析与处理；增强删除操作的交互确认逻辑以适配批量场景。
- **模块命令执行重构**: 引入 `renderModuleExecution` 统一管理命令执行与输出格式化，精简冗余函数，提升代码可读性与可维护性。
- **死代码清理**: 移除各模块及命令逻辑中未使用的工具函数导出与冗余代码。
- **依赖升级**: 升级 `@types/bun` 和 `bun-types` 至 1.3.13；新增类型检查、覆盖率及 CI 自动化脚本。

### ✅ 测试 (Test)

- **单元测试扩展**: 新增共享测试辅助模块 `tests/helpers.ts`；`api.test.ts` 从 4 项扩展至 21 项测试（含 mock 服务、Token、HTTP 错误、超时等场景）；新增 `config.test.ts` 共 24 项配置管理测试；`data.test.ts` 与 `mcp-schema.test.ts` 补充多项边界用例。
- **MCP 端到端测试增强**: 为 `zentao_bug` 工具新增 `readOnlyHint` 与 `destructiveHint` 注解属性断言。

### 📝 文档 (Docs)

- **CLAUDE.md**: 新建并持续优化 AI 辅助开发参考文档，涵盖项目概览、命令用法、架构细节、提交规范与测试指南。
- **文档结构重组**: 集中整理文档目录，移除遗留的静态引导页 `index.html`。

## 0.1.4

### ✨ 新特性 (Feat)

- **--help 标志支持**: 为模块命令新增 `--help` / `-h` 标志支持，解析器可智能识别标志后的操作名称（含别名），并展示对应操作的详细帮助信息。

### 🐛 修复 (Fix)

- **错误码修正**: 修复模块命令解析器中路径参数缺失时错误抛出 `E2004` 的问题，现正确抛出 `E2003`（缺少必要参数）。
- **任务列表路径修正**: 将任务列表 API 路径从泛化的 `/{scope}/{scopeID}/tasks` 简化为 `/executions/{executionID}/tasks`，移除多余的 scope 参数抽象。
- **错误提示一致性**: 将错误信息中的帮助命令引用从 `--help` 统一修正为 `help` 子命令形式。

### 📝 文档 (Docs)

- **README 更新**: 将帮助命令示例从 `--help` 标志统一修正为 `help` 子命令，与 CLI 实际行为保持一致。
- **SKILL.md 更新**: 完善错误码表中的帮助命令引用，补充模块与操作级别的帮助查看方式说明。

## 0.1.3

### ✨ 新特性 (Feat)

- **访问控制默认值**: 为模块定义中的 `acl` 字段补充默认值 `open`，简化访问控制配置并提升创建参数的可用性。


## 0.1.2

### ✨ 新特性 (Feat)

- **版本查询别名**: 支持 `zentao --version` 命令别名，可同时显示 CLI 版本与禅道服务器版本信息。
- **数组类型解析**: 增强模块命令解析器，新增对数组元素类型（array item types）的识别与处理，并完善了对 `undefined` 值的兼容。

### 📝 文档 (Docs)

- **README 更新**: 补充更多主流 AI Agent 平台的技能安装说明，并增加 `zentao-cli` 升级命令示例。

## 0.1.2-beta.9

### ✨ 新特性 (Feat)

- **多技能目录支持**: 重构 `add-skill` 安装流程，支持在同一技能仓库中管理和递归复制多个技能目录。
- **禅道新手导览**: 新增 `zentao-tour` 技能文档，提供按角色（产品经理/项目经理/测试/开发/高管）分类的上手引导。
- **模块命令别名**: 为模块注册系统增加命令别名映射，提升命令输入的灵活性与容错能力。

### 🐛 修复 (Fix)

- **安装命令修正**: 修正了 README 中技能安装命令的冗余参数。

## 0.1.2-beta.8

### ✨ 新特性 (Feat)

- **帮助命令增强**: 优化 `zentao help <module>` 命令逻辑，支持 CRUD 操作别名识别（如 `ls` → `list`），改善 Action 解析的准确性与用户体验。

## 0.1.2-beta.7

### ✨ 新特性 (Feat)

- **计划关联字段**: 在模块定义中新增 `plan` 字段，支持创建需求时关联产品计划；同时将 `category` 类型调整为 `string` 以增强扩展性。
- **类型校验错误码**: 新增错误码 `E2010` 用于 `resolveModuleCommand` 中的参数类型校验，并增强了参数处理逻辑。

### 📝 文档 (Docs)

- **技能文件更新**: 在 SKILL.md 中补充了需求创建时关联计划的说明。

## 0.1.2-beta.6

### ✨ 新特性 (Feat)

- **命令行中文化**: 对帮助输出信息进行了本地化适配，将命令描述文本全面更新为中文。

### 🐛 修复 (Fix)

- **类型检查修正**: 修复 `resolveModuleCommand` 中 `data` 参数的类型检查逻辑，确保对象类型被正确处理。
- **描述格式修正**: 修正模块注册中的描述文本格式化问题，提升可读性。

### 🚀 优化与重构 (Refactor)

- **认证流程精简**: 移除了认证流程中的 Token 校验逻辑，简化登录鉴权过程。
- **Bun 环境检测**: 精简 Bun 运行环境检测代码，移除冗余逻辑，改为直接导入 `bunMarkdownEnable`。
- **动态版本获取**: 将硬编码的 `BUILD_VERSION` 替换为 `getCliVersion` 函数，实现运行时动态获取版本号。
- **类型定义更新**: 更新模块类型定义（`ModuleDefinition`），同步项目路线图文档。

### 📝 文档 (Docs)

- **README 完善**: 改善了 README 中首次登录与命令使用的说明清晰度，修正 `ZENTAO_TOKEN` 描述的格式，优化 AI 技能使用说明。

## 0.1.2-beta.5

### ✨ 新特性 (Feat)

- **自定义配置路径**: 支持配置数据存储路径以满足不同运行环境的要求。
- **模块帮助命令**: 新增 `zentao help <module>` 命令，用于显示各模块的具体命令用法与操作支持情况。
- **列表截断支持**: 增强列表操作执行逻辑，支持在查询列表时限制返回数量。

### 🐛 修复 (Fix)

- **参数解析**: 优化了模块命令执行过程中的参数解析能力，支持通过附加参数解析 JSON 数据，并补充了缺少参数时的降级获取机制（如 `pageID`, `scopeID` 和 `order`）。
- **客户端完善**: 增强了 API 客户端层面的错误处理，并改善了鉴权逻辑（更健壮的 Token 校验）。
- **分页信息修复**: 修复了格式化分页信息在数据集为空时抛出异常的问题。

### 🚀 优化与重构 (Refactor)

- **路径解析**: 移除冗余的列表路径解析器 `resolveListPathParams` 以简化处理流程。
- **代码清理**: 移除了无用类型文件和冗余的控制台调试日志输出。

### 📝 文档 (Docs)

- **README 更新**: 完善了对象预设字段表和国际化（i18n）相关的文档内容，并增加了功能待办进度清单。
- **技能文件**: 更新了针对 Agent 使用的技能文档 (`zentao-cli` skill)。

## 0.1.2-beta.4

### 🚀 优化与重构 (Refactor)

- **版本更新检测**: 采用更严谨的 SemVer 规范对比逻辑（支持 alpha、beta 等预发布版本的比较），提高更新提示的准确性。
- **环境检测适配**: 升级包管理器检测机制，能更精准地识别 npm、yarn、pnpm 或 bun，并针对不同平台（支持 Windows）生成正确的跨平台更新安装命令。

### 📝 文档 (Docs)

- **文档结构重构**: 优化说明文档结构，将技术实现细节、开发指南、错误码和架构设计等独立拆分至 `docs/` 目录下，精简 `README.md` 的内容。
- **路线图**: 更新了 `PLAN.md` 文件中的项目路线图与待办任务优先级。

### ✅ 测试 (Test)

- **单元测试**: 为语义化版本（SemVer）的解析、版本对比以及跨平台安装命令生成补充了完整的单元测试，保证逻辑的可靠性。

## 0.1.2-beta.3

### ✨ 新特性 (Feat)

- **自动检查更新**: 增加了每天首次使用的自动版本检查与更新提示机制。
- **命令行升级**: 新增 `upgrade` 命令，支持一键检测并通过 npm 等包管理器自动升级。
- **Agent 支持拓展**: 在 `add-mcp` 与 `add-skill` 环境配置命令中增加了对 Antigravity 和 Gemini Agent 的配置集成支持。

### 🚀 优化与重构 (Refactor)

- **更新命令重命名**: 将原来的更新命令统一规范重命名为 `upgrade` 以保持与包管理器语义一致。
- **UI 优化**: 改善命令行输出，移除了更新提示文本外围的边框以保持样式简洁。

## 0.1.2-beta.2

### 🐛 修复 (Fix)

- **登录流程优化**: 重构 `promptLogin` 函数中的账号密码交互式输入，全面切换为 Promise (async/await) 异步支持机制，提升了终端命令行的交互稳定性。

### 📝 文档 (Docs)

- **补充文档**: 更新完善了项目的 HTML 文档引导页 (`index.html`)。

## 0.1.2-beta.1

### ✨ 新特性 (Feat)

- **MCP 服务配置**: 实现了全新的 `add-mcp` 命令，可用于一键配置和挂载基于 MCP 协议的本地 AI Agent 支持服务（支持 VS Code / Cursor 等配置一键注入）。
- **账号操作支持**: 新增了暴露给 MCP 生态的 `zentao_switch_profile` 工具支持动态切换工作区账户，以及 `zentao_profile` 获取当前认证账号状态的内置工具功能。
- **扩展 Agent 平台**: 工具配置向导 `add-skill` 中兼容加入了面向 **Cherry Studio** 用户端技能集成的指令选项。

### 📝 文档 (Docs)

- **集成指南**: 对说明文档和 SDK Skill 进行了一次结构梳理修订，全面提供了主流 Agent 环境的使用配置指南。
- **静态主页**: 增加了静态分发的主体引导页 `index.html`。

## 0.1.2-beta.0

### ✨ 新特性 (Feat)

- **MCP Server 模块**: 正式加入模型上下文协议（Model Context Protocol）能力引擎代码。通过 `zentao mcp` 暴露标准 MCP stdio 服务，允许 AI Agent 直连禅道系统的所有生态模块。
- **交互式向导式登录**: 重写了命令行认证机制体验，废弃同步 URL 输入改为异步 `readline` 向导模式。

### 🐛 修复 (Fix)

- **Schema 处理**: 调整了传入 MCP 服务时的 API 参数 Schema，强制其类型结构转换为 String Keys 以匹配 JSON Schema 标准。
- **隐式传参支持**: 在 `resolver` 参数解析器中加入了对额外匿名参数的识别与映射兼容逻辑。

### 🚀 优化与重构 (Refactor)

- **指令梳理**: 对系统日志命令 `help` 数据项的输出进行了修正排版和不必要的标记删除操作，独立提取抽离了 CLI 版本获取方法 `getCliVersion`。

### ✅ 测试 (Test)

- **端到端测试**: 为新增的 MCP 模块机制补齐了功能链工具发现集成测试和输入模式的 Schema 边界验证。

## 0.1.1-beta.0

### ✨ 新特性 (Feat)

- **技能辅助生成**: 引入 `add-skill` 全局命令用来为支持各种语境能力的 AI Agents 注入相应的辅助配置文件及指南文本。
- **管道集成模式**: 引入 `--machine-readable` 全局参数用来关闭全部的终端颜色控制与表格排版符输出，供非 TTY 主机自动化流操作兼容使用。
- **命令补全**: 强化所有自动补全 `autocomplete` 辅助脚本以涵盖最新的新增命令分支。

### 🐛 修复 (Fix)

- **异常捕获分析**: 全局增强底层数据层 `ZentaoClient` 拦截并完整暴露抛出含有详细报文状态、执行接口路径的高亮报错跟踪信息。
- **分页栏排版**: 优化底层日志拦截组件在命令行空行渲染的断句换行异常显示粘连。

### 🚀 优化与重构 (Refactor)

- **指令路由规范**: 将散落的基础 CRUD 处理器逻辑抽象层重构成大一统入口解析执行流；调整部分无显示工作区范围参数自动继承的回落错误（追加了对于不合法空值抛出 `E2009` 断言的机制）。

## 0.1.0-beta.0

### ✨ 初始预发布版本 (Initial Pre-release)

- **新项目及命令确立**: 框架主入口确认命名为 `zentao-cli` 发布。
- **元数据编译转化**: 将系统官方提供 `openapi.json` 编译输出到静态命令的数据支持配置仓库（Data registries）。
- **复合鉴权系统**: 支持配置包含 Token 与常规账号密码的双轨组合，附有交互向导与终端用户环境加密隔离的文件持久化验证引擎。
- **自动智能补全**: 原生植入 bash / zsh 的环境变量按 `Tap` 自动探测的高亮补齐代码支持机制。
- **工作区域切换**: 引入了隔离式 `workspace` 集群环境控制组件系统。
