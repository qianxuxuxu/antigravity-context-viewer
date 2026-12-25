# 功能项目总清单（按独立模块分条列举）

本清单将 `D:\antigravity-context-viewer` 中的所有功能按**互不影响的最小独立单元**逐条拆开。
后续你想改、删或升级其中某一项时，直接新开一个对话并点名对应的**项目编号**即可（每个项目都标注了归属文件与是否影响其他项）。

---

## 一、核心监控与看板 UI（互不耦合，可单独改）

### 项目 1：顶栏 4 胶囊状态条 & 溢出菜单
- **做什么**：顶部状态条显示 4 枚精简胶囊（5h/7d 额度圆环百分比与配色阈值 `>=50%` 绿 / `<50%` 橙 / `<20%` 红、上下文占用圆环、实时 `tok/s` 速度、今日 Token）及 3 项溢出菜单（额度 / 上下文 / Token）；不渲染悬浮球与输入栏底条。
- **涉及文件**：`src/renderer/main.js`（顶栏与弹窗定位）、`src/renderer/template.html`、`src/renderer/styles.css`。
- **独立性**：纯前端展示层，不影响底层采集与计价。

### 项目 2：当前会话上下文 & 本轮/本会话费用卡片
- **做什么**：展示当前会话上下文占比、缓存命中 / 会话累计命中、会话累计 Token，以及**本轮费用**与**当前会话合计**（自动并入去重后的子代理如 DeepCoder 等真实消耗）。
- **涉及文件**：`src/renderer/main.js`（`renderSessionCost`、`summarizeCallsRealModelCostUsd`、`attachSubagentsToTurns`、`collectDeduplicatedSessionSubagentCalls`）、`src/renderer/template.html`。
- **独立性**：依赖项目 8（计价引擎），与热力图/可选增强模块互不影响。

### 项目 3：每轮回复底部遥测微标（Turn Footer）
- **做什么**：在聊天区每轮 AI 回复下方显示「本次请求 · 模型 · 输入 · 输出 · 缓存 · tok/s · 约 ¥X.XX」，按该轮全部主请求 + 子代理真实单价汇总。
- **涉及文件**：`src/renderer/main.js`（`renderTurnFooterStats`）、`meter-turn-footer-recovery.test.js`。
- **独立性**：独立于热力图和设置页，可单独调整文案格式或隐藏字段。

### 项目 4：当前会话纯实测费用与断缓存诊断卡（原路由顾问重构）
- **做什么**：彻底废除拍脑袋经验倍率，仅基于本会话真实请求序列展示分模型实测开销与命中率、输出/思考占比、非首步大上下文断缓存冷输入真实损耗，以及失败/超时未计费提示。
- **涉及文件**：`src/renderer/main.js`（`renderRouteAdvisorCard`）、`meter-core.js`、`src/renderer/template.html`、`src/renderer/styles.css`。
- **独立性**：纯分析展示卡片，修改或删除不影响实际记账。

### 项目 5：Token 统计总览 & 日/周/月/年活动热力图
- **做什么**：顶部 4 张汇总卡（累计 / 今日 / 本月 / 年度，全部按混合真实模型计价折算人民币）、缓存读取占比条，以及按天/周/月/年/累计切换的活动热力图与每日悬浮详情。
- **涉及文件**：`src/renderer/heatmap.js`、`src/renderer/main.js`（`calculateDailyHybridCost`、`calculateIntervalHybridCost`）、`src/renderer/template.html`、`src/renderer/styles.css`。
- **独立性**：与当前会话卡片独立，可单独调整热力图配色、统计口径或卡片布局。

### 项目 6：所选周期纯实测财务构成与断缓存审计卡
- **做什么**：位于热力图下方，按当前选中的周期（天/周/月/年/累计）基于后端权威日账展示有效成功花费、费用结构拆解（冷输入/缓存读/缓存写/输出思考）、高耗模型分布与断缓存冷读实测损耗。
- **涉及文件**：`src/renderer/heatmap.js`（`renderPeriodSavingsAdvisor`）、`meter-collector.js`、`src/renderer/template.html`。
- **独立性**：独立卡片，删改不影响热力图和账本数据。

### 项目 7：按模型明细 & 实时请求日志（精简版）
- **做什么**：Token 弹窗内的「按模型」与「实时请求」子视图（13 列实时请求表格、状态筛选、按时间/Token/费用/耗时/速度排序与手动「同步价格」）。
- **涉及文件**：`src/renderer/main.js`、`src/renderer/template.html`、`meter-core.js`（`summarizeModelUsageWindow`）。
- **独立性**：与热力图视图平行独立，可单独精简或重构。

