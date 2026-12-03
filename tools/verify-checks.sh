#!/usr/bin/env bash
# tools/verify-checks.sh —— 检查层自检：证明每条新检查**真的会失败**
#
# 为什么要有这个文件：
#   一条检查如果从来没失败过，就不知道它是不是摆设。
#   这里为每条检查造一个坏样本，断言它非零退出；再给一个好样本，断言它通过。
#   全部在临时目录里做：不碰仓库、不改 git 历史、不联网。
#
# 用法：bash tools/verify-checks.sh
# 退出码：0 = 所有负向/正向用例都符合预期；1 = 有检查没拦住或误伤
#
# 覆盖：
#   A. 提交信息（check-commits + commit-msg 钩子端到端）
#   B. 版本一致性（check-release：版本不一致 / 无 CHANGELOG / tag 命名）
#   C. 规格一致性（check-specs：可落地 / 入口不存在 / spec 未就绪）
#   D. DoD（check-dod：结构 / 豁免理由）
#   E. 暂存区（check-staged + pre-commit 钩子端到端）
#   F. 发布拒绝（release.sh：版本不一致必须拒绝）
#   G. 成品目录三态（ci 第 3 组：无成品 / 有包无成品 / 有成品）
#
# bash 3.2（macOS 自带）兼容。
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT" || { echo "无法进入仓库根：$ROOT" >&2; exit 2; }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/bazi-verify-checks.XXXXXX")" || { echo "无法创建临时目录" >&2; exit 2; }
trap 'rm -rf "$TMP"' EXIT

PASS=0
FAIL=0
SEP="────────────────────────────────────────────────────────────────────────"

group() { echo; echo "$1"; echo "$SEP"; }
ok()    { PASS=$((PASS+1)); printf '  \033[32m✓\033[0m %s\n' "$1"; }
no()    { FAIL=$((FAIL+1)); printf '  \033[31m✗\033[0m %s\n' "$1"; }

# expect_exit <名称> <期望退出码> <命令...>
expect_exit() {
  local name="$1" want="$2"
  shift 2
  local out rc
  out=$("$@" 2>&1); rc=$?
  if [ "$rc" -eq "$want" ]; then
    ok "${name}（退出码 ${rc}，符合预期）"
  else
    no "${name}：期望退出码 ${want}，实际 ${rc}"
    printf '%s\n' "$out" | tail -6 | sed 's/^/      /'
  fi
}

# expect_out <名称> <子串> <命令...>：断言命令通过且输出含子串
expect_out() {
  local name="$1" needle="$2"
  shift 2
  local out rc
  out=$("$@" 2>&1); rc=$?
  if [ "$rc" -ne 0 ]; then
    no "${name}：期望通过，实际退出码 $rc"
    printf '%s\n' "$out" | tail -6 | sed 's/^/      /'
  elif ! printf '%s' "$out" | grep -Fq -- "$needle"; then
    no "${name}：输出里没有「$needle」"
    printf '%s\n' "$out" | tail -6 | sed 's/^/      /'
  else
    ok "$name"
  fi
}

gitc() { git -c user.name=verify -c user.email=verify@example.com -c commit.gpgsign=false -c core.hooksPath="$ROOT/.githooks" "$@"; }

# ── A. 提交信息 ────────────────────────────────────────────────────
group "A. 提交信息（约定式提交 + commit-msg 钩子）"

expect_exit "空话提交信息被拦" 1 node tools/check-commits.js --message "update stuff"
expect_exit "结尾句号被拦" 1 node tools/check-commits.js --message "feat: 加功能。"
expect_exit "未知 type 被拦" 1 node tools/check-commits.js --message "feature(cli): 加参数"
expect_exit "超过 72 字符被拦" 1 node tools/check-commits.js --message "fix: xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
expect_exit "合规提交信息通过" 0 node tools/check-commits.js --message "fix(cli): --sex 缺失时报错，不再默认男命"

mkdir -p "$TMP/hookrepo"
git -C "$TMP/hookrepo" init -q
expect_exit "commit-msg 钩子真的拦下坏提交信息" 1 \
  gitc -C "$TMP/hookrepo" commit --allow-empty -m "改了点东西"
expect_exit "commit-msg 钩子放行合规提交信息" 0 \
  gitc -C "$TMP/hookrepo" commit --allow-empty -m "chore: 验证提交钩子"

# ── B. 版本一致性 ──────────────────────────────────────────────────
group "B. 版本一致性（check-release）"

