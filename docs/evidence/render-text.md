# render-text

- 验：四柱横排 + 藏干/副星/星运/空亡/纳音/神煞竖排、列首对齐、中文双宽计算下每行 ≤ 80 列、caveats 与关键出处收尾、缺 yun/reading 时诚实留白、prov 字段解包显示。
- 用数据：自造 fixture（同 render-json），并加长神煞与长断语做折行压力；未读取 data/ 下文件。
- 结果：`node src/out/render-text.test.mjs` → 33/33 通过；最长行宽未越 80，行首无孤标点。
