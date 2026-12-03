# render-json

- 验：顶层与柱/断语/出处对象的固定键序、未知键按字典序追加、两次渲染逐字节一致、非法输入抛 `E_CHART`。
- 用数据：自造 fixture（1990-01-01 23:00 男，四柱己巳/丙子/丁卯/庚子，取自 tests/golden.json T0002；nayin 用 prov 包装验证出处对象键序），不依赖尚未实现的他人模块。
- 结果：`node src/out/render-json.test.mjs` → 18/18 通过，`JSON.parse` 可回读，`pillars.length === 4`。
