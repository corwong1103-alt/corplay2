# 规则条件和本地目录

rule.schema.json 定义规则来源、条件清单、业务边界和审核状态。rules.mjs 将条件求值和发布授权分开。支持内部证据路径与规则结果 pass、fail、unknown、conflict、not_applicable；固定紫微候选实际采用此结构。存在破格和救应冲突时，保留 conflict，直到具体规则的优先顺序有来源依据。

search.mjs 从已有的八字知识锁、朱鹊桥判据目录及紫微候选构建内存 SQLite 索引。Node 22.23.5 已核验 FTS5 trigram；一至二字搜索走单独精确匹配路径。查询接受系统、流派、来源、审核状态、来源集合、领域和访问范围筛选，按确定性顺序返回 next_offset。默认索引收录冻结迁移登记、旧判据和紫微格表元数据；显式缓存可添加合法的研究正文段。检索结果须再交由规则引擎和原文核验。

Node 提供内置 SQLite 时使用 `node bin/corplay.mjs knowledge` 或 MCP `corplay_knowledge`。示例输入 `{"term":"正官","school":"渊海子平","limit":5}`。依赖 Node 内置 SQLite，默认索引在内存中；显式只读缓存也不持久化查询内容。

结构化语料入口 `node tools/intake-knowledge.mjs` 读取本地 JSONL。每条提供 source_id、source_version、locator、source_url、document_sha256、original_text、ocr_status、license 和 redistribution。输出保留原文及独立规范化字段和文本 SHA256。可分发标记依赖明确的权利出处；工具只核验元数据形状，采用前仍要检查实际许可。此入口不负责 OCR、自动批准规则或上传数据。

## 建立全文研究索引

`corplay knowledge-index --out /绝对路径/index.sqlite --segments segments.jsonl` 读取已分段的 JSONL。每行包括 `title`、`system`、`school`、`domain` 和包含既有 intake 字段的 `segment`。仅接纳标作 `redistributable` 且带权利凭据 URL 的段落。需由导入者核实实际权利。正文保留原文与规范文本，检索时使用繁简搜索键，结果保留段落 SHA、来源版本与定位。正文结果始终带 `research_only`，不会加入已核规则。一次最多 5,000 段，单段最多 1,800 字符且须保留完整条件，其余内容分段后再索引。

索引写到新文件，通过本地文件替换选择启用或回滚。分页可传回首屏 `index_version`，防止跨索引续查。没有显式配置时只使用内存版，历史卡及紫微格表无可分发正文的记录仅提供元数据。

`knowledge/public-segments.jsonl` 是随包附带的可分发实例。导入后用 `collection: "source_segments"` 检索。当前只收录卷一「日出扶桑」完整条目，保留维基文库固定修订及修订作者记录链接，转录在 CC BY-SA 4.0 条款下提供；底本页未完成影印校勘。原始大型影印资料和课程文本不随包分发。
