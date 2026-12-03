# Definition of Done（完成定义）

> 本文件回答一个问题：**这次改动，凭什么算「做完了」？**
> 五类逐项过一遍；任何一项过不了，不许交付。发布时 `tools/release.sh` 会调用
> `node tools/check-dod.js` 核对本文件结构与豁免声明。
>
> ## 豁免规则：静默豁免是坏味道
>
> 确实做不了的项，**必须在 commit message body 里写明**，不许悄悄跳过：
>
> ```
> DoD waivers:
> - DOD-T-02 关键路径断言：本次只改文档，无代码路径可断言，下次改解读层时补
> ```
>
> 每条豁免要写清「哪一项 + 为什么可以不做 + 什么时候补」。
> 门禁会核对：写了 `DoD waivers:` 却没有条目、条目是 `TODO / 无 / 略 / 待补`
> 这类空话、或理由短到看不出所以然 —— 一律 FAIL。
>
> 机器可读格式（解析器只认这个）：
> 五类标题 `## N. 类别`，条目 `- DOD-XX-NN 一句话`，条目下缩进一行 `怎么查：<命令或断言>`。

---

## 1. 功能（Function）

- DOD-F-01 变更范围与动机写进了提交信息 body（改了哪些文件、为什么改）
      怎么查：`git log -1 --format=%B`；格式见 docs/git-workflow.md §2
- DOD-F-02 行为变更能在 specs 里找到对应的 Given/When/Then 验收场景；没有就显式登记为未覆盖
      怎么查：`node tools/check-specs.js`（第 ⑥ 组）；场景编号（如 S1-02）写进提交信息
- DOD-F-03 新增/变更的 CLI 参数、输出字段、口径已同步 docs/CLI.md / docs/DECISIONS.md / README.md
      怎么查：`git diff --stat` 里能看到对应文档；口径变更必须同步 DECISIONS

## 2. 测试（Tests）

- DOD-T-01 新增逻辑有自测，模块自测全过
      怎么查：`bash tools/ci.sh` 第 ① 组（28 个 `*.test.mjs`）
- DOD-T-02 关键路径有断言，不是「只跑不断言」；新增检查必须配一条能失败的负向用例
      怎么查：`bash tools/verify-checks.sh`（每条新增检查都有 should-fail 样本）
- DOD-T-03 成品改动通过七项验收（禁词/溯源/雷同/自证/点名/逐句/行级）
      怎么查：`bash tools/ci.sh` 第 ③ 组

## 3. 文档（Docs）

- DOD-DOC-01 docs/CHANGELOG.md 记录了本次变更（版本/日期/为什么/验收结果）
      怎么查：`bash tools/ci.sh` 第 ⑦ 组
- DOD-DOC-02 口径变更同步 docs/DECISIONS.md；工程决策在 docs/adr/ 留一份 ADR
      怎么查：`ls docs/adr/`；口径看 docs/DECISIONS.md 的编号
- DOD-DOC-03 新增/调整的门禁检查已写进本清单，并在 tools/verify-checks.sh 有负向用例
      怎么查：`bash tools/verify-checks.sh`

## 4. 数据（Data）

- DOD-D-01 离线三查 PASS：无网络依赖、data 清单一致、无系统时间/随机源
      怎么查：`bash tools/ci.sh` 第 ② 组
- DOD-D-02 改了 `data/` 就用 `node tools/verify-offline.js --write` 重算 manifest
      怎么查：`git status --short data/manifest.sha256`
- DOD-D-03 判据锚点与原文齐备（969 条，缺锚点 0 / 缺原文 0）
      怎么查：`bash tools/ci.sh` 第 ④ 组
- DOD-D-04 命例数据（`out/briefs/`、`out/reading/`、`reports/`）没有进 git
      怎么查：`bash tools/ci.sh` 第 ⑤ 组

## 5. 发布（Release）

- DOD-R-01 全量门禁 7 组通过，没有未声明的跳过
      怎么查：`bash tools/ci.sh`
- DOD-R-02 版本声明、CHANGELOG 条目、发布 tag 三者一致
      怎么查：`node tools/check-release.js`
- DOD-R-03 提交信息符合约定式提交（`type(scope): subject`）
      怎么查：`node tools/check-commits.js`
- DOD-R-04 发布只走 tools/release.sh（全绿 → 从 CHANGELOG 取版本 → `git tag -a vX.Y.Z`）
      怎么查：`bash tools/release.sh --help`；拒绝逻辑见 docs/git-workflow.md §5
- DOD-R-05 检查层自身可失败（负向用例全过）
      怎么查：`bash tools/verify-checks.sh`