### 项目 8：模型识别、动态定价与未来新模型自动匹配引擎
- **做什么**：
  - 内置官方费率（含 `Gemini Helium` M556-M559、Neon、Hydrogen、Carbon、Argon、3.8 Flash、Claude 5.5）；
  - 每日自动从 `models.dev` + `LiteLLM` 同步最新模型与优惠价，并补算未计价历史账本；
  - 自动把宿主新下发的 `MODEL_PLACEHOLDER_Mxxx` 与 `noticeText` 血缘说明持久化到 `dynamic_model_aliases.json`；
  - 在线价目尚未收录首发新模型时，自动按血缘链与同档规则（如 `He ↔ Hydrogen`、`Neon ↔ Argon`、`Carbon`）匹配兜底。
- **涉及文件**：`meter-core.js`、`meter-collector.js`（`syncPricingCatalogAsync`、`persistDynamicModelAliases`）、`meter-auto-model-match.test.js`、`meter-core.test.js`。
- **独立性**：底层纯计算与同步引擎，所有 UI 价格都从这里读数。

### 项目 9：单账号只读配额看板 & 全账号自动合并账本（精简版）
- **做什么**：
  - 当前登录账号只读 5h/7d 共享配额池查看面板（`#panel-quota`，展示剩余额度、重置时间与节奏进度）；
  - 本机全量账本默认自动合并所有账号的历史与实时用量，切换账号时账单自动合一，无需手工切账本下拉；
  - 已彻底移除 OAuth 自动切号、扫描二进制密钥、改 `state.vscdb`/Keyring 与缓存保活（原 `meter-accounts.js`）。
- **涉及文件**：`src/renderer/main.js`（`#panel-quota` 渲染与全账号账本视图）、`meter-collector.js`、`meter-quota.test.js`。
- **独立性**：只读额度查看与账本归集，不写入宿主凭据。

### 项目 10：极简内置设置页、三态主题与面板语言
- **做什么**：单一插件内置极简设置页（位于 `#panel` 内），提供跟随宿主 / 浅色 / 深色三态主题、热力图紫色连续色阶、顶栏显示模式、额度窗口偏好、插件自身看板三语切换（`src/renderer/i18n.js`，不改动 Antigravity 官方界面）以及在线更新检查。
- **涉及文件**：`src/renderer/theme.js`、`src/renderer/i18n.js`、`src/renderer/template.html`、`src/renderer/main.js`。
- **独立性**：纯外观与交互设置，完全不影响数据逻辑；已移除自研取色器 `colors.js`、寄生宿主设置页 `host-settings.js` / `context-settings-ui.js` 及 `aux`/`page` 停靠态。

---

## 二、可选增强与基础设施模块（彼此完全独立）

### 项目 11：智能上下文恢复 2.0（Post-Compact Rehydration 2.0）
- **做什么**：在 Antigravity 自动压缩或 `/compact` 后，默认以 ~1,500–2,500 Token 精简结构化任务账本（`structured` 模式，`legacy` 可选）精准补回最新用户更正、目标、硬约束、未完成步骤与已修改文件校验；具备官方摘要去重、跨会话文件哈希防污染、`pending -> sent -> confirmed` 防漏注状态机与可观测统计。
- **默认状态**：关闭（按需在设置页或 `node cli.js rehydrate:enable [--mode structured|legacy]` 开启）。
- **涉及文件**：`meter-rehydrate.js`、`rehydrate/rehydrate_after_compact.py`、`rehydrate/README.md`、`meter-rehydrate.test.js`、`src/renderer/template.html`（`#rehydrate-hook-card`）。
- **独立性**：完全独立，改删不影响 Token 监控。

### 项目 20（已实现 · T3）：规则、Skills、MCP 与子代理配置健康检查
- **做什么**：100% 只读体检工具（`node cli.js health [--workspace <dir>] [--json]` + IPC/HTTP 只读接口），扫描全局与工作区规则（24KB 单文件截断 / 20K 常驻规则预算 / 嵌套孤立规则）、Skills+MCP+Workflows 20K 共享预算淘汰风险及自定义子代理 `tools` 拼写校验（G08）。
- **涉及文件**：`meter-config-health.js`、`meter-config-health.test.js`、`cli.js`、`meter-main.js`、`live-host.js`。
- **独立性**：纯只读诊断，零写盘、零干扰推理。

### 项目 21（已实现 · T4）：429 精准 6 级分型与卡死/首响应分阶段诊断
- **做什么**：结合额度快照与 `Retry-After` 区分「临时限流（`rate_limited_temp`）」与「真实额度耗尽（`quota_exhausted`）」，识别 300s 上游空闲超时、401/403 认证失败，并分阶段监测首字等待 / 生成 / 工具执行 / 审批等待 / 疑似卡死（绝不自动重试或切模型）。
- **涉及文件**：`meter-core.js`、`meter-collector.js`、`src/renderer/main.js`、`src/renderer/template.html`、`src/renderer/styles.css`、`meter-diagnostics.test.js`。
- **独立性**：纯诊断与状态条展示，不干扰模型调用。

