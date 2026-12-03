# render-html

- 验：单文件（内联 `<style>`）、无 `<link>/<script>/src/href/url()/http`、四柱盘与运程/解读/caveats 齐全、每条断语显示 rule 与 source、动态内容全部转义、标签配对平衡。
- 用数据：自造 fixture（同 render-json），另构造 `<img onerror>`/`<svg onload>` 注入样例；未读取 data/ 下文件。
- 结果：`node src/out/render-html.test.mjs` → 44/44 通过；1200px 与 500px 视口 Chrome 截图目检，深墨底金线、无离线缺口。
