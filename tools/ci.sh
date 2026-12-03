#!/usr/bin/env bash
# tools/ci.sh —— 全量检查门禁
#
# 跑七组检查，任何一组失败即退出非零。
#   ① 模块自测（src / bin 下所有 *.test.mjs）
#   ② 离线三查（无网络依赖 / 数据清单一致 / 无时间随机源）
#   ③ 解读成品验收（若 out/reading 下有成品）
#   ④ 数据完整性（判据条数、锚点覆盖、清单一致）
#   ⑤ 隐私（命例数据未被 git 跟踪）
#   ⑥ 规格一致性（spec 里的验收命令；spec 未就绪则跳过并打印原因）
#   ⑦ 版本一致性（版本声明 ↔ CHANGELOG ↔ 发布 tag）
#
# 本地：bash tools/ci.sh
# 也可被 .github/workflows/ci.yml 与 .githooks/pre-push 调用。
#
# 新增检查的规矩（docs/git-workflow.md §4）：
#   写进这里之前，先在 tools/verify-checks.sh 里放一条**能失败的负向用例**；
#   跑不过负向用例的检查等于摆设。
# --release requires all seven groups; development mode may skip absent deliverables
# but must be labelled PARTIAL rather than PASS.
STRICT=0
if [ "${1:-}" = "--release" ]; then STRICT=1; fi
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
FAIL=0
SKIP=0
SEP="────────────────────────────────────────────────────────────────────────"
step() { echo; echo "$1"; echo "$SEP"; }
bad()  { FAIL=$((FAIL+1)); printf '  \033[31m✗ %s\033[0m\n' "$1"; }
ok()   { printf '  \033[32m✓ %s\033[0m\n' "$1"; }

# ── ① 模块自测 ────────────────────────────────────────────────────
step "[1/7] 模块自测"
N=0
while IFS= read -r f; do
  N=$((N+1))
  if out=$(node "$f" 2>&1); then
    ok "$(basename "$f")"
  else
    bad "$(basename "$f")"
    printf '%s\n' "$out" | tail -6 | sed 's/^/      /'
  fi
done < <(find src bin tools -name '*.test.mjs' | sort)
# tools/ 下是「检查脚本自己的自测」（如 verify-interpretation.test.mjs）；
# 它们不测引擎，但同样必须能失败——所以并入第 1 组一起跑。
echo "  共 $N 个模块"

# ── ② 离线三查 ────────────────────────────────────────────────────
step "[2/7] 离线三查"
if out=$(node tools/verify-offline.js 2>&1); then
  printf '%s\n' "$out" | grep -E 'PASS|PASS|结论' | sed 's/^/  /'
  ok "网络 / 清单 / 确定性 全过"
else
  bad "离线三查未过"
  printf '%s\n' "$out" | tail -12 | sed 's/^/      /'
fi

