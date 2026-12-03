# 终局全量验证（2026-12-02）

Node v22.23.5；分支 feat/corplay-final-delivery；干净树。

| 命令 | 退出码 | 结果 |
|---|---|---|
| `bash tools/test-local.sh`（含 ci 7/7、accept 12/12、紫微 20/20、多术数） | **0** | 全过 |
| `node tools/run-benchmark30.mjs` | **0** | 30/30 PASS（cli_stdio；registered_client=NOT_RUN） |
| `eval-classic-recall --gold holdout.v1` | 1 | R_topic@10 80.0% |
| `eval-classic-recall --gold holdout2.v1` | 1 | R_topic@10 93.3% |
| `eval-classic-recall --gold holdout3.v1` | 1 | R_topic@10 86.7% |
| `eval-classic-recall --gold holdout4.v1` | 1 | R_topic@10 73.3% |

结论：工程门禁全绿；召回四批均值约 83.3%，**未达 95%**，门禁如实 FAIL。
真实注册客户端、第二客户端、专业人审仍 NOT_RUN（需用户启动/安排）。
