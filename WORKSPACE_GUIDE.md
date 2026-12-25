# 工作区使用与多对话协作指南

工作区路径：`D:\antigravity-context-viewer`  
远程仓库：`https://github.com/qianxuxuxu/antigravity-context-viewer`（`origin`）  
上游参考：`https://github.com/elviscjn-cjn/antigravity-context-viewer`（`upstream`）

## 快速索引

- **全部 19 个独立功能项目与归属文件清单（含待开发项目 19）**：请看 **[FEATURES_CATALOG.md](./FEATURES_CATALOG.md)**
- **Agent 开发与构建护栏**：请看 **[AGENTS.md](./AGENTS.md)**

## 多对话分工使用建议

1. 在 Antigravity 左侧「项目列表」中添加并打开 `D:\antigravity-context-viewer`。
2. 每次针对某一项改动时，新开对话并直接指明 `FEATURES_CATALOG.md` 里的项目编号（例如「改项目 4 单会话路由顾问」或「改项目 11 有损压缩恢复」）。
3. 只要两个项目归属文件不重叠，即可放心地在不同对话间独立推进；若两个任务都要改 `src/renderer/main.js` 或构建 `meter-renderer.js`，建议前一个对话提交 Git commit 后再开始下一个，避免覆盖彼此的构建产物。
