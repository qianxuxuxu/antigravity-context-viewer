# 工作区结构与多对话分工指南

工作区路径：`D:\antigravity-context-viewer`  
远程仓库：`https://github.com/qianxuxuxu/antigravity-context-viewer`（`origin`）  
上游参考：`https://github.com/elviscjn-cjn/antigravity-context-viewer`（`upstream`）

## 已定制的核心能力清单（后续对话请勿误删）

1. **纯净上下文与 Token 监控模式**
   - 已移除客户端界面汉化补丁、免 TUN 代理、内核增强/提示词档位、有损压缩 Hook 与上下文解锁。
   - 侧边悬浮球仅保留核心入口，额度颜色阈值为：`>=50%` 绿、`<50%` 橙、`<20%` 红。
2. **真实模型混合计价 & 子代理汇总**
   - 默认 `hybrid` 混合计价，多账号账单自动合一。
   - 当前会话费用与每轮底部微标同时计入去重后的子代理（如 DeepCoder 等）消耗，避免回退低价 Flash 估算。
3. **新模型与未来模型自动适配**
   - 内置支持 `Gemini Helium`（`M556-M559`、`$1.50/$7.50/$0.075`、`shared_gemini_main`）。
   - `meter-collector.js` 自动持久化宿主新下发的 `MODEL_PLACEHOLDER_Mxxx` 与 `noticeText` 到 `dynamic_model_aliases.json`。
   - 每日自动从 `models.dev` + `LiteLLM` 同步价格；在线价目尚未收录首发模型时，自动按血缘链与同档规则（`He ↔ Hydrogen`、`Neon ↔ Argon`、`Carbon`）匹配兜底。
   - 路由顾问与周期省钱建议会自动顺着继任链滚到最新一代模型（当前轻量档 `Helium`、主力档 `Neon`、重型档 `Carbon`）。
4. **一键部署脚本（分享给同学用）**
   - `setup-windows.ps1` / `setup-mac.sh`：自动检测并安装缺失的 Node.js LTS，然后执行 `node cli.js check` + `node cli.js install`。

## 推荐的多对话协作方式

- 在 Antigravity 左侧「项目列表」中添加并选中 `D:\antigravity-context-viewer`。
- 按功能开独立对话，例如：
  - 对话 A：「修改 Token 热力图 / 周期省钱建议样式与指标」（只动 `src/renderer/heatmap.js` + `styles.css`）
  - 对话 B：「调整悬浮球 / 顶栏 / 单会话费用显示」（只动 `src/renderer/main.js` + `template.html`）
  - 对话 C：「新增或校准模型定价与计费逻辑」（只动 `meter-core.js` + `meter-auto-model-match.test.js`）
- 尽量避免两个对话**同时**编辑同一个文件并同时构建 `meter-renderer.js`；每完成一个小功能让对话提交一次 git commit，下一个对话即可无缝基于最新状态继续改。
