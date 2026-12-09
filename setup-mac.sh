#!/usr/bin/env bash
set -euo pipefail

ZH_CN=0
DRY_RUN=0
for arg in "$@"; do
  case "$arg" in
    --zh-cn) ZH_CN=1 ;;
    --dry-run) DRY_RUN=1 ;;
  esac
done

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "[Setup] 未检测到 Node.js，正在尝试自动安装 Node.js LTS..."
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[DryRun] 将通过 brew / 官方安装包安装 Node.js"
  elif command -v brew >/dev/null 2>&1; then
    brew install node
  else
    echo "[Setup] 未检测到 Homebrew，请先前往 https://nodejs.org 安装 Node.js LTS 或安装 Homebrew 后重试。" >&2
    exit 1
  fi
fi

NODE_VER="$(node -v)"
echo "[Setup] Node.js 就绪: ${NODE_VER} ($(command -v node))"

if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DryRun] 跳过实际安装。正式运行将执行 node cli.js check 与 node cli.js install"
  exit 0
fi

node cli.js check || true
node cli.js install
if [ "$ZH_CN" -eq 1 ]; then
  node cli.js enhance --lang zh-CN
fi

echo "[Setup] 安装完成！请完全退出并重新打开 Antigravity 客户端即可生效。"
