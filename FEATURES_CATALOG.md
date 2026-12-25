# 功能项目总清单（按独立模块分条列举）

本清单将 `D:\antigravity-context-viewer` 中的所有功能按**互不影响的最小独立单元**逐条拆开。
后续你想改、删或升级其中某一项时，直接新开一个对话并点名对应的**项目编号**即可（每个项目都标注了归属文件与是否影响其他项）。

---

## 一、核心监控与看板 UI（互不耦合，可单独改）

### 项目 1：顶栏状态条 & 右侧悬浮球
- **做什么**：顶部状态条显示 5h/7d 额度百分比与配色阈值（`>=50%` 绿、`<50%` 橙、`<20%` 红）、上下文占用圆环、实时 `tok/s` 速度、累计 Token；右侧悬浮球仅保留「上下文」与「Token」快捷入口。
- **涉及文件**：`src/renderer/main.js`（顶栏与悬浮球渲染）、`src/renderer/template.html`、`src/renderer/styles.css`。
- **独立性**：纯前端展示层，不影响底层采集与计价。

### 项目 2：当前会话上下文 & 本轮/本会话费用卡片
- **做什么**：展示当前会话上下文占比、缓存命中 / 会话累计命中、会话累计 Token，以及**本轮费用**与**当前会话合计**（自动并入去重后的子代理如 DeepCoder 等真实消耗）。
- **涉及文件**：`src/renderer/main.js`（`renderSessionCost`、`summarizeCallsRealModelCostUsd`、`attachSubagentsToTurns`、`collectDeduplicatedSessionSubagentCalls`）、`src/renderer/template.html`。
- **独立性**：依赖项目 8（计价引擎），与热力图/可选增强模块互不影响。

### 项目 3：每轮回复底部遥测微标（Turn Footer）
- **做什么**：在聊天区每轮 AI 回复下方显示「本次请求 · 模型 · 输入 · 输出 · 缓存 · tok/s · 约 ¥X.XX」，按该轮全部主请求 + 子代理真实单价汇总。
- **涉及文件**：`src/renderer/main.js`（`renderTurnFooterStats`）、`meter-turn-footer-recovery.test.js`。
- **独立性**：独立于热力图和设置页，可单独调整文案格式或隐藏字段。

### 项目 4：单会话省钱路由顾问（Route Advisor）
- **做什么**：在「当前会话」弹窗底部，按当前会话上下文与缓存命中率，横向对比直连主力（Neon）、轻量（Helium）、重型（Carbon）与 Orchestrator 的单轮成本，计算 20× 掉缓存损耗并给出省钱切换建议（自动随宿主滚到最新代模型）。
- **涉及文件**：`src/renderer/main.js`（`renderRouteAdvisorCard`、`resolveLiveModelRates`）、`meter-core.js`（`resolveAutoRouteRoles`）、`src/renderer/template.html`、`src/renderer/styles.css`。
- **独立性**：纯分析展示卡片，修改或删除不影响实际记账。

### 项目 5：Token 统计总览 & 日/周/月/年活动热力图
- **做什么**：顶部 4 张汇总卡（累计 / 今日 / 本月 / 年度，全部按混合真实模型计价折算人民币）、缓存读取占比条，以及按天/周/月/年/累计切换的活动热力图与每日悬浮详情。
- **涉及文件**：`src/renderer/heatmap.js`、`src/renderer/main.js`（`calculateDailyHybridCost`、`calculateIntervalHybridCost`）、`src/renderer/template.html`、`src/renderer/styles.css`。
- **独立性**：与当前会话卡片独立，可单独调整热力图配色、统计口径或卡片布局。

### 项目 6：所选周期总结省钱建议（Period Savings Advisor）
- **做什么**：位于热力图下方，按当前选中的周期（天/周/月/年/累计）统计实际花费、主力降 Medium 分层优化、20× 掉缓存额外损耗、轻量全直连理论下限（自动滚到最新代如 `Helium` / `Neon`）。
- **涉及文件**：`src/renderer/heatmap.js`（`renderPeriodSavingsAdvisor`）、`meter-core.js`（`resolveAutoRouteRoles`）、`src/renderer/template.html`。
- **独立性**：独立卡片，删改不影响热力图和账本数据。

### 项目 7：按模型明细 & API 参考金额 & 实时请求日志
- **做什么**：Token 弹窗内的「按模型」「API 参考金额」「实时请求」三个子视图，支持「参考模型估算 / 混合模式 / 仅已识别模型」切换与手动触发「同步价格」。
- **涉及文件**：`src/renderer/main.js`、`src/renderer/template.html`、`meter-core.js`（`summarizeModelUsageWindow`、`calculateReferenceModelCost`）。
- **独立性**：与热力图视图平行独立，可单独精简或重构。