# ── ③ 解读成品验收 ────────────────────────────────────────────────
step "[3/7] 解读成品验收"
# HB-24：「无成品」与「成品全过」不许是同一个绿灯。三态判定见 tools/check-reading-dir.js：
#   0 有成品 → 跑验收；1 明确失败（有包无成品 / 声明了应当有成品）；2 跳过且计入 SKIP。
node tools/check-reading-dir.js out/reading out/briefs; rd_rc=$?
if [ "$rd_rc" -eq 0 ]; then
  if out=$(node tools/verify-interpretation.js out/reading/*.md --briefs out/briefs 2>&1); then
    printf '%s\n' "$out" | grep -E '^\s*\[|结论' | sed 's/^/  /'
    ok "所有成品通过七项检查（含行级引用）"
  else
    bad "成品验收未过"
    printf '%s\n' "$out" | grep -E 'FAIL|无归属|结论' | head -20 | sed 's/^/      /'
  fi

# 成品 HTML 若已生成，直接扫内部编号：成品不显示出处（宪法 §7 / spec 005 S5-03）。
# 验收脚本查的是 .md 源稿；这条查的是**真正给用户看的 HTML**，防止清洗漏网（审计 H1）。
if compgen -G "out/reading/*.html" > /dev/null; then
  htmlleak=$(grep -l -E '(ZQ|JP)-[A-Z0-9]+' out/reading/*.html 2>/dev/null || true)
  htmlbasis=$(grep -l '【本报告依据】' out/reading/*.html 2>/dev/null || true)
  if [ -n "$htmlleak$htmlbasis" ]; then
    bad "成品 HTML 里出现内部判据编号或依据段标题"
    printf '%s\n' $htmlleak $htmlbasis | sed 's/^/      /'
  else
    ok "成品 HTML 无判据编号 / 依据段残留"
  fi
fi
elif [ "$rd_rc" -eq 2 ]; then
  # 私人成品不入库（隐私），干净检出上 out/reading 必为空。此时本组不跳过：
  # 下面固定的公开合成成品会真实执行七项，本组是否通过由那一步决定。
  printf '  \033[33m~ out/reading 无私人成品（不入库）：本组改由公开合成成品执行\033[0m\n'
else
  bad "成品目录状态不对（见上）"
fi

# 随仓库版本化的公开合成成品：两份不同命盘，任何环境都必须真实跑一遍七项。
# 它不替代上面的私人成品检查（有成品时两份都验），而是让 CI 在 out/reading 为空时
# 也不会把「没有成品」当成绿灯（旧 L2-05 在干净检出上一直 FAIL 的根因）。合成盘只含
# 虚构生辰，不含任何真实个人资料。
PUB_READING="tests/fixtures/public-reading"
pub_files=()
if [ -d "$PUB_READING" ]; then
  for f in "$PUB_READING"/*.md; do
    [ -e "$f" ] || continue
    case "$f" in *_brief.md|*_compact.md) ;; *) pub_files+=("$f") ;; esac
  done
fi
if [ "${#pub_files[@]}" -lt 2 ]; then
  bad "公开合成成品不足两份（$PUB_READING）：跨报告雷同检查无法执行"
else
  if out=$(node tools/verify-interpretation.js "${pub_files[@]}" --briefs "$PUB_READING" 2>&1); then
    printf '%s\n' "$out" | grep -E '^\s*\[|结论' | sed 's/^/  /'
    ok "公开合成成品 ${#pub_files[@]} 份通过七项检查（含跨报告雷同）"
  else
    bad "公开合成成品验收未过"
    printf '%s\n' "$out" | grep -E 'FAIL|无归属|不成立|结论' | head -20 | sed 's/^/      /'
  fi
fi

# ── ④ 数据完整性 ──────────────────────────────────────────────────
step "[4/7] 数据完整性"
node - <<'JS'
import fs from 'node:fs';
const f='data/rules/09-朱鹊桥-解释判据.json';
const d=JSON.parse(fs.readFileSync(f,'utf8'));
const recs=d.records||[];
const noAnchor=recs.filter(r=>!r.anchor||r.anchor.pdf_page==null).length;
const noQuote=recs.filter(r=>!r.quote||!String(r.quote).trim()).length;
const bad=noAnchor+noQuote;
console.log(`  判据 ${recs.length} 条 | 缺锚点 ${noAnchor} | 缺原文 ${noQuote}`);
if (bad>0) { console.log('  ✗ 数据完整性未过'); process.exit(1); }
console.log('  ✓ 锚点与原文齐备');
JS
[ $? -ne 0 ] && bad "数据完整性未过"

# ── 隐私检查：命例数据不许入库 ──────────────────────────────────
step "[5/7] 隐私"
LEAK=$(git ls-files 2>/dev/null | grep -E '^out/(briefs|reading)/' | head -5)
if [ -n "$LEAK" ]; then
  bad "命例数据文件被 git 跟踪："
  printf '%s\n' "$LEAK" | sed 's/^/      /'
  echo "      修复：git rm -r --cached out/briefs out/reading"
else
  ok "out/briefs 与 out/reading 均未被跟踪"
fi

# ── 规格一致性：spec 里的验收命令必须能落地 ─────────────────────
step "[6/7] 规格一致性"
out=$(node tools/check-specs.js 2>&1); rc=$?
printf '%s\n' "$out" | sed 's/^/  /'
if [ "$rc" -eq 0 ]; then
  ok "spec 里的验收命令可落地（可判定退出码的命令已执行，其余已静态核对）"
elif [ "$rc" -eq 2 ]; then
  SKIP=$((SKIP+1))
  printf '  \033[33m~ 跳过：spec 层未就绪（不是 PASS；就绪后本组自动生效）\033[0m\n'
else
  bad "规格一致性未过"
fi

# ── 版本一致性：版本声明 ↔ CHANGELOG ↔ 发布 tag ─────────────────
step "[7/7] 版本一致性"
out=$(node tools/check-release.js 2>&1); rc=$?
printf '%s\n' "$out" | sed 's/^/  /'
if [ "$rc" -eq 0 ]; then
  ok "版本声明有 CHANGELOG 条目，发布 tag 无冲突"
elif [ "$rc" -eq 2 ]; then
  SKIP=$((SKIP+1))
  printf '  \033[33m~ 跳过：版本声明或 CHANGELOG 缺失（不是 PASS）\033[0m\n'
else
  bad "版本一致性未过"
fi

# ── 结论 ──────────────────────────────────────────────────────────
echo; echo "$SEP"
if [ "$FAIL" -eq 0 ]; then
  if [ "$SKIP" -eq 0 ]; then
    printf '\033[32m结论：PASS（7/7 组全过）\033[0m\n\n'
  else
    printf '\033[33m结论：PARTIAL（%d/7 组通过，%d 组跳过；不能视为发布通过）\033[0m\n\n' "$((7-SKIP))" "$SKIP"
    if [ "$STRICT" -eq 1 ]; then exit 1; fi
  fi
  exit 0
else
  printf '\033[31m结论：FAIL（%d 项未过）\033[0m\n\n' "$FAIL"
  exit 1
fi
