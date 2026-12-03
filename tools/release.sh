#!/usr/bin/env bash
# tools/release.sh —— 发布（打 annotated tag），全绿才放行
#
# 流程（任何一步不过就拒绝，非零退出）：
#   1. 版本号格式 X.Y.Z；与 src/index.js 的 ENGINE.version 一致；CHANGELOG 有条目；tag 未被占用
#   2. 工作区干净（--allow-dirty 仅限演练，真实发布会拒绝）
#   3. 提交信息符合约定式提交（tools/check-commits.js）
#   4. DoD 结构与豁免声明合规（tools/check-dod.js）
#   5. 全量门禁 7 组全过（bash tools/ci.sh）——真实发布不许 --skip-ci
#   6. git tag -a vX.Y.Z（默认只演练；加 --publish 才真的打）
#
# 用法：
#   bash tools/release.sh                       # 演练：用项目版本声明跑完 1–5 步，打印将要打的 tag
#   bash tools/release.sh --version 1.0.1       # 指定版本（必须等于 ENGINE.version）
#   bash tools/release.sh --publish             # 真打 tag（全绿 + 干净工作区）
#   bash tools/release.sh --allow-dirty         # 演练时允许工作区不干净（会大声警告）
#   bash tools/release.sh --skip-ci             # 仅演练可用；真实发布会拒绝
#   bash tools/release.sh --help
#
# 不 push：本地打 tag 后由人执行 git push origin vX.Y.Z（不联网、不代替人决定）。
# bash 3.2（macOS 自带）兼容：不用 mapfile / 关联数组。
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT" || { echo "无法进入仓库根：$ROOT" >&2; exit 2; }

VERSION=""
PUBLISH=0
ALLOW_DIRTY=0
SKIP_CI=0

usage() { sed -n '2,24p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; }

die()  { printf '\033[31m✗ 拒绝发布：%s\033[0m\n' "$*" >&2; exit 1; }
step() { printf '\n[%s] %s\n' "$1" "$2"; }
ok()   { printf '  \033[32m✓ %s\033[0m\n' "$1"; }
warn() { printf '  \033[33m⚠ %s\033[0m\n' "$1"; }

while [ $# -gt 0 ]; do
  case "$1" in
    --version)   VERSION="${2:-}"; shift 2 ;;
    --publish)   PUBLISH=1; shift ;;
    --dry-run)   PUBLISH=0; shift ;;
    --allow-dirty) ALLOW_DIRTY=1; shift ;;
    --skip-ci)   SKIP_CI=1; shift ;;
    -h|--help)   usage; exit 0 ;;
    *)           echo "未知参数：$1（--help 看用法）" >&2; exit 2 ;;
  esac
done

if [ "$PUBLISH" -eq 1 ] && [ "$SKIP_CI" -eq 1 ]; then
  die "真实发布不允许 --skip-ci（门禁不过不许打 tag）"
fi

step "1/6" "版本号与版本一致性"
if [ -z "$VERSION" ]; then
  VERSION="$(node tools/check-release.js --print-version 2>/dev/null || true)"
  [ -n "$VERSION" ] || die "读不到项目版本声明（src/index.js 的 ENGINE.version）"
  warn "未指定 --version，取项目版本声明：$VERSION"
fi
case "$VERSION" in
  *[!0-9.]*|.*|*.) die "版本号必须是 X.Y.Z：$VERSION" ;;
esac
if ! printf '%s' "$VERSION" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$'; then
  die "版本号必须是 X.Y.Z：$VERSION"
fi
if ! node tools/check-release.js --expect-version "$VERSION"; then
  die "版本不一致（见上面的 ✗）"
fi
ok "版本 ${VERSION}：版本声明 / CHANGELOG / tag 三项一致"

step "2/6" "工作区干净"
DIRTY="$(git status --porcelain 2>/dev/null || true)"
if [ -n "$DIRTY" ]; then
  if [ "$ALLOW_DIRTY" -eq 1 ]; then
    warn "工作区不干净（--allow-dirty 仅限演练；真实发布会拒绝）"
    printf '%s\n' "$DIRTY" | sed 's/^/      /' | head -15
  else
    printf '%s\n' "$DIRTY" | sed 's/^/      /' | head -15
    die "工作区有未提交改动（先提交，或演练用 --allow-dirty）"
  fi
else
  ok "工作区干净"
fi

step "3/6" "提交信息规范"
if ! node tools/check-commits.js; then
  die "提交信息不符合约定式提交（规范见 docs/git-workflow.md §2）"
fi
ok "提交信息符合约定式提交"

step "4/6" "Definition of Done"
if ! node tools/check-dod.js; then
  die "DoD 不合规（缺类别 / 缺怎么查 / 豁免没写理由）"
fi
ok "DoD 结构与豁免声明合规"

step "5/6" "全量门禁（bash tools/ci.sh）"
if [ "$SKIP_CI" -eq 1 ]; then
  warn "--skip-ci：跳过全量门禁（仅演练；真实发布会拒绝）"
else
  if ! bash tools/ci.sh; then
    die "门禁未过，不许打 tag（见上面的 FAIL）"
  fi
  ok "7 组门禁全过"
fi

step "6/6" "打 tag"
TAG="v$VERSION"
if git rev-parse -q --verify "refs/tags/$TAG" >/dev/null 2>&1; then
  die "tag $TAG 已存在"
fi
BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '(detached)')"
if [ "$BRANCH" != "main" ]; then
  warn "当前分支是 ${BRANCH}（不是 main）；tag 会打在当前 HEAD 上"
fi

if [ "$PUBLISH" -eq 0 ]; then
  echo "  演练结束：将执行"
  echo "      git tag -a $TAG -m \"release: $TAG\""
  echo "  确认无误后：bash tools/release.sh --publish --version $VERSION"
  printf '\033[33m⚠ 本次没有真的打 tag（演练）\033[0m\n'
  exit 0
fi

git tag -a "$TAG" -m "release: $TAG" || die "git tag 失败"
ok "已创建 annotated tag：$TAG"
echo "  下一步（由人执行，脚本不联网）：git push origin $TAG"
exit 0
