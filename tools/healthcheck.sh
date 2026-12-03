#!/usr/bin/env bash
# tools/healthcheck.sh —— 运行与恢复层健康自检（人工安全网）
#
# 回答一个问题：现在这套工具还能正常用吗？
#
# 定位：**不属于 CI 门禁**。CI 拦的是「这次改动有没有破坏东西」；
#       healthcheck 答的是「三个月后这台机器上它还好不好用」。
#       不联网、不写仓库、不改数据，全部在临时目录里做，随时可跑。
#
# 覆盖六组，共 18 项检查：
#   ① 运行环境（3）  ② 仓库完整性（4）  ③ 数据完整性（3）
#   ④ 代码自测（3）  ⑤ 端到端冒烟（3）  ⑥ 备份与恢复（2）
#
# 用法：
#   bash tools/healthcheck.sh            # 全量，约 10 秒
#   bash tools/healthcheck.sh --quick    # 跳过模块自测，约 2 秒
#
# 退出码：0 = 健康；1 = 有问题；2 = 用法错误
#
# 失败时去哪看：docs/runbooks/troubleshooting.md（症状→判断→命令）
# 回滚与恢复：  docs/runbooks/rollback.md、docs/runbooks/restore.md
#
# 注意：本脚本用 macOS 自带 bash 3.2 编写，勿使用 bash 4 特性（mapfile/关联数组）。
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT" || { echo "无法进入仓库根：$ROOT" >&2; exit 2; }

MODE="full"
case "${1:-}" in
  "")        MODE="full" ;;
  --quick)   MODE="quick" ;;
  -h|--help)
    sed -n '2,25p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
    exit 0 ;;
  *) echo "未知参数：$1（可用：--quick / --help）" >&2; exit 2 ;;
esac

TMP="$(mktemp -d "${TMPDIR:-/tmp}/bazi-healthcheck.XXXXXX")" || { echo "无法创建临时目录" >&2; exit 2; }
trap 'rm -rf "$TMP"' EXIT

SEP="────────────────────────────────────────────────────────────────────────"
PASS=0; FAIL=0; WARN=0; SKIP=0
step() { echo; printf '\033[1m%s\033[0m\n' "$1"; echo "$SEP"; }
ok()   { PASS=$((PASS+1)); printf '  \033[32m✓\033[0m %s\n' "$1"; }
bad()  { FAIL=$((FAIL+1)); printf '  \033[31m✗\033[0m %s\n' "$1"; }
warn() { WARN=$((WARN+1)); printf '  \033[33m!\033[0m %s\n' "$1"; }
skip() { SKIP=$((SKIP+1)); printf '  \033[90m-\033[0m %s（--quick 跳过）\n' "$1"; }
note() { printf '      %s\n' "$1"; }
tail_note() { printf '%s\n' "$1" | tail -6 | sed 's/^/      /'; }

summary() {
  echo; echo "$SEP"
  if [ "$FAIL" -eq 0 ]; then
    printf '\033[32m结论：健康\033[0m（%d 项通过 / %d 项警告 / %d 项跳过）\n' "$PASS" "$WARN" "$SKIP"
    echo "  排障手册：docs/runbooks/troubleshooting.md"
    exit 0
  else
    printf '\033[31m结论：不健康\033[0m（%d 项失败 / %d 项通过 / %d 项警告 / %d 项跳过）\n' "$FAIL" "$PASS" "$WARN" "$SKIP"
    echo "  按 docs/runbooks/troubleshooting.md 逐条排查；"
    echo "  代码/数据被改坏需回退：docs/runbooks/rollback.md；从备份恢复：docs/runbooks/restore.md"
    exit 1
  fi
}

echo "bazi-offline 健康自检  root=$ROOT  mode=$MODE"
echo "node / git / 数据 / 冒烟 / 备份恢复 —— 不联网，全部本地"
echo "$SEP"

# ────────────────────────────────────────────────────────────────
step "[1/6] 运行环境"

NODE_BIN="$(command -v node 2>/dev/null || true)"
if [ -z "$NODE_BIN" ]; then
  bad "找不到 node（PATH 里没有）"
  note "装 Node.js 20+ 后重开终端；无包管理器依赖，装完即可跑。"
  summary
fi
NODE_VER="$(node --version 2>/dev/null || echo '?')"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
if [ "$NODE_MAJOR" -ge 18 ] 2>/dev/null; then
  ok "node ${NODE_VER}（${NODE_BIN}）"