mkdir -p "$TMP/rel-ok/src" "$TMP/rel-ok/docs"
cat > "$TMP/rel-ok/src/index.js" <<'EOF'
export const ENGINE = Object.freeze({ name: 'x', version: '1.0.0' });
EOF
printf '## 1.0.0 — 测试条目\n\n内容\n' > "$TMP/rel-ok/docs/CHANGELOG.md"
expect_exit "版本声明有 CHANGELOG 条目 → 通过" 0 node tools/check-release.js --root "$TMP/rel-ok"
expect_exit "期望版本与声明不一致 → 拒绝" 1 node tools/check-release.js --root "$TMP/rel-ok" --expect-version 1.0.1

mkdir -p "$TMP/rel-nolog/docs"
mkdir -p "$TMP/rel-nolog/src"
cp "$TMP/rel-ok/src/index.js" "$TMP/rel-nolog/src/index.js"
printf '## 0.9.0 — 旧条目\n' > "$TMP/rel-nolog/docs/CHANGELOG.md"
expect_exit "版本声明在 CHANGELOG 里没有条目 → 拒绝" 1 node tools/check-release.js --root "$TMP/rel-nolog"

mkdir -p "$TMP/rel-skip/src"
cp "$TMP/rel-ok/src/index.js" "$TMP/rel-skip/src/index.js"
expect_exit "没有 CHANGELOG → 跳过（退出码 2，不是假装通过）" 2 node tools/check-release.js --root "$TMP/rel-skip"

mkdir -p "$TMP/rel-tag/src" "$TMP/rel-tag/docs"
cp "$TMP/rel-ok/src/index.js" "$TMP/rel-tag/src/index.js"
printf '## 1.0.0 — 测试条目\n' > "$TMP/rel-tag/docs/CHANGELOG.md"
git -C "$TMP/rel-tag" init -q 2>/dev/null
git -C "$TMP/rel-tag" -c user.name=verify -c user.email=verify@example.com -c commit.gpgsign=false commit --allow-empty -q -m init 2>/dev/null
git -C "$TMP/rel-tag" tag v1.0 2>/dev/null
expect_exit "不合规 tag 命名（v1.0）→ 拒绝" 1 node tools/check-release.js --root "$TMP/rel-tag"

# ── C. 规格一致性 ──────────────────────────────────────────────────
group "C. 规格一致性（check-specs）"

mkdir -p "$TMP/spec-ok/specs" "$TMP/spec-ok/bin"
printf 'console.log("ok");\n' > "$TMP/spec-ok/bin/bazi.js"
cat > "$TMP/spec-ok/specs/spec.md" <<'EOF'
# Spec 测试

1. **S1-01** — Given 任意输入，When `node bin/bazi.js --date "1990-01-01 00:00" --sex male`，
   Then 退出码 0。
EOF
expect_exit "spec 里的命令可落地并跑通 → 通过" 0 node tools/check-specs.js --root "$TMP/spec-ok"

mkdir -p "$TMP/spec-exit/specs" "$TMP/spec-exit/bin"
printf 'process.exit(1);\n' > "$TMP/spec-exit/bin/boom.js"
cat > "$TMP/spec-exit/specs/spec.md" <<'EOF'
# Spec 测试

1. **S1-01** — Given 任意输入，When `node bin/boom.js`，Then 退出码 0。
EOF
expect_exit "spec 命令实际跑出非预期退出码 → 拒绝" 1 node tools/check-specs.js --root "$TMP/spec-exit"

mkdir -p "$TMP/spec-bad/specs" "$TMP/spec-bad/bin"
cp "$TMP/spec-ok/bin/bazi.js" "$TMP/spec-bad/bin/bazi.js"
cat > "$TMP/spec-bad/specs/spec.md" <<'EOF'
# Spec 测试

1. **S1-01** — Given 任意输入，When `node bin/missing.js --sex male`，Then 退出码 0。
EOF
expect_exit "spec 命令指向不存在的入口 → 拒绝" 1 node tools/check-specs.js --root "$TMP/spec-bad"

mkdir -p "$TMP/spec-none"
expect_exit "spec 层未就绪 → 跳过（退出码 2，并打印原因）" 2 node tools/check-specs.js --root "$TMP/spec-none"

# ── D. DoD ─────────────────────────────────────────────────────────
group "D. Definition of Done（check-dod）"

expect_exit "仓库里的 docs/DoD.md 结构完整 → 通过" 0 node tools/check-dod.js

cat > "$TMP/dod-bad.md" <<'EOF'
# DoD 坏样本

## 1. 功能（Function）
- DOD-F-01 有验证方法
      怎么查：bash tools/ci.sh
- DOD-F-02 没有验证方法

## 2. 测试（Tests）
- DOD-T-01 有验证方法
      怎么查：bash tools/ci.sh
