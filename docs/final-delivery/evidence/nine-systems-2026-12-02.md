# 九术数公开工作流实测（2026-12-02）

命令：`node tools/run-public-multisystem.mjs`（Node v22.23.5）
结果：**exit 0**；脚本对 9 个体系逐一断言路由与工具输出。

## 覆盖与实测到的古典取证

| 体系 | 实测内容 |
|---|---|
| 八字 | 分析调用与 evidence_pack（另见 analyze 测试） |
| 紫微 | 十二宫、财帛宫武曲、限运结构；`classical` 引文 integrity=verified（卷二/卷三维基文库） |
| 合参 | 八字+紫微同盘对照调用 |
| 易经 | 第 64 卦未济；卦辞逐字引文带 page_revid/sha256 |
| 六爻 | 乾为天变天风姤；用神章官鬼爻引文 + 候选爻位，counterevidence 未评估（如实标注） |
| 梅花 | 物数起卦地雷复变山雷颐；体用/互卦 + 校验 pass |
| 奇门 | 小满阳遁二局；值符天冲/值使伤门；八门歌与三奇引文 |
| 大六壬 | 四课辰酉巳戌、三传巳戌卯（重审课）；取传总纲引文 |
| 小六壬 | 三月五日辰时：速喜/大安/小吉；玉匣记失物「坤方」引文 |

所有体系输出均带 `interpretation_status=insufficient_evidence` 或明确的 research 状态，
并附 interpretation_brief（允许/禁止断言），未把示例占例当本盘结论。

## 说明

- 这是脚本级（CLI）实测，不等于真实注册客户端的自然语言验收（NOT_RUN）。
- 原始输出体积较大（含各体系完整结构），未入库；日志在 /tmp/ms.out。