else
  bad "node 版本过低：${NODE_VER}（需要 ≥ 18，验收环境为 v26）"
  summary
fi

GIT_BIN="$(command -v git 2>/dev/null || true)"
if [ -n "$GIT_BIN" ]; then
  ok "git $(git --version | awk '{print $3}')（${GIT_BIN}）"
else
  bad "找不到 git"
  note "备份/恢复/回滚都依赖 git；装好后重跑本脚本。"
  summary
fi

if [ -d "$ROOT/.git" ] && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
  ok "仓库可读：$BRANCH @ $(git rev-parse --short HEAD)"
else
  bad "当前目录不是完整的 git 仓库（缺 .git）"
  note "从 bundle 恢复：docs/runbooks/restore.md"
  summary
fi

# ────────────────────────────────────────────────────────────────
step "[2/6] 仓库完整性"

FSCK_OUT="$(git fsck --no-progress 2>&1)"; FSCK_RC=$?
if [ "$FSCK_RC" -eq 0 ]; then
  if printf '%s' "$FSCK_OUT" | grep -qE 'dangling|unreachable'; then
    ok "git fsck 无错误（有悬空对象：历史重写残留，属正常，见 rollback.md）"
  else
    ok "git fsck 无错误"
  fi
else
  bad "git fsck 报错（对象库可能损坏）"
  tail_note "$FSCK_OUT"
  note "先从 bundle 克隆验证备份可用：docs/runbooks/restore.md"
fi

CONFLICT_OUT="$(git grep -nI -E '^(<{7}|={7}|>{7})( |$)' 2>&1)"; CONFLICT_RC=$?
if [ "$CONFLICT_RC" -eq 1 ]; then
  ok "已跟踪文件无冲突标记（<<<<<<< / ======= / >>>>>>>）"
elif [ "$CONFLICT_RC" -eq 0 ]; then
  bad "发现未解决的合并冲突标记"
  printf '%s\n' "$CONFLICT_OUT" | head -5 | sed 's/^/      /'
else
  warn "冲突标记检查未能执行（git grep 返回 ${CONFLICT_RC}）"
fi

PRIV_OUT="$(git ls-files | grep -E '^out/(briefs|reading)/' || true)"
if [ -z "$PRIV_OUT" ]; then
  ok "命例数据未被跟踪（out/briefs、out/reading 均不在 git 里）"
else
  bad "命例数据被 git 跟踪（隐私红线）："
  printf '%s\n' "$PRIV_OUT" | head -5 | sed 's/^/      /'
  note "修复：git rm -r --cached out/briefs out/reading  → 见 troubleshooting.md「命例文件被提交」"
fi

DIRTY="$(git status --porcelain 2>/dev/null || true)"
if [ -z "$DIRTY" ]; then
  ok "工作树干净"
else
  DIRTY_N="$(printf '%s\n' "$DIRTY" | wc -l | tr -d ' ')"
  warn "工作树有 $DIRTY_N 项未提交改动（只提醒，不计失败）"
  printf '%s\n' "$DIRTY" | head -3 | sed 's/^/      /'
fi

# ────────────────────────────────────────────────────────────────
step "[3/6] 数据完整性"

OFFLINE_OUT="$(node tools/verify-offline.js 2>&1)"; OFFLINE_RC=$?
if [ "$OFFLINE_RC" -eq 0 ]; then
  OFFLINE_PASS="$(printf '%s\n' "$OFFLINE_OUT" | grep -cE '\[[0-9]+/3\].*PASS' || true)"
  ok "离线三查 $OFFLINE_PASS/3 全过（无网络 API / 清单一致 / 无时间与随机源）"
else
  bad "离线三查未过（网络依赖、清单哈希或确定性被破坏）"
  tail_note "$OFFLINE_OUT"
  note "清单不一致且确认改动合法：node tools/verify-offline.js --write"
fi

JSON_OUT="$(node - <<'JS' 2>&1
const fs = require('fs'), path = require('path');
let n = 0; const bad = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.json')) {
      n++;
      try { JSON.parse(fs.readFileSync(p, 'utf8')); }
      catch (err) { bad.push(p + ' → ' + err.message); }
    }
  }
})('data');
if (bad.length) { console.log('BAD ' + bad.join(' | ')); process.exit(1); }
console.log('OK ' + n);
JS
)"
if [ $? -eq 0 ] && printf '%s' "$JSON_OUT" | grep -q '^OK '; then
  ok "data 下 $(printf '%s' "$JSON_OUT" | awk '{print $2}') 个 JSON 全部可解析"
