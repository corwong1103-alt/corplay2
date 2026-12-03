# 本机全量回归（2026-12-02，判断层改动后）

命令：`bash tools/test-local.sh`（Node v22.23.5，干净树）
结果：**exit 0**，0 失败。

覆盖：ci 7/7、accept 12/12、各模块自测（含 zhuqiao-strength/timeline、决策单、古籍检索）、
紫微 npm test、公开多术数工作流。

说明：首次运行时因工作树有未提交文档导致 package/coexist 5 项失败（干净树校验），
提交后复跑通过；原始日志 /tmp/test-local5.log、/tmp/test-local6.log。
