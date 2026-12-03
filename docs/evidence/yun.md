# yun 当前证据与范围（2026-11-12）

按顺逆取节，绝对秒差×120分解360日年/30日月/日及余秒；不向下截断为小时。D1同交节分钟，顺行仍取当前节，到下一分钟才改取下一节。具体独立探针见docs/wz-master/MINUTE-BOUNDARY-EVIDENCE.md。

node tools/accept.js校验旧144盘交运文本、12步干支与年龄；node gateway/public-reference.test.mjs与node gateway/boundary-reference.test.mjs校验52个公开合成观测的四柱、十二运、起运年月日、交运文本，全部要求100%。

完整归一化起运时分秒尚缺可靠独立语义/真值；不把qiyunarr尾部猜作已确认秒级oracle。早期“平均节气间距外推交运±2日”的说明已过时：目前交运文本查真实节气表。缺口明确保留，不降低门槛。
