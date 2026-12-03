#!/usr/bin/env bash
# tools/install-hooks.sh —— 安装 / 卸载 / 查看 git 钩子
#
# 用法：
#   bash tools/install-hooks.sh            # 安装（git config core.hooksPath .githooks）
#   bash tools/install-hooks.sh --status   # 看当前是否生效
#   bash tools/install-hooks.sh --uninstall
#
# 为什么用 core.hooksPath 而不是往 .git/hooks 复制：
#   钩子跟仓库一起走版本管理，换机器 clone 后一条命令就恢复；不会出现「.git/hooks 里
#   是旧版本、仓库里是新版本」的漂移。
#
# 离线：只改本地 git 配置，不联网。
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || { echo "无法进入仓库根：$ROOT" >&2; exit 2; }

HOOKS_DIR=".githooks"
HOOKS="commit-msg pre-commit pre-push"

usage() {
  sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'
}

status() {
  local configured
  configured="$(git config --get core.hooksPath 2>/dev/null || true)"
  echo "仓库：$ROOT"
  echo "core.hooksPath：${configured:-（未设置，钩子未安装）}"
  local ok=0
  for h in $HOOKS; do
    if [ -f "$HOOKS_DIR/$h" ]; then
      if [ -x "$HOOKS_DIR/$h" ]; then
        echo "  ✓ $HOOKS_DIR/${h}（可执行）"
      else
        echo "  ✗ $HOOKS_DIR/${h}（缺执行位：chmod +x）"
        ok=1
      fi
    else
      echo "  ✗ $HOOKS_DIR/$h 不存在"
      ok=1
    fi
  done
  [ "$configured" = "$HOOKS_DIR" ] || ok=1
  return $ok
}

case "${1:-}" in
  ""|--install)
    if ! git rev-parse --git-dir >/dev/null 2>&1; then
      echo "✗ 当前目录不是 git 仓库：$ROOT" >&2
      exit 1
    fi
    if ! command -v node >/dev/null 2>&1; then
      echo "✗ 找不到 node（钩子里的检查器要用 node）" >&2
      exit 1
    fi
    for h in $HOOKS; do
      if [ ! -f "$HOOKS_DIR/$h" ]; then
        echo "✗ 缺少钩子文件：$HOOKS_DIR/$h" >&2
        exit 1
      fi
      chmod +x "$HOOKS_DIR/$h"
    done
    git config core.hooksPath "$HOOKS_DIR"
    echo "✓ 已安装：core.hooksPath=$HOOKS_DIR"
    echo "  钩子：$HOOKS"
    echo "  自检：bash tools/install-hooks.sh --status"
    echo "  绕过：git commit --no-verify（须在提交信息里写 DoD waivers 说明原因）"
    ;;
  --uninstall)
    git config --unset core.hooksPath 2>/dev/null || true
    echo "✓ 已卸载：core.hooksPath 已取消（钩子文件保留在 $HOOKS_DIR/）"
    ;;
  --status)
    if status; then
      echo "结论：钩子已生效"
      exit 0
    else
      echo "结论：钩子未生效（运行 bash tools/install-hooks.sh）"
      exit 1
    fi
    ;;
  -h|--help)
    usage
    ;;
  *)
    echo "未知参数：$1（可用：--install 默认 / --status / --uninstall / --help）" >&2
    exit 2
    ;;
esac
