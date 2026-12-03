# L4 / L5 可执行审计

WZ-MASTER-001，未改变100%阈值。tools/accept.js保留原9行，增加完整L4未知时间/非法输入契约、逐计算字段出处、逐参考样本来源与抓取日期三行。

node gateway/acceptance-l4.mjs：合法边界必须完整返回或给明确非内部错误码；非法日期/时间/闰月/性别/干支、未知时辰、API/core/CLI缺时分全部拒绝。node tests/run.js --source wz --file tests/edge.json运行冻结33条理论边界；它们不是独立站点观测。

node gateway/acceptance-l5.mjs：派生十神、藏干、藏干十神、长生、自坐、纳音、空亡、计数沿用引擎既有prov，现在透传到四工具结果。检查四柱、节气、日界、神煞、关系、运程、附加、太阳时各组来源字段；这验证出处字段，不代表传统来源内容全部独立核验。

参考账本sample-provenance.json锁定旧fixture blob。旧144盘以原文件明确的2026-11-11抓取日及getbasebz8来源继承。新增52个公开合成观测逐条保留URL/抓取时刻/原始响应SHA256。旧20条App黄金集原始观测未写抓取日期，必须FAIL并记录未知；不能用Git提交时间冒充抓取时间。补证需要可核对的原始捕获记录，或保留旧集并另行录制新的合成参考。

node gateway/acceptance-audit.test.mjs验证接受非法输入、缺出处、篡改blob哈希、删除日期或整个来源账本均不能通过。开发CI明确保留历史未知与旧成品SKIP，严格发布继续非零。

## 2026-11-12 后续补证

上述旧20条日期未知已找到同期带日期原始记录，详GOLDEN-DATE-RECOVERY.md及逐条evidence/golden-observation-dates.json。记录2026-10-15会话日、精度day，不用Git日期或虚构时间；旧样本不变。新门禁删除/替换日期和缺少证明仍失败。是否全部通过以最新同SHA的Actions实际结果为准。