### 项目 22（已实现 · T5）：大 PDF 防会话溢出与按页安全切片保护
- **做什么**：提供 `node cli.js pdf-check <pdfPath> [--pages 1-5] [--extract]` 与可选 `PreToolUse` Hook（`pdf-guard:enable/disable/status`，默认关闭），在读取前评估页数/体积/扫描型风险，支持导出无损临时页切片副本（绝不改原 PDF），防止整份大 PDF 把会话打成永久 HTTP 400。
- **涉及文件**：`meter-pdf-guard.js`、`scripts/pdf_slice_guard.py`、`meter-pdf-guard.test.js`、`cli.js`。
- **独立性**：完全独立，按需启用，不修改 `src/renderer/*` 与 `meter-core.js`。

### 项目 18：安装注入、免改盘守护、按需启动与一键部署脚本（精简版）
- **做什么**：负责 `app.asar` 清洗注入与热加载、CDP 免改盘 `live` / `watch` 守护、跨版本恢复、本机按需静默启动器（`launch-agy-silent.vbs`，不入 Git）以及一键安装脚本；预加载层零拦截发送推理请求。
- **涉及文件**：`install.js`、`restore.js`、`cli.js`、`modular-installer.js`、`modules-config.js`、`asar-engine.js`、`host-recovery.js`、`live-host.js`、`local-api.js`、`macos-binary-utils.js`、`autostart.js`、`runtime-check.js`、`setup-windows.ps1`、`setup-mac.sh`、`launch-agy-silent.vbs`（本机专用）。
- **独立性**：基础设施层，改动前建议先跑 `node cli.js check`。

### 项目 19（已实现）：历史会话阅读位置记忆与自动恢复（Scroll Position Memory）
- **做什么**：切换回之前看过的历史会话窗口时，自动滚回上次离开时正在阅读的位置，而不是被 Antigravity 默认强行拉回对话最底部。
- **核心设计要求**：
  1. 按会话 ID（route / cascadeId）持久化保存滚动状态（`scrollTop`、`scrollHeight`、`anchorText`、`anchorOffset`、`wasAtBottom`、`updatedAt`）到 `localStorage`（150ms 防抖 + 离开瞬间立刻落盘，LRU 上限 200 个会话）。
  2. 离开时若原本就在最底部（距底部 ≤ 40px，`wasAtBottom = true`），切回时保持底部，不干扰正在流式输出的新消息。
  3. 离开时停在历史中间某处，切回后通过 `MutationObserver` + 最长 1.5s 短窗口重试抗异步渲染与宿主二次拉回底部，优先用可见消息锚点 + `anchorOffset` 对齐，并以 `scrollTop` 兜底。
  4. 一旦检测到用户手动 `wheel` / `pointerdown` / `touchstart` / 方向键与翻页键，立即中止当次恢复，绝不与用户抢滚动条。
  5. 独立开关位于插件内置设置页（`#chk-scroll-position-memory`，默认开启），关闭后完全停用并解绑监听。
- **归属文件**：`src/renderer/scroll-memory.js`、`scripts/build-renderer.js`、`src/renderer/main.js`（薄初始化、开关绑定与路由变更通知）、`src/renderer/template.html`、`src/renderer/i18n.js`、`meter-scroll-memory.test.js`。
- **独立性**：纯前端独立模块，零二进制改动、不影响计价/采集/热力图及其他任何项目。

---

## 三、已永久移除项（勿误恢复）

- **客户端界面中文汉化补丁**（原 `src/i18n/zh-CN.json`、`src/i18n/i18n-runtime.js`、`#client-brand-lang-card`、`#chk-rec-lang`、`setup-windows.ps1 -ZhCN`）：Antigravity 官方已原生支持中文，已永久移除。
- **推理发送拦截与预算改写**（原 `preload` 中 `sendUserCascadeMessage` Proxy、`src/renderer/context-budget-engine.js`、`installRequestInterceptor()`）：保持零干扰模型推理。
- **原项目 9 多账号自动切号/OAuth/保活引擎**（原 `meter-accounts.js`）：已移除，仅保留单账号只读配额与全账号合并账本。
- **原项目 12~17 可选模块**：免 TUN 代理（`meter-proxy.js`）、提示词档位与中文标题（`meter-enhance.js`）、上下文长度解锁（`meter-context-unlock.js` + `unlock/`）、独立 CLI 与浏览器看板（`meter-cli-*.js` + `cli-window-helper.cs`）、Python 附件扫描（`attachment_scan.py`）、Next Prompt（`meter-next-prompt.js` + `src/renderer/next-prompt.js`）。
- **冗余 UI 与旧媒体资产**：悬浮球、输入栏底条、`aux`/`page` 停靠态、寄生原生设置页（`host-settings.js`、`context-settings-ui.js`）、自研取色器（`colors.js`）、6 个断链驾驶舱模块、`dashboard-grid.js`、`dropdown.js`、`assets/`（41.4 MB 旧媒体）、外语 `README.{en,es,ja,ko}.md`。

---

## 四、给新对话下任务的快捷模板

以后新开对话改某一项时，直接说类似下面这样即可：
> 「参考 `FEATURES_CATALOG.md` 里的 **项目 5（Token 热力图）**，帮我把……改一下，改完构建、跑对应测试并热加载安装到本机。」
