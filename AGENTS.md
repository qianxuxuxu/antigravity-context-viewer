# Antigravity Context Viewer — Multi-Conversation Workspace Rules

本仓库是用户定制维护的 Antigravity 上下文与 Token 监控工具箱（GitHub `origin`: `qianxuxuxu/antigravity-context-viewer`）。
所有独立可改的功能项目均已拆条列在 **[FEATURES_CATALOG.md](./FEATURES_CATALOG.md)** 中。

## 1. 保留与移除边界（必须遵守）

- **永久移除项**：Antigravity 官方已支持原生中文，**严禁重新引入客户端界面中文汉化补丁**（原 `i18n/zh-CN.json`、`i18n/i18n-runtime.js`、`#client-brand-lang-card`、`#chk-rec-lang` 及安装脚本 `-ZhCN` 参数）。
- **保留项**：除客户端中文汉化补丁外，核心上下文/Token 监控与计价模块，以及 `rehydrate/`、`unlock/`、免 TUN 代理、提示词规则/中文标题增强、独立 CLI 看板、附件扫描、Next Prompt 等独立模块均已保留（可选增强项默认全部关闭，按需启用）。
- **插件自身看板文案**：保留 `src/renderer/i18n.js` 供插件弹窗/统计面板中文显示，不干预 Antigravity 官方壳层 UI。

## 2. 按独立项目分工（防多对话冲突）

- 新对话接手某项改动前，先查阅 **[FEATURES_CATALOG.md](./FEATURES_CATALOG.md)** 锁定该项目对应的归属文件，**只改本任务涉及的模块**，不顺手修改其他无关项目。
- 详细协作约定见 [WORKSPACE_GUIDE.md](./WORKSPACE_GUIDE.md)。

## 3. 标准开发、构建与验证流程

1. **修改前先检查状态**：运行 `git status --short`，确认没有其他对话留下的未提交改动。
2. **修改 `src/renderer/*` 后必须重新构建**：
   ```powershell
   node scripts/build-renderer.js
   ```
   `meter-renderer.js` 是生成产物，严禁只改 `meter-renderer.js` 而不改 `src/renderer/*`。
3. **运行测试（改动后必跑）**：
   ```powershell
   node --test meter-auto-model-match.test.js meter-core.test.js meter-turn-footer-recovery.test.js
   ```
   （如改动了特定可选模块，加跑对应 `meter-*.test.js`）。
4. **安装并热加载到本机 Antigravity（仅在用户要求生效时执行）**：
   ```powershell
   node cli.js check
   node cli.js install
   ```
   **严禁在 Agent 会话内强杀或重启正在运行的 Antigravity 进程**；如需完全重启，提示用户右键系统托盘退出后重开。
5. **推送 GitHub 约束**：
   - 本机专用的 `launch-agy-silent.vbs` 已写入 `.git/info/exclude`，**严禁**提交包含本机路径或凭据的文件。
   - 推送至 `origin main` 后核对 `git log -1 --oneline` 与 `git status --short`。