else
  bad "data 下有 JSON 无法解析（数据损坏或截断）"
  printf '%s\n' "$JSON_OUT" | head -5 | sed 's/^/      /'
  note "单个文件恢复：docs/runbooks/restore.md「从 git 历史取回单个文件」"
fi

RULE_OUT="$(node - <<'JS' 2>&1
const fs = require('fs');
const d = JSON.parse(fs.readFileSync('data/rules/09-朱鹊桥-解释判据.json', 'utf8'));
const r = d.records || [];
const missAnchor = r.filter(x => {
  const a = x.anchor || {};
  return !a.source_id || a.pdf_page == null || a.book_page == null
      || a.seq_on_pdf_page == null || !a.quote_sha1;
});
const missQuote = r.filter(x => !x.quote || !String(x.quote).trim());
console.log(`RECORDS ${r.length} ANCHOR_MISSING ${missAnchor.length} QUOTE_MISSING ${missQuote.length}`);
process.exit(r.length >= 900 && missAnchor.length === 0 && missQuote.length === 0 ? 0 : 1);
JS
)"
RULE_RC=$?
RULE_N="$(printf '%s\n' "$RULE_OUT" | sed -n 's/^RECORDS \([0-9]*\).*/\1/p')"
RULE_A="$(printf '%s\n' "$RULE_OUT" | sed -n 's/.*ANCHOR_MISSING \([0-9]*\).*/\1/p')"
RULE_Q="$(printf '%s\n' "$RULE_OUT" | sed -n 's/.*QUOTE_MISSING \([0-9]*\).*/\1/p')"
if [ "$RULE_RC" -eq 0 ]; then
  ok "判据库 $RULE_N 条，五字段锚点与原文齐备"
else
  bad "判据库异常：$RULE_N 条 / 缺锚点 ${RULE_A:-?} / 缺原文 ${RULE_Q:-?}"
  note "常见原因：手工编辑 JSON 截断；用 restore.md 取回上一版。"
fi

# ────────────────────────────────────────────────────────────────
step "[4/6] 代码自测"

TEST_TOTAL=0; TEST_FAILED=0
if [ "$MODE" = "quick" ]; then
  skip "模块自测（$(find src bin tools -name '*.test.mjs' | wc -l | tr -d ' ') 个 *.test.mjs）"
else
  while IFS= read -r f; do
    TEST_TOTAL=$((TEST_TOTAL+1))
    if ! OUT="$(node "$f" 2>&1)"; then
      TEST_FAILED=$((TEST_FAILED+1))
      [ "$TEST_FAILED" -le 3 ] && { printf '      失败：%s\n' "$f"; printf '%s\n' "$OUT" | tail -3 | sed 's/^/        /'; }
    fi
  done < <(find src bin tools -name '*.test.mjs' | sort)
  if [ "$TEST_FAILED" -eq 0 ]; then
    ok "模块自测 $TEST_TOTAL 个全过"
  else
    bad "模块自测 $TEST_FAILED/$TEST_TOTAL 失败"
    note "先单独跑失败文件：node <文件>；再按 troubleshooting.md「模块自测失败」定位。"
  fi
fi

GOLDEN_OUT="$(node tests/run.js --source wz 2>&1)"; GOLDEN_RC=$?
if [ "$GOLDEN_RC" -eq 0 ]; then
  ok "黄金集（wz 口径）$(printf '%s\n' "$GOLDEN_OUT" | grep -oE '[0-9]+/[0-9]+ 用例通过' | tail -1)"
else
  bad "黄金集（wz 口径）未全过"
  tail_note "$GOLDEN_OUT"
  note "注意：默认 lunar-js 口径有 2 例已知 D3 差异，属预期；wz 口径必须全过。"
fi

EDGE_OUT="$(node tests/run.js --file tests/edge.json 2>&1)"; EDGE_RC=$?
if [ "$EDGE_RC" -eq 0 ]; then
  ok "边界集 $(printf '%s\n' "$EDGE_OUT" | grep -oE '[0-9]+/[0-9]+ 用例通过' | tail -1)"
else
  bad "边界集未全过"
  tail_note "$EDGE_OUT"
fi

# ────────────────────────────────────────────────────────────────
step "[5/6] 端到端冒烟"