### 项目 8：模型识别、动态定价与未来新模型自动匹配引擎
- **做什么**：
  - 内置官方费率（含 `Gemini Helium` M556-M559、Neon、Hydrogen、Carbon、Argon、3.8 Flash、Claude 5.5）；
  - 每日自动从 `models.dev` + `LiteLLM` 同步最新模型与优惠价，并补算未计价历史账本；
  - 自动把宿主新下发的 `MODEL_PLACEHOLDER_Mxxx` 与 `noticeText` 血缘说明持久化到 `dynamic_model_aliases.json`；
  - 在线价目尚未收录首发新模型时，自动按血缘链与同档规则（如 `He ↔ Hydrogen`、`Neon ↔ Argon`、`Carbon`）匹配兜底。
- **涉及文件**：`meter-core.js`、`meter-collector.js`（`syncPricingCatalogAsync`、`persistDynamicModelAliases`）、`meter-auto-model-match.test.js`、`meter-core.test.js`。
- **独立性**：底层纯计算与同步引擎，所有 UI 价格都从这里读数。

### 项目 9：多账号管理、共享配额池与跨账号账单合一
- **做什么**：管理多个 Antigravity 账号的 OAuth 凭证、刷新各账号 5h/7d 共享池剩余额度、支持自动切号规则，并在 Token 统计中默认将多账号用量合并统计。
- **涉及文件**：`meter-accounts.js`、`meter-accounts.test.js`、`src/renderer/main.js`（账号与共享池 Tab）。
- **独立性**：独立账号管理模块，不影响单会话计价与热力图核心。

### 项目 10：面板外观、停靠模式与指标自定义配色
- **做什么**：配置看板打开方式（顶栏浮层 / 右侧辅助栏 / 独立页面）、插件自身看板文案语言（`src/renderer/i18n.js`，不改动 Antigravity 官方界面）、自定义背景色/圆环色/速度色/Token 色。
- **涉及文件**：`src/renderer/colors.js`、`src/renderer/i18n.js`、`src/renderer/template.html`（`#ui-slim-prefs-card` 与颜色抽屉）。
- **独立性**：纯外观设置，完全不影响数据逻辑。

---

## 二、可选增强与独立工具模块（彼此完全独立，默认均关闭）

### 项目 11：改善 AGY 有损压缩（Post-Compact Rehydration Hook）
- **做什么**：在 Antigravity 自动压缩或 `/compact` 后，通过 Hook 脚本自动将最初用户要求、压缩前近期对话与刚读写过的文件补回给 AI。
- **默认状态**：关闭（按需在设置页或 `node cli.js rehydrate:enable` 开启）。
- **涉及文件**：`meter-rehydrate.js`、`rehydrate/rehydrate_after_compact.py`、`rehydrate/README.md`、`meter-rehydrate.test.js`、`src/renderer/template.html`（`#rehydrate-hook-card`）。
- **独立性**：完全独立，改删不影响 Token 监控。

### 项目 12：免 TUN 网络直连（Proxy NoTun 本地代理）
- **做什么**：在不开启系统 TUN 网卡的情况下，为 Antigravity 桌面端注入本地 HTTP/SOCKS5 代理或生成独立免 TUN 启动器。
- **默认状态**：关闭（按需在设置页或 `node cli.js proxy:launch` / `install --enable-proxy` 开启）。
- **涉及文件**：`meter-proxy.js`、`modular-installer.js`（代理注入段）、`meter-storage-proxy.test.js`、`src/renderer/template.html`（`#proxy-notun-drawer`）。
- **独立性**：完全独立，可单独移除或修改代理逻辑。

### 项目 13：回答与工具使用规则（提示词精简档位）& 自动中文会话标题
- **做什么**：对本地 `language_server.exe` / `agy.exe` 内嵌系统提示词提供 0~4 档精简（默认 0 档官方原版，不改动模型）以及自动中文会话标题补丁。
- **默认状态**：关闭（0 档官方原版 + 官方英文标题）。
- **涉及文件**：`meter-enhance.js`、`meter-enhance.test.js`、`src/renderer/template.html`（`#enhance-preset-card`、`#enhance-prompt-card`）。
- **独立性**：完全独立；注意开启高档位会影响系统提示词，日常建议保持 0 档原版。

