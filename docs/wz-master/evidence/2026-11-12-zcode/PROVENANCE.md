# 证据包｜2026-11-12 ZCode 接管轮次

执行者：ZCode；代码基线：`1db53221525ddf3906babfc7f5291226272b878d`（远端已核）
本目录只放本轮可复跑的机器输出，不放任何真实个人资料。

## release-audit.json

生成命令（仓库根目录）：

```bash
PATH=<提供 python 别名的目录>:$PATH node gateway/release-gate.mjs
```

本机 `python` 别名缺失（macOS xcode stub），用 `#!/bin/sh exec /usr/bin/python3 "$@"` 包装后复跑；
CI 由 `actions/setup-python` 提供 `python`，无需该包装。

结果：

- `status = IN_PROGRESS`，`delivery = PARTIAL`，`release_acceptance = FAIL`
- 非 PASS 项只有三项，且全部为 BLOCKED（非 FAIL）：`two-real-agent-clients`、`production-authorization`、`normalized-start-second-independent-oracle`
- `legacy_summary`：`✓ L2-05 tools/ci.sh 总判定 PASS(7/7)`、`总分：12/12 PASS → 可交付`

SHA-256：`3e912a2d90f2a2815259481283df6b0096c825bcdd8bc504b83434e99f7553db`

## 公开合成成品（tests/fixtures/public-reading）

| 文件 | SHA-256 |
|---|---|
| `戊辰乙卯丙寅癸巳_男.md` | `42617a5c83f8f44dc88c488afb571d62d8ac63ed32b732340f9a731f2cec6ee4` |
| `戊辰乙卯丙寅癸巳_男_brief.md` | `6e2ec4194fabb24981fc872b8caeba8c89ccaf1b39c8d26eeebb566176bcb7fa` |
| `乙亥甲申甲申壬申_女.md` | `e08a21538a4cc609492bab839b4032ee42b50722db4d7f41169afd6c846d18d7` |
| `乙亥甲申甲申壬申_女_brief.md` | `087fb2b8d3eeaab1295973c9328ba07611645dfb4b0eb87829d28be3752950ad` |

两份成品均为虚构生辰（1988-03-12、1995-08-21），不含真实个人资料。

## qiyun-second-analysis.json

生成命令：`node gateway/qiyun-second-analysis.mjs docs/wz-master/evidence/2026-11-12-zcode/qiyun-second-analysis.json`

结果：`DIAGNOSTIC_ONLY_NOT_ACCEPTANCE`，52 例；完全相等 0、1–59 秒 38、1 分钟–1 小时 11、>1 小时 3。
用途：证明后端 `qiyunarr` 是 6 分量，并把秒级未知收窄为「取整/历法口径未定」；**不是验收通过**。

SHA-256：`d19c6eaac425998781c691baf0ad4191c614542f7cc250118a8fd5524ea13f6a`
