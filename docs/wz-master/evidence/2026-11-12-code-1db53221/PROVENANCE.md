# 已回读并永久保全的云端证据

代码PR head 1db53221525ddf3906babfc7f5291226272b878d；Actions检出临时PR merge 8ed82bb84eb04aea0657041226e7725ba0a01253；已分别回读Git对象，两者tree均47a4dba65b0e08e414d530bdd01c7f82e615b06f，内容完全相同。不能把merge SHA误写为开发分支HEAD。

[WZ Master43141347240](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43141347240)全部7作业成功；[CI43141347258](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43141347258)为开发门禁；[严格发布43141347228](https://github.com/corwong1103-alt/bazi-offline/actions/runs/43141347228)仍FAIL。

release artifact13909104814 ZIP SHA256=0aea00739e43c9b3b35e359ad273d04b91967091b6a3829f1ccb6c38076487ba，已由连接器取回并仅在RAM解ZIP/读取，未在Mac保存。完整release-audit、build-manifest、52条精度诊断在本目录永久版本化，避免短期artifact过期后只剩口头结论。

容器artifact13908784635 ZIP SHA256=fe61b6e3d114e6bceebcfa22952df497d90769c345a6ab7d68ee00ebc9e2a444，同样RAM读取。container-security-index逐条保留扫描器全部匹配的CVE/包/安装版本/严重级别/修复状态/来源，省略无关文件清单及临时runner路径；原完整扫描报告在对应Actions artifact（7天）。匹配不等于可利用性结论，不把扫描执行成功叫“无漏洞”。

所有数据均为工程元数据、公开合成用例和依赖漏洞库，无真实用户命例或凭据。无公开部署、无镜像push、无其他Agent调用。本目录为连续工程检查点，不是最终整体验收通过。