EOF
expect_exit "DoD 缺类别 / 缺「怎么查」→ 拒绝" 1 node tools/check-dod.js --file "$TMP/dod-bad.md"

expect_exit "DoD 豁免写成 TODO（空话）→ 拒绝" 1 node tools/check-dod.js \
  --message $'feat: 测试\n\nDoD waivers:\n- TODO'
expect_out "DoD 豁免写明理由 → 通过且大声打印" "声明 DoD 豁免" node tools/check-dod.js \
  --message $'feat: 测试\n\nDoD waivers:\n- DOD-T-02 本次只改文档，无可断言路径，下次补'

# ── E. 暂存区 ──────────────────────────────────────────────────────
group "E. 暂存区（check-staged + pre-commit 钩子）"

mkdir -p "$TMP/stage-bad/out/reading"
git -C "$TMP/stage-bad" init -q
printf '出生信息\n' > "$TMP/stage-bad/out/reading/x.md"
git -C "$TMP/stage-bad" add -f out/reading/x.md
expect_exit "命例数据被暂存 → 拒绝" 1 node tools/check-staged.js --repo "$TMP/stage-bad"

mkdir -p "$TMP/stage-clean/docs"
git -C "$TMP/stage-clean" init -q
printf '普通文档\n' > "$TMP/stage-clean/docs/a.md"
git -C "$TMP/stage-clean" add docs/a.md
expect_exit "正常文件被暂存 → 通过" 0 node tools/check-staged.js --repo "$TMP/stage-clean"

mkdir -p "$TMP/stage-conflict"
git -C "$TMP/stage-conflict" init -q
printf '<<<<<<< HEAD\n冲突\n=======\n冲突\n>>>>>>> other\n' > "$TMP/stage-conflict/x.md"
git -C "$TMP/stage-conflict" add x.md
expect_exit "冲突标记被暂存 → 拒绝" 1 node tools/check-staged.js --repo "$TMP/stage-conflict"

mkdir -p "$TMP/stage-hook/out/reading"
git -C "$TMP/stage-hook" init -q
printf '出生信息\n' > "$TMP/stage-hook/out/reading/x.md"
git -C "$TMP/stage-hook" add -f out/reading/x.md
expect_exit "pre-commit 钩子真的拦下命例数据提交" 1 \
  gitc -C "$TMP/stage-hook" commit -m "chore: 测试钩子"

# ── F. 发布拒绝 ────────────────────────────────────────────────────
group "F. 发布拒绝（release.sh）"

expect_exit "release.sh 版本不一致 → 拒绝（退出码 1）" 1 \
  bash tools/release.sh --allow-dirty --skip-ci --version 9.9.9

# ── G. 成品目录三态（HB-24）────────────────────────────────────────
# 「从没写过成品」与「成品全过」不许是同一个绿灯。
group "G. 成品目录判定（check-reading-dir）"

mkdir -p "$TMP/rd-empty/reading" "$TMP/rd-empty/briefs"
expect_exit "无成品 → 跳过（退出码 2，不计 PASS）" 2 \
  node tools/check-reading-dir.js "$TMP/rd-empty/reading" "$TMP/rd-empty/briefs"

mkdir -p "$TMP/rd-noreading/reading" "$TMP/rd-noreading/briefs"
printf '# 包\n' > "$TMP/rd-noreading/briefs/p.md"
expect_exit "有解读包却无成品 → 失败" 1 \
  node tools/check-reading-dir.js "$TMP/rd-noreading/reading" "$TMP/rd-noreading/briefs"

mkdir -p "$TMP/rd-ok/reading" "$TMP/rd-ok/briefs"
printf '# 成品\n' > "$TMP/rd-ok/reading/a.md"
expect_exit "有成品 → 进入逐项验收" 0 \
  node tools/check-reading-dir.js "$TMP/rd-ok/reading" "$TMP/rd-ok/briefs"

mkdir -p "$TMP/rd-expect/reading" "$TMP/rd-expect/briefs"
expect_exit "声明应当有成品但目录空 → 失败" 1 \
  env BAZI_EXPECT_READING=1 node tools/check-reading-dir.js "$TMP/rd-expect/reading" "$TMP/rd-expect/briefs"

# ── 结论 ───────────────────────────────────────────────────────────
echo; echo "$SEP"
if [ "$FAIL" -eq 0 ]; then
  printf '\033[32m结论：PASS（%d 条用例全过；每条检查都证明过自己会失败）\033[0m\n\n' "$PASS"
  exit 0
else
  printf '\033[31m结论：FAIL（%d 条用例不符合预期，%d 条通过）\033[0m\n\n' "$FAIL" "$PASS"
  exit 1
fi
