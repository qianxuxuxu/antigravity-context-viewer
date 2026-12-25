# Antigravity Context Viewer — Multi-Conversation Workspace Rules

本仓库是用户定制维护的 **纯净版上下文与 Token 消耗监控插件**（GitHub `origin`: `qianxuxuxu/antigravity-context-viewer`）。
**任何新对话在本工作区修改功能前，请先遵守以下边界与流程。**

## 1. 产品范围红线（不可回退）

- **只做上下文与 Token 消耗监控相关功能**：上下文占用、实时速率、Token 统计、按模型明细、API 真实/混合计价、热力图、单会话与周期省钱路由顾问、多账号统一账本、外观停靠。
- **严禁重新引入已移除的宿主侵入补丁**：Antigravity 官方已支持原生中文，**不得**重新引入客户端界面汉化补丁（`i18n/zh-CN.json`、`i18n-runtime.js`）、免 TUN 代理注入、系统提示词精简档位、有损压缩 Hook（`rehydrate/`）或上下文解锁二进制补丁（`unlock/`）。
- **插件自身看板文案**：保留 `src/renderer/i18n.js` 供插件弹窗/统计面板中文显示，不要去修改 Antigravity 官方壳层 UI。

## 2. 按功能划分的模块边界（方便不同对话分工）

详细文件说明见 [WORKSPACE_GUIDE.md](./WORKSPACE_GUIDE.md)。各对话请只修改自己所负责功能的归属文件，避免跨模块误改：

| 功能域 | 主要文件 | 关键测试 |
| --- | --- | --- |
| 模型识别、配额池、定价与未来模型自动匹配 | `meter-core.js` | `meter-auto-model-match.test.js`、`meter-core.test.js` |
| 本地日志采集、每日在线拉价、别名落盘、多账号合一 | `meter-collector.js`、`meter-accounts.js` | `meter-accounts.test.js`、`meter-v089-usage.test.js` |
| 顶栏、悬浮球、当前会话费用、每轮底部微标、单会话路由顾问 | `src/renderer/main.js`、`src/renderer/template.html`、`src/renderer/styles.css` | `meter-turn-footer-recovery.test.js` |
| Token 统计页、日/周/月/年热力图与周期省钱建议 | `src/renderer/heatmap.js`、`src/renderer/template.html` | `meter-core.test.js` |
| 安装注入、CLI 入口与一键安装脚本 | `install.js`、`cli.js`、`setup-windows.ps1`、`setup-mac.sh` | `setup-windows.ps1 -DryRun`、`node cli.js check` |

## 3. 标准开发、构建与验证流程

1. **修改前先检查工作区状态**：运行 `git status --short`，确认没有其他对话留下的未提交改动；若要开发较大独立功能，优先新建分支或在改动前确认无冲突。
2. **修改 `src/renderer/*` 后必须重新构建**：
   ```powershell
   node scripts/build-renderer.js
   ```
   `meter-renderer.js` 是生成产物，严禁只改 `meter-renderer.js` 而不改 `src/renderer/*`（下次构建会被覆盖）。
3. **运行核心测试（改动后必跑）**：
   ```powershell
   node --test meter-auto-model-match.test.js meter-core.test.js meter-turn-footer-recovery.test.js
   ```
4. **安装并热加载到本机 Antigravity（仅在用户要求生效时执行）**：
   ```powershell
   node cli.js check
   node cli.js install
   ```
   **严禁在 Agent 会话内强杀或重启正在运行的 Antigravity 进程**；如需完全重启，提示用户右键系统托盘退出后重开。
5. **推送 GitHub 约束**：
   - 本机专用的 `launch-agy-silent.vbs` 已写入 `.git/info/exclude`，**严禁**提交包含本机路径或凭据的文件。
   - 推送至 `origin main` 后核对 `git log -1 --oneline` 与 `git status --short`。