### 项目 14：上下文窗口长度解锁（Context Unlock）
- **做什么**：修改桌面端 `language_server` 或 `agy CLI` 的上下文窗口上限（支持 `default / fixed / dynamic`）。
- **默认状态**：关闭（保持宿主默认上限，避免提前截断或异常）。
- **涉及文件**：`meter-context-unlock.js`、`unlock/` 目录全套脚本、`meter-context-unlock.test.js`。
- **独立性**：完全独立，不影响 Token 统计与计价。

### 项目 15：独立 CLI 监控 & 浏览器独立看板
- **做什么**：脱离 Antigravity 桌面端，在终端（`agy` statusLine / `monitor` / `usage`）或本地浏览器（`node cli.js ui`）查看上下文与 Token 用量。
- **涉及文件**：`meter-cli-ui.js`、`meter-cli-monitor.js`、`meter-cli-launcher.js`、`meter-cli-adapter.js`、`meter-cli-companion.js`、`local-api.js`。
- **独立性**：完全独立于桌面端渲染层。

### 项目 16：附件与图片 Token 深度解析器
- **做什么**：用 Python 解析会话中上传的 PDF、图片、压缩包等附件的真实像素/文本 Token 占比。
- **涉及文件**：`attachment_scan.py`、`attachment_scan_test.py`。
- **独立性**：可选增强脚本，缺失 Python 时自动降级，不影响主功能。

### 项目 17：下一轮提示词建议（Next Prompt）
- **做什么**：基于当前上下文生成下一轮快捷追问建议。
- **涉及文件**：`meter-next-prompt.js`、`src/renderer/next-prompt.js`、`meter-next-prompt.test.js`。
- **独立性**：完全独立。

### 项目 18：安装注入、免改盘守护、按需启动与一键部署脚本
- **做什么**：负责 `app.asar` 清洗注入与热加载、CDP 免改盘 `watch` 守护、跨版本恢复、本机按需静默启动器（`launch-agy-silent.vbs`，不入 Git），以及发给同学用的 Node.js 自动检测一键安装脚本。
- **涉及文件**：`install.js`、`restore.js`、`cli.js`、`asar-engine.js`、`host-recovery.js`、`live-host.js`、`autostart.js`、`setup-windows.ps1`、`setup-mac.sh`、`launch-agy-silent.vbs`（本机专用）。
- **独立性**：基础设施层，改动前建议先跑 `node cli.js check` 与 `setup-windows.ps1 -DryRun`。

### 项目 19（待开发新功能）：历史会话阅读位置记忆与自动恢复（Scroll Position Memory）
- **做什么**：切换回之前看过的历史会话窗口时，自动滚回上次离开时正在阅读的位置，而不是被 Antigravity 默认强行拉回对话最底部。
- **核心设计要求**：
  1. 按会话 ID（route / cascadeId）持久化保存滚动状态（`scrollTop`、`scrollHeight`、可见区顶部消息锚点、`wasAtBottom`、`updatedAt`）到 `localStorage`（设 LRU 上限如最近 200 个会话，防止膨胀）。
  2. 离开时若原本就在最底部（`wasAtBottom = true`），切回时保持底部，不干扰正在流式输出的新消息。
  3. 离开时停在历史中间某处，切回后等待聊天列表 DOM 渲染稳定（处理异步加载/高度增长）再恢复一次，尽量用消息锚点 + `scrollTop` 双重兜底定位。
  4. 一旦检测到用户手动 `wheel` / `pointerdown` / 键盘翻页，立即中止当次恢复，绝不与用户抢滚动条。
  5. 独立开关可放在设置页外观区（默认开启），并支持零耦合删改。
- **规划归属文件**：建议新建独立模块 `src/renderer/scroll-memory.js`（由 `scripts/build-renderer.js` 合入渲染包，并在 `src/renderer/main.js` 仅做极薄初始化与路由变更通知），配套独立单元测试 `meter-scroll-memory.test.js`。
- **独立性**：纯前端独立模块，零二进制改动、不影响计价/采集/热力图及其他任何项目。

---

## 三、已永久移除项（勿误恢复）

- **客户端界面中文汉化补丁**（原 `i18n/zh-CN.json`、`i18n/i18n-runtime.js`、`#client-brand-lang-card`、`#chk-rec-lang`、`setup-windows.ps1 -ZhCN`）：Antigravity 官方已原生支持中文，已永久移除，避免与官方界面冲突。

---

## 四、给新对话下任务的快捷模板

以后新开对话改某一项时，直接说类似下面这样即可：
> 「参考 `FEATURES_CATALOG.md` 里的 **项目 5（Token 热力图）**，帮我把……改一下，改完构建、跑对应测试并热加载安装到本机。」
