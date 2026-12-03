# 知识迁移盘点

登记 1946 条源记录，其中旧朱鹊桥研究判据 969 条、运行时批准范围 26 条，其余知识库卡片 951 条。两集合分别编号，保留独立溯源。登记基于冻结知识锁、卡片路径和旧判据元数据。底本文字、条件、重复、冲突及可执行范围仍需逐条人工核对。

## 同源卡人工核对

`node tools/duplicate-adjudication.mjs . --editorial-packet` 输出天乙贵人与华盖两组待核卡、建议正本及冻结 blob。原始 PDF 所在资料盘在 2026-11-30 接管时未挂载，因此两组精确底本核对待完成。

人工对照同一 SHA 的底本后，可将 `group`、`reviewer`、`locator`、`reasoning`、`outcome`、`reviewed_source_sha256`、`card_blobs` 组成 JSON，从标准输入交 `node tools/duplicate-adjudication.mjs . --verify-editorial`。选择 `select_canonical` 时还需填写 `canonical` 卡路径；`retain_distinct` 时省略。校验器只检查记录形状与冻结证据对应关系，编辑审核和合并仍由原来源仓人工执行。
