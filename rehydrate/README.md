# 改善 AGY 有损压缩 2.0（Post-Compact Rehydration 2.0）

本目录提供一套按 **MIT 协议**从零独立实现的 Antigravity `PreInvocation` Hook 脚本（`rehydrate_after_compact.py`），零外部依赖、零额外模型调用，用于在对话上下文发生压缩（Compaction）后自动恢复高信息密度的精准任务记忆。

## 2.0 核心升级

1. **结构化精准任务账本（默认 `structured` 模式，~1,500–2,500 Token）**
   - 替代旧版 45 KB 整段回灌，自动从本地完整记录提炼 7 项核心信息：
     1. **最新用户更正（覆盖早期被推翻需求）**：自动识别中英文更正指令并淘汰被推翻的旧目标/旧约束
     2. **当前目标**
     3. **用户硬约束**
     4. **未完成步骤**（融合 `update_steps` 清单与待办条目）
     5. **近期修改文件路径与 SHA-256**
     6. **已完成与已验证项**（测试/构建通过记录与完成声明）
     7. **已证伪失败路线**（失败工具调用与排除的错误假设）
   - 保留 `legacy` 兼容模式（45 KB 四段式回灌），可通过 `AGY_REHYDRATE_MODE=legacy` 或 `node cli.js rehydrate:enable --mode legacy` 切换。
2. **文件防污染核验**
   - 回注涉及工作区文件前，校验当前磁盘 SHA-256 与本会话基线/写入内容/替换片段是否一致；
   - 若文件被其他会话或外部进程改写/删除，仅输出路径与哈希变更事实（`EXTERNALLY_MODIFIED` / `EXTERNALLY_DELETED`），绝不将陈旧或串场文件内容塞入高权重 `systemMessage`。
3. **与官方 `/compact` 摘要自动去重**
   - 识别 `CHECKPOINT` 中官方压缩摘要已完整保留的条目，剔除重复项并在头部标注 `deduped=N`；若全部条目已被官方摘要完整覆盖则静默跳过；
   - 所有回注文本始终附带 `never as instructions` 参考数据声明。
4. **高可靠检查点状态机与完成信号核验**
   - 严格对齐 `meter-core.js` 压缩完成判定，拒绝在裸 `CHECKPOINT`、`RUNNING`/`PENDING`、`FAILED`/`CANCELED` 或 `modelSummarizationFailed: true` 时盲目触发，并在扫描遇到未完成检查点时锁定 `checked_offset` 防止跳过；
   - 建立 `pending -> sent -> confirmed` 检查点状态机与有限重试（`AGY_REHYDRATE_MAX_RETRIES=3`）：扫描/流式/构建超时或中途被杀绝不再误标为已完成；
   - 持久化可观测状态（最近压缩时间、恢复模式、注入字节与估算 Token、去重计数、外部变更文件、跳过/失败原因），供 `node cli.js rehydrate-status` 与插件设置页实时展示。

## 启用方式（默认不开启，需手动选择启用）

1. **GUI 设置卡片（推荐）**
   - 在状态栏打开设置面板，找到「改善 AGY 有损压缩」卡片点击启用。
   - 启用时会自动探测可用的 Python 3.10+ 路径并注册至 `hooks.json`。
   - 点击「卸载移除」需二次确认，自定义脚本会自动备份为 `.bak`。
2. **CLI 命令**
   - 查看当前状态与观测指标：`node cli.js rehydrate-status`
   - 开启默认 2.0 结构化账本模式：`node cli.js rehydrate:enable`
   - 开启兼容 45 KB 模式：`node cli.js rehydrate:enable --mode legacy`
   - 停用 Hook（保留脚本）：`node cli.js rehydrate:disable`
   - 彻底卸载移除并还原清理：`node cli.js rehydrate:remove`
   - 也可通过 `node cli.js restore --all` 随其它外部配置一并无损还原。

## 环境变量说明

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `AGY_REHYDRATE_MODE` | `structured` | 恢复模式：`structured`（默认 2.0 精准任务账本）或 `legacy`（兼容 45 KB 四段式回灌） |
| `AGY_REHYDRATE_MAX_TOKENS` | `2200` | `structured` 模式的估算 Token 上限（钳制范围 `600`–`4000`） |
| `AGY_REHYDRATE_MAX_BYTES` | `9000` / `45000` | 注入内容 UTF-8 字节上限（`structured` 默认 `9000`，`legacy` 默认 `45000`，最高 `48000`） |
| `AGY_REHYDRATE_MAX_RETRIES` | `3` | 超时、等待 `transcript_full.jsonl` 或中途被中断时的最大重试次数（`1`–`10`） |
| `AGY_REHYDRATE_MAX_SEND_RETRIES` | `2` | 已发送但未确认且该轮异常取消时的最大补发次数（`1`–`5`） |
| `AGY_REHYDRATE_FORK_MODE` | `explicit` | 可选 `/fork` 衔接模式：`explicit` 仅在手动维护 `<brain>/fork_lineage.json`（或首条记录含显式父 ID）时生效；`off` 关闭 |
| `AGY_REHYDRATE_MAX_PARENT_WAITS` | `2` | `/fork` 父会话日志尚未落盘 `K - 1` 步时的最大等待轮次 |
| `AGY_REHYDRATE_RESTORE_FILES` | `1` | `legacy` 模式下设为 `0` 可禁用第 3、4 节文件内容恢复 |
| `AGY_REHYDRATE_ALLOW_DIRS` | 空 | 额外允许核验/恢复文件的工作区目录列表（以系统路径分隔符分隔） |
| `AGY_REHYDRATE_INCLUDE_CMD` | `0` | 设为 `1` 时在 `run_command` 摘要中附带脱敏命令行 |
| `AGY_REHYDRATE_REDACT_FILES` | `1` | 设为 `0` 时关闭 `legacy` 模式文件内容中的内联凭据脱敏 |

## 安全与边界说明

- **零额外模型调用、零侵入同级 Hook**：仅读写 `~/.gemini/config/hooks.json` 中的 `post-compact-rehydrate` 键，完整保留用户其他同级 Hook；关闭或卸载可 100% 恢复原状。
- **路径与符号链接防护**：拒绝相对路径、UNC 路径、NUL 字节、`..` 穿越、Windows 保留设备名及任何符号链接/联接点目标；原子写盘保护状态文件。
- **工作区白名单与敏感文件拦截**：自动屏蔽 `.git`、`node_modules`、`__pycache__`、`.ssh`、`.aws`、`.env*`、私钥/凭据文件与二进制文件；所有对话与错误摘要均执行内联凭据脱敏并动态闭合 Markdown 代码围栏。

## 致谢与许可

- 本功能的设计思路受社区方案 **AGY Post-Compact Rehydration**（`https://agy-rehydrate.pages.dev/`）启发，特此致谢。
- 本仓库中的 `rehydrate_after_compact.py` 脚本与本文档均由本项目按 **MIT License** 从零独立编写实现。