DATE_ARG="1990-01-01 00:00"
node bin/bazi.js --date "$DATE_ARG" --sex male --out json > "$TMP/a.json" 2>"$TMP/a.err"; JSON_RC=$?
if [ "$JSON_RC" -eq 0 ] && node -e 'try{JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));process.exit(0)}catch(e){process.exit(1)}' "$TMP/a.json" 2>/dev/null; then
  node bin/bazi.js --date "$DATE_ARG" --sex male --out json > "$TMP/b.json" 2>/dev/null
  if cmp -s "$TMP/a.json" "$TMP/b.json"; then
    ok "CLI JSON 冒烟通过，且同输入两次输出逐字节一致"
  else
    bad "CLI 输出不确定（同输入两次不一致）"
    note "查 Date.now / Math.random / 遍历顺序；见 docs/CONTRACT.md 铁律 2。"
  fi
else
  bad "CLI JSON 冒烟失败（排盘链路跑不通）"
  tail_note "$(cat "$TMP/a.err" 2>/dev/null)"
fi

node bin/bazi.js --date "$DATE_ARG" --sex male --out html > "$TMP/a.html" 2>"$TMP/html.err"; HTML_RC=$?
HTML_HITS="$(grep -cE 'https?://|<link|<script|src=|url\(' "$TMP/a.html" 2>/dev/null || true)"
if [ "$HTML_RC" -eq 0 ] && [ "$HTML_HITS" -eq 0 ]; then
  ok "HTML 自包含：$(wc -c < "$TMP/a.html" | tr -d ' ') 字节，外链/脚本命中 0"
else
  bad "HTML 冒烟失败或含外部引用（命中 $HTML_HITS 处）"
  tail_note "$(cat "$TMP/html.err" 2>/dev/null)"
fi

node bin/bazi.js --date "$DATE_ARG" --sex male --caliber zhuqiao --out brief --compact > "$TMP/brief.md" 2>"$TMP/brief.err"; BRIEF_RC=$?
BRIEF_SIZE=0
[ -f "$TMP/brief.md" ] && BRIEF_SIZE="$(wc -c < "$TMP/brief.md" | tr -d ' ')"
if [ "$BRIEF_RC" -eq 0 ] && [ "$BRIEF_SIZE" -gt 10000 ] && grep -q '判据' "$TMP/brief.md"; then
  ok "解读链路冒烟：朱鹊桥口径解读包生成（$BRIEF_SIZE 字节）"
else
  bad "解读包生成失败（--caliber zhuqiao --out brief）"
  tail_note "$(cat "$TMP/brief.err" 2>/dev/null)"
fi

# ────────────────────────────────────────────────────────────────
step "[6/6] 备份与恢复"

BUNDLE="$TMP/health.bundle"
if git bundle create "$BUNDLE" --all >/dev/null 2>"$TMP/bundle.err" && [ -s "$BUNDLE" ]; then
  BUNDLE_VERIFY="$(git bundle verify "$BUNDLE" 2>&1)"
  BUNDLE_SIZE="$(du -h "$BUNDLE" | cut -f1 | tr -d ' ')"
  if printf '%s' "$BUNDLE_VERIFY" | grep -q 'complete history'; then
    ok "git bundle 备份可创建并通过校验（${BUNDLE_SIZE}，完整历史）"
  else
    bad "bundle 已创建但校验未报「complete history」"
    tail_note "$BUNDLE_VERIFY"
  fi
else
  bad "git bundle 备份创建失败"
  tail_note "$(cat "$TMP/bundle.err" 2>/dev/null)"
  note "备份命令与恢复演练：docs/runbooks/backup.md、restore.md"
fi

RULE_PATH='data/rules/09-朱鹊桥-解释判据.json'
EXPECTED_SHA="$(grep -F "  $RULE_PATH" data/manifest.sha256 | awk '{print $1}' | head -1)"
ACTUAL_SHA="$(git show "HEAD:$RULE_PATH" 2>/dev/null | shasum -a 256 | awk '{print $1}')"
if [ -n "$EXPECTED_SHA" ] && [ "$EXPECTED_SHA" = "$ACTUAL_SHA" ]; then
  ok "判据库可从 HEAD 取回，哈希与清单一致"
else
  bad "判据库无法从 HEAD 取回或哈希不符（历史/清单异常）"
  note "清单值：${EXPECTED_SHA:-（清单无此条）}　HEAD 值：${ACTUAL_SHA:-（取不到）}"
  note "处理：docs/runbooks/restore.md「从 git 历史取回单个文件」"
fi

summary
